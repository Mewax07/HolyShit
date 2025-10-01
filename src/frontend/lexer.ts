import { LexerError } from "../utils/error";

export enum TokenType {
    // === LITERALS TYPES ===
    "NUMBER_LITERAL", // Tout les nombres (42, 3.14, -0.001) [type: @number]
    "INT_LITERAL", // Nombre entier (42, -5) [type: @int]
    "FLOAT_LITERAL", // Nombre à virgule flottante (3.14, -0.001) [type: @float]
    "LONG_LITERAL", // Nombre long et précis (410012354212) [type: @long]
    "STRING_LITERAL", // Chaîne de charactères ("Hello", "World") [type: @string]
    "CHAR_LITERAL", // Charactères unique ('a', '\n') [type: @char]
    "BOOL_LITERAL", // Booléens (true, false) [type: @bool]
    "NULL_LITERAL", // Littéral nulle ou équivalant (null, none) [type: @null]

    "VOID", // Void

    // === KEYWORD & IDENTIFIER ===
    "IDENTIFIER",
    "KEYWORD",

    // +++++++++++++
    // === DECLARATION & TYPES ===
    "CONST",
    "LET",
    "TYPE",
    "ENUM",
    "STRUCT",
    "SIZEOF",
    "TYPEOF",

    // === FUNCTION & PROCESS LINKER ===
    "FN",
    "EXPORT",
    "LIB",
    "RETURN",

    // === CONTROLS ===
    "IF",
    "ELSE",
    "SWITCH",
    "CASE",
    "DEFAULT",
    "WHILE",
    "FOR",
    "LOOP",
    "BREAK",
    "AWAIT",

    // === OTHER ===
    "AS",
    // +++++++++++++

    // === BASIC OPERATOR ===
    "PLUS", // "+"
    "MINUS", // "-"
    "MULTIPLY", // "*"
    "DIVIDE", // "/"
    "MODULO", // "%"
    "EQUALS", // "=",
    "PLUS_EQUALS", // "+="
    "MINUS_EQUALS", // "-="
    "MULTIPLY_EQUALS", // "*="
    "DIVIDE_EQUALS", // "/="
    "MODULO_EQUALS", // "%="
    "EQUALS_EQUALS", // "=="
    "NOT_EQUALS", // "!="
    "LESS", // "<"
    "LESS_EQUALS", // "<="
    "GREATER", // ">"
    "GREATER_EQUALS", // ">="
    "INCREMENT", // "++"
    "DECREMENT", // "--"

    // === LOGICAL OPERATOR ===
    "AND", // Et (&&, and)
    "OR", // Ou (||, or)
    "NOT", // N'est pas (!, not)

    // === BIT TO BIT OPERATOR ===
    "BIT_AND", // Bit et (&)
    "BIT_OR", // Bit ou (|)
    "BIT_XOR", // Bit "xor" (^)
    "BIT_NOT", // Bit n'est pas (~)
    "SHIFT_LEFT", // Décalage de gauche (<<)
    "SHIFT_RIGHT", // Décalage de droite (>>)

    // === DELIMITERS & PUNCTUATION ===
    "LEFT_PAREN", // Parenthèse Gauche "("
    "RIGHT_PAREN", // Paranthèse Droite ")"
    "LEFT_BRACE", // Attache Gauche "{"
    "RIGHT_BRACE", // Attache Droite "}"
    "LEFT_BRACKET", // Support Gauche "["
    "RIGHT_BRACKET", // Support Droite "]"
    "COMMA", // Virgule (,)
    "DOT", // Point (.)
    "SEMICOLON", // Point-virgule (;)
    "COLON", // Deux-points (:)
    "L_ARROW", // Flèche gauche (->)
    "R_ARROW", // Flèche droite (<-)
    "DOUBLE_COLON", // Double deux-points (::)

    // === COMMENTS ===
    "LINE_COMMENT", // Commentaire sur une seule ligne (// This is a comment)
    "MULTILINE_COMMENT", // Commentaire sur plusieur ligne (/* This is a comment */)

    // === SPECIALS ===
    "DOLLAR", // Signe dollar "$"
    "BACKTICK", // "`"

