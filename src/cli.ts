import fs from "fs";
import path from "path";
import { CONFIG, logger } from "./utils/logger";
import type { YML_Package_Config, YML_Profile_Config } from "./utils/package";
import yaml from "js-yaml";
import { generateDocumentationFile } from "./utils/generator/doc";
import { generateReadmeFile } from "./utils/generator/readme";
import Parser from "./frontend/parser";
import { ParseError, printError } from "./utils/error";
import util from "util";
import { createGlobalEnv } from "./runtime/environment";
import { evaluate } from "./runtime/interpreter";
import { tokenize } from "./frontend/lexer";
import { CallExpression, Identifier, Program, Stmt } from "./frontend/ast";
import Cfg from "./utils/package";
import TranslateManager from "./translator/manager";

export const cli_info = {
    name: "Hell No",
    description: "is a tools for coding in HolyShit.",
    version: "1.0.0",
    command: "hellno",
};

const args = process.argv.slice(2);
const command = args[0];
const params = args.slice(1);

type Command = (params: string[]) => Promise<void> | void;

const commands: Record<string, Command> = {
    init,
    create,
    run,
    install,
    i: install,
    uninstall,
    ui: uninstall,
    update,
    up: update,
    login,
    publish,
    translate,
    t: translate,
    gendoc,
};

type CommandInfo = {
    description: string;
    color: string;
    category: string;
};

const commandsInfo: Record<string, CommandInfo> = {
    init: {
        description: "Initialize a HolyShit project",
        color: CONFIG.fg_color.green,
        category: "Project",
    },
    create: {
        description: "Create a new project from a template",
        color: CONFIG.fg_color.green,
        category: "Project",
    },
    run: {
        description: "Run a HolyShit file or project",
        color: CONFIG.fg_color.cyan,
        category: "Execution",
    },
    install: {
        description: "Install a library",
        color: CONFIG.fg_color.yellow,
        category: "Packages",
    },
    uninstall: {
        description: "Uninstall a library",
        color: CONFIG.fg_color.yellow,
        category: "Packages",
    },
    update: {
        description: "Update dependencies or tooling",
        color: CONFIG.fg_color.yellow,
        category: "Packages",
    },
    build: {
        description: "Build a project",
        color: CONFIG.fg_color.magenta,
        category: "Compiler",
    },
    translate: {
        description: "Translate a project",
        color: CONFIG.fg_color.magenta,
        category: "Compiler",
    },
    login: {
        description: "Log into your HolyShit account",
        color: CONFIG.fg_color.blue,
        category: "Account",
    },
    publish: {
        description: "Publish a package",
        color: CONFIG.fg_color.blue,
        category: "Account",
    },
    gendoc: {
        description: "Generate documentation",
        color: CONFIG.fg_color.blue,
        category: "Documentation",
    },
};

async function init(params: string[]) {
    const template = await logger.select("Select a project template", [
        { name: "Blank", color: CONFIG.fg_color.green },
        { name: "Modern Git", color: CONFIG.fg_color.yellow },
    ]);

    const inputDir = args[1] || process.cwd();
    const resolvedPath = path.resolve(inputDir);

    switch (template) {
        default:
        case "Blank":
            await initBlank(resolvedPath);
            break;
        case "Modern Git":
            await initModernGit(resolvedPath);
            break;
    }
}

