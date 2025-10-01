import {
    FunctionDeclaration,
    LibImportStmt,
    ReturnStmt,
    Stmt,
    VariableDeclaration,
} from "../../../frontend/ast";
import Parser from "../../../frontend/parser";
import { generateNativeLib, NATIVE_STUBS } from "../../../runtime/lib/manager";
import { formatCode, globalEnv } from "../../utils";
import { translate, translateToTypescript } from "../main";
import { parseType } from "../tools";
import fs from "fs";
import path from "path";

export function translate_declaration(astNode: VariableDeclaration): string {
    const type = astNode.type ?? "@any";
    const output = `${astNode.constant ? "const" : "let"} ${astNode.identifier}: ${parseType(type)} = ${translate(astNode.value as Stmt)}`;
    return output;
}

export function translate_function_declaration(
    astNode: FunctionDeclaration
): string {
    const params = astNode.parameters
        .map((arg) => {
            const paramType = parseType(arg.type);
            const defaultValue =
                arg.defaultValue !== undefined
                    ? ` = ${JSON.stringify(arg.defaultValue.value)}`
                    : "";
            console.log(defaultValue, arg.defaultValue);
            return `${arg.name}: ${paramType}${defaultValue}`;
        })
        .join(", ");

    const translatedBody = astNode.body
        .map(translate)
        .map((line) => `\t${line}`)
        .join("\n");

    const output = `\n${astNode.exported ? "export function" : "function"} ${astNode.name}(${params}): ${parseType(astNode.returnedType)} {\n${translatedBody}\n}\n`;
    return output;
}

export function translate_return_statement(astNode: ReturnStmt): string {
    return `return ${translate((astNode as any).value)}`;
}

export function translate_lib_import_statement(astNode: LibImportStmt): string {
    const outputDir = globalEnv.getDirPath("output");
    const inputDir = globalEnv.getDirPath("input");

    const isNativeLib = astNode.libPath.startsWith("native:");

    if (!isNativeLib) {
        const file = fs.readFileSync(
            path.resolve(inputDir, astNode.libPath + ".hlysht"),
            "utf8"
        );

        const parser = new Parser();
        const program = parser.produceAST(file);
        const code = translateToTypescript(program, outputDir);

        if (!fs.existsSync(outputDir)) {
            fs.mkdirSync(outputDir, { recursive: true });
        }

        const outFile = path.join(outputDir, astNode.libPath + ".ts");

        formatCode(code, "typescript")
            .then((formattedCode) => fs.writeFileSync(outFile, formattedCode))
            .catch((err) => {
                console.error("Formatting error :", err);
                fs.writeFileSync(outFile, code);
            });

        if (astNode.imports.includes("*")) {
            const alias = astNode.asName || path.basename(astNode.libPath);
            return `import * as ${alias} from "${astNode.libPath}"`;
        } else if (astNode.imports.length > 0) {
            return `import { ${astNode.imports.join(", ")} } from "${astNode.libPath}"`;
        } else {
            return `// No imports specified for ${astNode.libPath}`;
        }
    } else {
        return generateNativeLib(astNode, outputDir);
    }
}