    "EOF", // "End of file" metadata de fin de programme
    "UNKNOWN", // "Unknown token" Token inconnue
}

const KEYWORDS: Record<string, TokenType> = {
    const: TokenType.CONST,
    let: TokenType.LET,
    type: TokenType.TYPE,
    enum: TokenType.ENUM,
    struct: TokenType.STRUCT,
    sizeof: TokenType.SIZEOF,
    typeof: TokenType.TYPEOF,
    fn: TokenType.FN,
    "@export": TokenType.EXPORT,
    "@lib": TokenType.LIB,
    return: TokenType.RETURN,
    if: TokenType.IF,
    else: TokenType.ELSE,
    switch: TokenType.SWITCH,
    case: TokenType.CASE,
    default: TokenType.DEFAULT,
    while: TokenType.WHILE,
    for: TokenType.FOR,
    loop: TokenType.LOOP,
    break: TokenType.BREAK,
    await: TokenType.AWAIT,
    as: TokenType.AS,
};

const TYPES: Record<string, TokenType> = {
    number: TokenType.NUMBER_LITERAL,
    string: TokenType.STRING_LITERAL,
    bool: TokenType.BOOL_LITERAL,
    null: TokenType.NULL_LITERAL,

    int: TokenType.INT_LITERAL,
    float: TokenType.FLOAT_LITERAL,
    long: TokenType.LONG_LITERAL,
    char: TokenType.CHAR_LITERAL,

    void: TokenType.VOID,
};

export interface Token {
    type: TokenType;
    value: string;
    position: {
        line: number;
        column: number;
    };
}

function isAlpha(char: string): boolean {
    return /^[a-zA-Z_@]$/.test(char);
}

function isDigit(char: string): boolean {
    return /^[0-9]$/.test(char);
}

function isAlphaNumeric(char: string): boolean {
    return isAlpha(char) || isDigit(char);
}

function isSkipable(char: string): boolean {
    return /\s/.test(char);
}