async function initBlank(resolvedPath: string) {
    if (!fs.existsSync(resolvedPath)) {
        fs.mkdirSync(resolvedPath);
    }
    const ymlPath = path.join(resolvedPath, "package.yml");
    if (!fs.existsSync(ymlPath)) {
        const basic_infos = await promptProjectMetadata();

        const config: YML_Package_Config = {
            package: basic_infos.package!,
            name: basic_infos.name!,
            version: basic_infos.version!,
            main: "src/main.hlysht",
        };

        if ((basic_infos.description ?? "").length > 0) {
            config.description = basic_infos.description!;
        }

        if ((basic_infos.author ?? "").length > 0) {
            config.author = basic_infos.author!;
        }

        fs.writeFileSync(ymlPath, yaml.dump(config));
        logger.log(
            ` ${CONFIG.fg_color.gray}${CONFIG.special_chars.plus}${CONFIG.style.reset} package.yml`
        );
    } else {
        const content = fs.readFileSync(ymlPath, "utf-8");
        let pkg: YML_Package_Config | undefined;
        try {
            pkg = yaml.load(content) as YML_Package_Config;
        } catch (e) {
            logger.log(
                `${CONFIG.fg_color.red}Error:${CONFIG.style.reset} Invalid YAML in package.yml`
            );
            return;
        }

        const requiredFields: (keyof YML_Package_Config)[] = [
            "package",
            "name",
            "version",
            "main",
        ];
        const missingFields = requiredFields.filter(
            (field) => !pkg || !pkg[field] || String(pkg[field]).trim() === ""
        );

        if (missingFields.length > 0) {
            logger.log(
                `${CONFIG.fg_color.yellow}Warning:${
                    CONFIG.style.reset
                } package.yml is missing required fields: ${missingFields.join(
                    ", "
                )}`
            );

            const basic_infos = await promptProjectMetadata(missingFields);

            const config: YML_Package_Config = {
                package: basic_infos.package ?? pkg.package,
                name: basic_infos.name ?? pkg.name,
                version: basic_infos.version ?? pkg.version,
                main: pkg.main ?? "src/main.hlysht",
            };

            if ((basic_infos.description ?? "").length > 0) {
                config.description = basic_infos.description!;
            }

            if ((basic_infos.author ?? "").length > 0) {
                config.author = basic_infos.author!;
            }

            fs.writeFileSync(ymlPath, yaml.dump(config));
            logger.log(
                ` ${CONFIG.fg_color.gray}${CONFIG.special_chars.plus}${CONFIG.style.reset} package.yml`
            );
        }
    }

    const folders = ["docs", "hly_modules", "src"];
    for (const folder of folders) {
        const folderPath = path.join(resolvedPath, folder);
        if (!fs.existsSync(folderPath)) {
            fs.mkdirSync(folderPath, { recursive: true });
            logger.log(
                ` ${CONFIG.fg_color.gray}${CONFIG.special_chars.plus}${CONFIG.style.reset} ${folder}`
            );
        }
    }

    const pkg = yaml.load(
        fs.readFileSync(ymlPath, "utf-8")
    ) as YML_Package_Config;

    const main_content =
        '/**\n @metadata global\n @name main\n @description This script contains a simple "Hello World" made by `hellno init`.\n @version 1.0.0\n*/\n\nfn main() {\n\tprint("Hello World!");\n}';

    const docs_main_file = path.join(resolvedPath, "docs/main.doc");
    if (!fs.existsSync(docs_main_file)) {
        fs.writeFileSync(
            docs_main_file,
            generateDocumentationFile({
                fileContent: main_content,
                fileName: "main.hlysht",
                language: "holyshit",
            })
        );
        logger.log(
            ` ${CONFIG.fg_color.gray}${CONFIG.special_chars.plus}${CONFIG.style.reset} docs/main.doc`
        );
    }

    const readme_file = path.join(resolvedPath, "README.md");
    if (!fs.existsSync(readme_file)) {
        fs.writeFileSync(readme_file, generateReadmeFile(pkg));
        logger.log(
            ` ${CONFIG.fg_color.gray}${CONFIG.special_chars.plus}${CONFIG.style.reset} README.md`
        );
    }

    const main_file = path.join(resolvedPath, "src/main.hlysht");
    if (!fs.existsSync(main_file)) {
        fs.writeFileSync(main_file, main_content);
        logger.log(
            ` ${CONFIG.fg_color.gray}${CONFIG.special_chars.plus}${CONFIG.style.reset} src/main.hlysht`
        );
    }
}

