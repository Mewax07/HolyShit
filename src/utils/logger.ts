import readline from "readline";

export const CONFIG = {
    fg_color: {
        black: "\x1b[30m",
        red: "\x1b[31m",
        green: "\x1b[32m",
        yellow: "\x1b[33m",
        blue: "\x1b[34m",
        magenta: "\x1b[35m",
        cyan: "\x1b[36m",
        white: "\x1b[37m",
        gray: "\x1b[90m",
    },
    bg_color: {
        black: "\x1b[40m",
        red: "\x1b[41m",
        green: "\x1b[42m",
        yellow: "\x1b[43m",
        blue: "\x1b[44m",
        magenta: "\x1b[45m",
        cyan: "\x1b[46m",
        white: "\x1b[47m",
        gray: "\x1b[100m",
    },
    style: {
        reset: "\x1b[0m",
        bold: "\x1b[1m",
        dim: "\x1b[2m",
        italic: "\x1b[3m",
        underline: "\x1b[4m",
        blink: "\x1b[5m",
        reverse: "\x1b[7m",
        hidden: "\x1b[8m",
    },
    special_chars: {
        spinner: ["⠋", "⠙", "⠹", "⠸", "⠼", "⠴", "⠦", "⠧", "⠇", "⠏"],
        valid: "✔",
        xmark: "✘",
        warning: "⚠",
        info: "ℹ",
        unknown: "�",
        point: "●",
        diamond: "♢",
        arrow: "➤",
        plus: "+",
        minus: "-",
        update: "↻",
    },
};

let isDebug = process.env.NODE_ENV === "development";
// isDebug = true;

function getTime() {
    const time = new Date().toLocaleTimeString();
    return time;
}

export const logger = {
    log: (...args: any[]) => {
        console.log(...args);
    },
    debug: (...args: any[]) => {
        if (isDebug) {
            console.debug(
                CONFIG.fg_color.blue,
                `[${getTime()}] (DEBUG)`,
                CONFIG.style.reset,
                ...args
            );
        }
    },
    info: (...args: any[]) => {
        console.info(
            CONFIG.fg_color.green,
            `[${getTime()}] (INFO)`,
            CONFIG.style.reset,
            ...args
        );
    },
    warn: (...args: any[]) => {
        console.warn(
            CONFIG.fg_color.yellow,
            `[${getTime()}] (WARN)`,
            CONFIG.style.reset,
            ...args
        );
    },
    error: (...args: any[]) => {
        console.error(
            CONFIG.fg_color.red,
            `[${getTime()}] (ERROR)`,
            CONFIG.style.reset,
            ...args
        );
    },
    env: (...args: any[]) => {
        console.info(
            CONFIG.fg_color.magenta,
            `[${getTime()}] (ENV)`,
            CONFIG.style.reset,
            ...args
        );
    },
    createSpinner: (text: string) => {
        const frames = CONFIG.special_chars.spinner;
        let i = 0;
        let interval: NodeJS.Timer;

        const writeFrame = () => {
            process.stdout.write(
                `\r${CONFIG.fg_color.cyan}${frames[i]}${CONFIG.style.reset} ${text}`
            );
            i = (i + 1) % frames.length;
        };

        return {
            start() {
                writeFrame();
                interval = setInterval(writeFrame, 80);
            },
            stop(finalText?: string) {
                clearInterval(interval);
                process.stdout.clearLine(0);
                process.stdout.cursorTo(0);
                if (finalText) {
                    console.log(
                        `${CONFIG.fg_color.green}${CONFIG.special_chars.valid}${CONFIG.style.reset} ${finalText}\n`
                    );
                }
            },
            fail(errorText?: string) {
                clearInterval(interval);
                process.stdout.clearLine(0);
                process.stdout.cursorTo(0);
                console.log(
                    `${CONFIG.fg_color.red}${CONFIG.special_chars.xmark}${
                        CONFIG.style.reset
                    } ${errorText || "Failed"}`
                );
            },
        };
    },
    select: async function <T extends string>(
        message: string,
        options: { name: T; color: string }[],
        defaultIndex = 0
    ): Promise<T> {
        return new Promise((resolve) => {
            let selected = defaultIndex;
            let linesCount = 0;

            const render = () => {
                for (let i = 0; i < linesCount; i++) {
                    process.stdout.moveCursor(0, -1);
                    process.stdout.clearLine(0);
                }

                console.log(
                    `${CONFIG.fg_color.cyan}?${CONFIG.style.reset} ${message} - Press return to submit.`
                );
                options.forEach((option, index) => {
                    const isSelected = index === selected;
                    const pointer = isSelected
                        ? `${CONFIG.fg_color.green}❯${CONFIG.style.reset}`
                        : " ";
                    const text = isSelected
                        ? `${option.color}${CONFIG.style.bold}${option.name}${CONFIG.style.reset}`
                        : option.name;
                    console.log(` ${pointer}  ${text}`);
                });

                linesCount = options.length + 1;
            };

            const cleanupAndReplace = (confirmedText: string) => {
                for (let i = 0; i < linesCount; i++) {
                    process.stdout.moveCursor(0, -1);
                    process.stdout.clearLine(0);
                }

                process.stdout.cursorTo(0);
                console.log(
                    `${CONFIG.fg_color.green}${CONFIG.special_chars.valid}${CONFIG.style.reset} ${message}: ${confirmedText}`
                );
            };

            const handleKeyPress = (chunk: Buffer) => {
                const key = chunk.toString();

                if (key === "\u0003") {
                    process.exit();
                } else if (key === "\r") {
                    const selectedOption = options[selected] as {
                        name: T;
                        color: string;
                    };
                    process.stdin.setRawMode(false);
                    process.stdin.pause();
                    process.stdin.removeListener("data", handleKeyPress);
                    cleanupAndReplace(
                        `${selectedOption.color}${selectedOption.name}${CONFIG.style.reset}`
                    );
                    resolve(selectedOption.name);
                } else if (key === "\u001B[A") {
                    selected = (selected - 1 + options.length) % options.length;
                    render();
                } else if (key === "\u001B[B") {
                    selected = (selected + 1) % options.length;
                    render();
                }
            };

            process.stdin.setRawMode(true);
            process.stdin.resume();
            process.stdin.setEncoding("utf8");
            process.stdin.on("data", handleKeyPress);

            render();
        });
    },
    ask: async ({
        question,
        defaultValue = "",
        validate = (input: string) => true,
        onInvalid = (input: string) => `Invalid input: "${input}"`,
    }: {
        question: string;
        defaultValue?: string;
        validate?: (input: string) => boolean;
        onInvalid?: (input: string) => string | void;
    }): Promise<string> => {
        const rl = readline.createInterface({
            input: process.stdin,
            output: process.stdout,
        });

        const fullQuestion = `${CONFIG.fg_color.cyan}?${
            CONFIG.style.reset
        } ${question}${defaultValue ? ` [${defaultValue}]` : ""}: `;

        return new Promise((resolve) => {
            rl.question(fullQuestion, (answer) => {
                rl.close();

                const input = answer.trim() || defaultValue;

                if (validate(input)) {
                    resolve(input);
                } else {
                    const error = onInvalid(input);
                    if (error) {
                        console.error(
                            `${CONFIG.fg_color.red}${CONFIG.special_chars.xmark}${CONFIG.style.reset} ${error}`
                        );
                    }
                    resolve(
                        logger.ask({
                            question,
                            defaultValue,
                            validate,
                            onInvalid,
                        })
                    );
                }
            });
        });
    },
};
