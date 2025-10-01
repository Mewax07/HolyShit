import { CONFIG } from "./logger";

export class LexerError extends Error {
    constructor(
        public message: string,
        public line: number,
        public column: number,
        public name: string = "LexerError"
    ) {
        super(message);
        this.name = name;
    }
}

export class ParseError extends Error {
    constructor(
        public message: string,
        public line: number,
        public column: number,
        public found?: string,
        public sourceLine?: string
    ) {
        super(message);
        this.name = "ParseError";
    }
}

export function printError(
    msg: string,
    line: number,
    column: number,
    found?: string,
    sourceLine?: string,
    filePath?: string
) {
    console.error(`\n\n\x1b[31m[SyntaxError]\x1b[0m ${msg}`);
    console.error(
        ` → at line ${line}, column ${column}${
            found ? ` — found: "${found}"` : ""
        }`
    );
    if (sourceLine && found) {
        const columnIndex = column - 1;

        const before = sourceLine.slice(0, columnIndex);
        const token = sourceLine.slice(columnIndex, columnIndex + found.length);
        const after = sourceLine.slice(columnIndex + found.length);

        const pointer =
            " ".repeat(before.length) + "^".repeat(token.length);


        console.error(
            ` → ${before}${CONFIG.fg_color.red}${token}${CONFIG.style.reset}${after}\n   ${CONFIG.fg_color.red}${pointer}${CONFIG.style.reset}\n`
        );
    }
}