async function initModernGit(resolvedPath: string) {
    if (!fs.existsSync(resolvedPath)) {
        fs.mkdirSync(resolvedPath);
    }
    const ymlPath = path.join(resolvedPath, "package.yml");
    const mGitIgnore = path.join(resolvedPath, ".mgitignore");
    if (!fs.existsSync(ymlPath)) {
        const basic_infos = await promptProjectMetadata();

        const config: YML_Package_Config = {
            package: basic_infos.package!,
            name: basic_infos.name!,
            version: basic_infos.version!,
            main: "src/main.hlysht",
            opts: {
                default: {
                    project_setting: {
                        auto_main: true,
                        use_true_maths: true,
                    },
                } as YML_Profile_Config,
            },
        };

        if ((basic_infos.description ?? "").length > 0) {
            config.description = basic_infos.description!;
        }

        if ((basic_infos.author ?? "").length > 0) {
            config.author = basic_infos.author!;
        }

        fs.writeFileSync(ymlPath, yaml.dump(config));
        logger.log(
            ` ${CONFIG.fg_color.gray}${CONFIG.special_chars.plus}${CONFIG.style.reset} package.yml`
        );
    } else {
        const content = fs.readFileSync(ymlPath, "utf-8");
        let pkg: YML_Package_Config | undefined;
        try {
            pkg = yaml.load(content) as YML_Package_Config;
        } catch (e) {
            logger.log(
                `${CONFIG.fg_color.red}Error:${CONFIG.style.reset} Invalid YAML in package.yml`
            );
            return;
        }

        const requiredFields: (keyof YML_Package_Config)[] = [
            "package",
            "name",
            "version",
            "main",
        ];
        const missingFields = requiredFields.filter(
            (field) => !pkg || !pkg[field] || String(pkg[field]).trim() === ""
        );

        if (missingFields.length > 0) {
            logger.log(
                `${CONFIG.fg_color.yellow}Warning:${
                    CONFIG.style.reset
                } package.yml is missing required fields: ${missingFields.join(
                    ", "
                )}`
            );

            const basic_infos = await promptProjectMetadata(missingFields);

            const config: YML_Package_Config = {
                package: basic_infos.package ?? pkg.package,
                name: basic_infos.name ?? pkg.name,
                version: basic_infos.version ?? pkg.version,
                main: pkg.main ?? "src/main.hlysht",
                opts: {
                    default: {
                        project_setting: {
                            auto_main: true,
                            use_true_maths: true,
                        },
                    } as YML_Profile_Config,
                },
            };

            if ((basic_infos.description ?? "").length > 0) {
                config.description = basic_infos.description!;
            }

            if ((basic_infos.author ?? "").length > 0) {
                config.author = basic_infos.author!;
            }

            fs.writeFileSync(ymlPath, yaml.dump(config));
            logger.log(
                ` ${CONFIG.fg_color.gray}${CONFIG.special_chars.plus}${CONFIG.style.reset} package.yml`
            );
        } else {
            logger.log(
                `Package.yml already exists and is complete in ${ymlPath}`
            );
        }
    }

    if (!fs.existsSync(mGitIgnore)) {
        fs.writeFileSync(
            mGitIgnore,
            "# dependencies\nhly_modules\n\n# output\ndist\nout\n*.log\n*.dbg\n\n# IDEs\n.vscode\n.idea\n\n# env\n.env\n\n# Mac OS\n.DS_Store"
        );
        logger.log(
            ` ${CONFIG.fg_color.gray}${CONFIG.special_chars.plus}${CONFIG.style.reset} .mgitignore`
        );
    } else {
        logger.log(`.mgitignore already exists in ${mGitIgnore}`);
    }

    const folders = ["docs", "hly_modules", "src"];
    for (const folder of folders) {
        const folderPath = path.join(resolvedPath, folder);
        if (!fs.existsSync(folderPath)) {
            fs.mkdirSync(folderPath, { recursive: true });
            logger.log(
                ` ${CONFIG.fg_color.gray}${CONFIG.special_chars.plus}${CONFIG.style.reset} ${folder}`
            );
        }
    }

    const pkg = yaml.load(
        fs.readFileSync(ymlPath, "utf-8")
    ) as YML_Package_Config;

    const main_content =
        '/**\n @metadata global\n @name main\n @description This script contains a simple "Hello World" made by `hellno init`.\n @version 1.0.0\n*/\n\nfn main() {\n\tprint("Hello World!");\n}';

    const docs_main_file = path.join(resolvedPath, "docs/main.doc");
    if (!fs.existsSync(docs_main_file)) {
        fs.writeFileSync(
            docs_main_file,
            generateDocumentationFile({
                fileContent: main_content,
                fileName: "main.hlysht",
                language: "holyshit",
            })
        );
        logger.log(
            ` ${CONFIG.fg_color.gray}${CONFIG.special_chars.plus}${CONFIG.style.reset} docs/main.doc`
        );
    }

    const readme_file = path.join(resolvedPath, "README.md");
    if (!fs.existsSync(readme_file)) {
        fs.writeFileSync(readme_file, generateReadmeFile(pkg));
        logger.log(
            ` ${CONFIG.fg_color.gray}${CONFIG.special_chars.plus}${CONFIG.style.reset} README.md`
        );
    }

    const main_file = path.join(resolvedPath, "src/main.hlysht");
    if (!fs.existsSync(main_file)) {
        fs.writeFileSync(main_file, main_content);
        logger.log(
            ` ${CONFIG.fg_color.gray}${CONFIG.special_chars.plus}${CONFIG.style.reset} src/main.hlysht`
        );
    }
}