export function tokenize(code: string): Token[] {
    const tokens: Token[] = [];
    let line = 1;
    let column = 1;
    let i = 0;

    const advance = () => {
        const char = code[i++];
        if (char === "\n") {
            line++;
            column = 1;
        } else {
            column++;
        }
        return char;
    };

    const peek = () => {
        return code[i];
    };

    while (i < code.length) {
        const char = peek();

        if (isSkipable(char)) {
            advance();
            continue;
        }

        if (char === "/" && code[i + 1] === "/") {
            const startColumn = column;
            advance();
            advance();
            let value = "";
            while (peek() !== "\n" && i < code.length) {
                value += advance();
            }
            if (peek() === "\n") {
                advance();
            }
            tokens.push({
                type: TokenType.LINE_COMMENT,
                value,
                position: { line, column: startColumn },
            });
            continue;
        }

        if (char === "/" && code[i + 1] === "*") {
            const startColumn = column;
            advance();
            advance();
            let value = "";
            while (
                !(peek() === "*" && code[i + 1] === "/") &&
                i < code.length
            ) {
                value += advance();
            }
            if (peek() === "*") advance();
            if (peek() === "/") advance();

            tokens.push({
                type: TokenType.MULTILINE_COMMENT,
                value,
                position: { line, column: startColumn },
            });
            continue;
        }

        if (isDigit(char)) {
            const startColumn = column;
            let value = "";

            while (isDigit(peek())) {
                value += advance();
            }

            if (peek() === "." && isDigit(code[i + 1])) {
                value += advance();
                while (isDigit(peek())) {
                    value += advance();
                }
            }

            // Exp part
            if (peek().toLowerCase() === "e") {
                value += advance();
                if (peek() === "+" || peek() === "-") {
                    value += advance();
                }
                while (isDigit(peek())) {
                    value += advance();
                }
            }

            tokens.push({
                type: TokenType.NUMBER_LITERAL,
                value,
                position: {
                    line,
                    column: startColumn,
                },
            });
            continue;
        }

        const doubleCharSymbols: Record<string, TokenType> = {
            "+=": TokenType.PLUS_EQUALS,
            "-=": TokenType.MINUS_EQUALS,
            "*=": TokenType.MULTIPLY_EQUALS,
            "/=": TokenType.DIVIDE_EQUALS,
            "%=": TokenType.MODULO_EQUALS,
            "==": TokenType.EQUALS_EQUALS,
            "!=": TokenType.NOT_EQUALS,
            "<=": TokenType.LESS_EQUALS,
            ">=": TokenType.GREATER_EQUALS,
            "&&": TokenType.AND,
            "||": TokenType.OR,
            "++": TokenType.INCREMENT,
            "--": TokenType.DECREMENT,
            "<<": TokenType.SHIFT_LEFT,
            ">>": TokenType.SHIFT_RIGHT,
            "->": TokenType.L_ARROW,
            "<-": TokenType.R_ARROW,
            "::": TokenType.DOUBLE_COLON,
        };

        const nextChar = code[i + 1];
        if (char + nextChar in doubleCharSymbols) {
            const startColumn = column;
            const symbol = advance() + advance();
            tokens.push({
                type: doubleCharSymbols[symbol],
                value: symbol,
                position: {
                    line,
                    column: startColumn,
                },
            });
            continue;
        }

        const singleCharSymbols: Record<string, TokenType> = {
            "+": TokenType.PLUS,
            "-": TokenType.MINUS,
            "*": TokenType.MULTIPLY,
            "/": TokenType.DIVIDE,
            "%": TokenType.MODULO,
            "=": TokenType.EQUALS,
            "<": TokenType.LESS,
            ">": TokenType.GREATER,
            "!": TokenType.NOT,
            "&": TokenType.BIT_AND,
            "|": TokenType.BIT_OR,
            "^": TokenType.BIT_XOR,
            "~": TokenType.BIT_NOT,
            "(": TokenType.LEFT_PAREN,
            ")": TokenType.RIGHT_PAREN,
            "{": TokenType.LEFT_BRACE,
            "}": TokenType.RIGHT_BRACE,
            "[": TokenType.LEFT_BRACKET,
            "]": TokenType.RIGHT_BRACKET,
            ",": TokenType.COMMA,
            ".": TokenType.DOT,
            ";": TokenType.SEMICOLON,
            ":": TokenType.COLON,
            $: TokenType.DOLLAR,
            "`": TokenType.BACKTICK,
        };

        if (char in singleCharSymbols) {
            const startColumn = column;
            const symbol = advance();
            tokens.push({
                type: singleCharSymbols[symbol],
                value: symbol,
                position: {
                    line,
                    column: startColumn,
                },
            });
            continue;
        }

        if (isAlpha(char)) {
            const startColumn = column;
            let value = "";
            while (isAlphaNumeric(peek())) {
                value += advance();
            }

            if (value.startsWith("@")) {
                const base = value.slice(1);
                if (TYPES[base]) {
                    tokens.push({
                        type: TYPES[base],
                        value,
                        position: { line, column: startColumn },
                    });
                    continue;
                }
            }

            const tokenType = KEYWORDS[value] || TokenType.IDENTIFIER;
            tokens.push({
                type: tokenType,
                value,
                position: { line, column: startColumn },
            });
            continue;
        }

        if (char === '"' || char === "`") {
            const startColumn = column;
            const quote = advance();
            let value = "";
            while (peek() !== quote && i < code.length) {
                value += advance();
            }
            advance();
            tokens.push({
                type: TokenType.STRING_LITERAL,
                value,
                position: {
                    line,
                    column: startColumn,
                },
            });
            continue;
        }

        if (char === "'") {
            const startColumn = column;
            const quote = advance();
            let value = "";
            while (peek() !== quote && i < code.length) {
                value += advance();
            }
            advance();
            tokens.push({
                type: TokenType.CHAR_LITERAL,
                value,
                position: {
                    line,
                    column: startColumn,
                },
            });
            continue;
        }

        tokens.push({
            type: TokenType.UNKNOWN,
            value: char,
            position: {
                line,
                column,
            },
        });

        throw new LexerError(`Unknown character "${char}"`, line, column);
    }

    tokens.push({
        type: TokenType.EOF,
        value: "EOF",
        position: {
            line,
            column,
        },
    });

    return tokens;
}