async function promptProjectMetadata(
    fields?: (keyof YML_Package_Config)[]
): Promise<Partial<YML_Package_Config>> {
    const promptAll = !fields || fields.length === 0;

    const config: Partial<YML_Package_Config> = {};

    if (promptAll || fields.includes("package")) {
        config.package = await logger.ask({
            question: "Package name",
            defaultValue: "hellno.newproject.default",
            validate: (input) => input.split(".").length > 2,
            onInvalid: () => "Package name must have at least 3 parts.",
        });
    }

    if (promptAll || fields.includes("name")) {
        config.name = await logger.ask({
            question: "Project name",
            defaultValue: "Default",
            validate: (input) => input.length > 2,
            onInvalid: () => "Name must be at least 3 characters.",
        });
    }

    if (promptAll || fields.includes("version")) {
        config.version = await logger.ask({
            question: "Version",
            defaultValue: "1.0.0",
            validate: (input) => /^\d+\.\d+\.\d+$/.test(input),
            onInvalid: () => "Version must follow semver format (e.g., 1.0.0).",
        });
    }

    if (promptAll || fields.includes("description")) {
        config.description = await logger.ask({
            question: "Description",
            defaultValue: "A HolyShit project",
            validate: () => true,
        });
    }

    if (promptAll || fields.includes("author")) {
        config.author = await logger.ask({
            question: "Author",
            defaultValue: "",
            validate: () => true,
        });
    }

    return config;
}

async function create(params: string[]) {
    logger.log("Running create with params:", ...params);
    console.log(tokenize("4 + 5"));
}

async function run(params: string[]) {
    if (!params.length) {
        console.error(
            "Please provide the path to the source file or directory."
        );
        return;
    }
    const inputDir = params[0] || process.cwd();
    const resolvedPath = path.resolve(inputDir);

    const isFile =
        fs.existsSync(resolvedPath) && fs.statSync(resolvedPath).isFile();
    let mainPath: string;
    let mainFile: string;
    let config: YML_Package_Config | undefined;

    if (isFile) {
        mainPath = resolvedPath;
        mainFile = resolvedPath;

        config = {
            package: "hellno.newproject.default",
            name: "Default",
            main: resolvedPath,
            version: "1.0.0",
        };
    } else {
        const ymlPath = path.join(resolvedPath, "package.yml");
        if (!fs.existsSync(ymlPath)) {
            logger.error(`No package.yml found in ${resolvedPath}`);
            process.exit(1);
        }

        const configContent = fs.readFileSync(ymlPath, "utf-8");
        config = yaml.load(configContent) as YML_Package_Config;

        mainPath = path.join(resolvedPath, config.main);
        mainFile = config.main;

        logger.info(`📦 ${config.name} v${config.version}`);
        logger.info(`👤 Author: ${config.author}`);
        logger.info(`📝 ${config.description || "No description provided."}\n`);

        if (!fs.existsSync(mainPath)) {
            logger.error(`Main file not found: ${mainPath}`);
            process.exit(1);
        }

        logger.info(`🚀 Running script "${mainFile}"...\n`);
    }

    if (!fs.existsSync(mainPath)) {
        logger.error(`❌ Main file not found: ${mainFile}`);
        process.exit(1);
    }
    const content = fs.readFileSync(mainPath, "utf-8");

    const originalConsoleLog = console.log;

    console.log = (...args: any[]) => {
        const message = args
            .map((a) => (typeof a === "string" ? a : JSON.stringify(a)))
            .join(" ");
        logger.env(
            CONFIG.fg_color.magenta +
                `(ENVIRONMENT:RUN)${CONFIG.style.reset} ${message}`
        );
    };

    try {
        const cfg = Cfg.init(config);

        const parser = new Parser();
        const astNode = parser.produceAST(content);

        logger.debug(
            "AST:",
            util.inspect(astNode, { depth: null, colors: true }),
            "\n\n"
        );

        const env = createGlobalEnv(path.dirname(mainPath));

        function isMainCalled(node: Program) {
            for (const stmt of node.body) {
                if (stmt.kind === "CallExpression") {
                    const callExpr = stmt as CallExpression;
                    const callee = callExpr.callee as Identifier;
                    if (callee.kind === "Identifier") {
                        if (callee.symbol === "main") {
                            return true;
                        }
                    }
                }
            }
            return false;
        }

        if (
            !isFile &&
            config &&
            config.opts?.default?.project_setting?.auto_main &&
            !isMainCalled(astNode)
        ) {
            const mainFunc: CallExpression = {
                kind: "CallExpression",
                callee: {
                    kind: "Identifier",
                    symbol: "main",
                } as Identifier,
                args: [],
            };
            astNode.body.push(mainFunc);
            evaluate(astNode, env);
        } else {
            evaluate(astNode, env);
        }

        console.log = originalConsoleLog;
    } catch (err: any) {
        console.log = originalConsoleLog;

        if (err instanceof ParseError) {
            printError(
                err.message,
                err.line,
                err.column,
                err.found,
                err.sourceLine
            );
            process.exit(1);
        } else {
            console.error(
                "\x1b[31m[FATAL ERROR]\x1b[0m An unexpected error occurred:"
            );
            console.error(err.message);
            console.error(err);
            process.exit(2);
        }
    }
}

async function install(params: string[]) {
    logger.log("Running install with params:", ...params);
}

async function uninstall(params: string[]) {
    logger.log("Running uninstall with params:", ...params);
}

async function update(params: string[]) {
    logger.log("Running update with params:", ...params);
}

async function login(params: string[]) {
    logger.log("Running login with params:", ...params);
}

async function publish(params: string[]) {
    logger.log("Running publish with params:", ...params);
}

async function translate(params: string[]) {
    if (!params.length) {
        console.error(
            "Please provide the path to the source file or directory."
        );
        return;
    }
    const inputDir = params[0] || process.cwd();
    const resolvedPath = path.resolve(inputDir);

    const isFile =
        fs.existsSync(resolvedPath) && fs.statSync(resolvedPath).isFile();
    let mainPath: string;
    let mainFile: string;
    let config: YML_Package_Config | undefined;

    if (isFile) {
        mainPath = path.dirname(resolvedPath);
        mainFile = resolvedPath;

        const filesIntoFolder = fs.readdirSync(mainPath);
        if (!filesIntoFolder.find((file) => file.match("package.yml"))) {
            console.error(
                "Please provide the path to the file or folder contains package.yml."
            );
            return;
        }

        const ymlPath = path.join(filesIntoFolder.filter((file) => file.match("package.yml"))[0]);
        if (!fs.existsSync(ymlPath)) {
            logger.error(`No package.yml found in ${resolvedPath}`);
            process.exit(1);
        }

        const configContent = fs.readFileSync(ymlPath, "utf-8");
        config = yaml.load(configContent) as YML_Package_Config;

        mainPath = path.join(resolvedPath, config.main);
        mainFile = config.main;

        logger.info(`📦 ${config.name} v${config.version}`);
        logger.info(`👤 Author: ${config.author}`);
        logger.info(`📝 ${config.description || "No description provided."}\n`);

        if (!fs.existsSync(mainPath)) {
            logger.error(`Main file not found: ${mainPath}`);
            process.exit(1);
        }

        logger.info(`🚀 Running script "${mainFile}"...\n`);
    } else {
        const ymlPath = path.join(resolvedPath, "package.yml");
        if (!fs.existsSync(ymlPath)) {
            logger.error(`No package.yml found in ${resolvedPath}`);
            process.exit(1);
        }

        const configContent = fs.readFileSync(ymlPath, "utf-8");
        config = yaml.load(configContent) as YML_Package_Config;

        mainPath = path.join(resolvedPath, config.main);
        mainFile = config.main;

        logger.info(`📦 ${config.name} v${config.version}`);
        logger.info(`👤 Author: ${config.author}`);
        logger.info(`📝 ${config.description || "No description provided."}\n`);

        if (!fs.existsSync(mainPath)) {
            logger.error(`Main file not found: ${mainPath}`);
            process.exit(1);
        }

        logger.info(`🚀 Running script "${mainFile}"...\n`);
    }

    if (!fs.existsSync(mainPath)) {
        logger.error(`❌ Main file not found: ${mainFile}`);
        process.exit(1);
    }
    const content = fs.readFileSync(mainPath, "utf-8");

    const originalConsoleLog = console.log;

    console.log = (...args: any[]) => {
        const message = args
            .map((a) => (typeof a === "string" ? a : JSON.stringify(a)))
            .join(" ");
        logger.env(
            CONFIG.fg_color.magenta +
                `(ENVIRONMENT:RUN)${CONFIG.style.reset} ${message}`
        );
    };

    try {
        const cfg = Cfg.init(config);

        const parser = new Parser();
        const astNode = parser.produceAST(content);

        logger.debug(
            "AST:",
            util.inspect(astNode, { depth: null, colors: true }),
            "\n\n"
        );

        const env = createGlobalEnv(path.dirname(mainPath));

        function isMainCalled(node: Program) {
            for (const stmt of node.body) {
                if (stmt.kind === "CallExpression") {
                    const callExpr = stmt as CallExpression;
                    const callee = callExpr.callee as Identifier;
                    if (callee.kind === "Identifier") {
                        if (callee.symbol === "main") {
                            return true;
                        }
                    }
                }
            }
            return false;
        }

        if (
            config &&
            config.opts?.default?.project_setting?.auto_main &&
            !isMainCalled(astNode)
        ) {
            const mainFunc: CallExpression = {
                kind: "CallExpression",
                callee: {
                    kind: "Identifier",
                    symbol: "main",
                } as Identifier,
                args: [],
            };
            astNode.body.push(mainFunc);
            TranslateManager.translate(astNode, config, inputDir);
        } else {
            evaluate(astNode, env);
        }

        console.log = originalConsoleLog;
    } catch (err: any) {
        console.log = originalConsoleLog;

        if (err instanceof ParseError) {
            printError(
                err.message,
                err.line,
                err.column,
                err.found,
                err.sourceLine
            );
            process.exit(1);
        } else {
            console.error(
                "\x1b[31m[FATAL ERROR]\x1b[0m An unexpected error occurred:"
            );
            console.error(err.message);
            process.exit(2);
        }
    }
}

async function gendoc(params: string[]) {
    if (!params.length) {
        console.error("Please provide the path to the source file.");
        return;
    }

    const filePath = params[0];
    try {
        const content = await fs.readFileSync(filePath, "utf-8");

        const ext = path.extname(filePath).slice(1);

        const doc = generateDocumentationFile({
            fileContent: content,
            fileName: path.basename(filePath),
            language: ext,
        });

        console.log(doc);
    } catch (err) {
        console.error("Error reading or processing file:", err);
    }
}

async function main() {
    if (!command) {
        logger.log(
            `${CONFIG.fg_color.magenta}${CONFIG.style.bold}${cli_info.name}${CONFIG.style.reset} ${cli_info.description} ${CONFIG.fg_color.gray}${cli_info.version}${CONFIG.style.reset}\n`
        );
        logger.log(
            `Usage: ${cli_info.command} <command> ${CONFIG.fg_color.cyan}[...options]${CONFIG.style.reset}\n`
        );
        logger.log("Commands:\n");

        const categorized: Record<string, string[]> = {};
        const maxLength = Math.max(
            ...Object.keys(commandsInfo).map((cmd) => cmd.length)
        );

        for (const [cmd, info] of Object.entries(commandsInfo)) {
            if (!categorized[info.category]) categorized[info.category] = [];
            const padded = cmd.padEnd(maxLength + 2, " ");
            (categorized[info.category] ?? []).push(
                `  ${info.color}${padded}${CONFIG.style.reset}${info.description}`
            );
        }

        for (const [category, lines] of Object.entries(categorized)) {
            logger.log(
                `\n${CONFIG.style.bold}${CONFIG.fg_color.white}${category}:${CONFIG.style.reset}`
            );
            lines.forEach((line) => logger.log(line));
        }

        logger.log("");
        logger.log(
            `Learn more about ${cli_info.name} at ${CONFIG.fg_color.magenta}${CONFIG.style.bold}https://hellno.netlify.app${CONFIG.style.reset}`
        );
        return;
    }

    const handler = commands[command];
    if (!handler) {
        logger.log(
            `${CONFIG.fg_color.red}Error${CONFIG.fg_color.gray}:${CONFIG.style.reset} command not found "${command}"`
        );
        return;
    }

    await handler(params);
}

main();
