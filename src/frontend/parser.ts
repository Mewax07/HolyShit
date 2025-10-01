import { ParseError } from "../utils/error";
import Cfg from "../utils/package";
import {
    AssignmentExpression,
    BinaryExpression,
    BooleanLiteral,
    CallExpression,
    CharLiteral,
    Comment,
    Expr,
    FunctionDeclaration,
    Identifier,
    LibImportStmt,
    MemberExpression,
    NumericLiteral,
    ObjectLiteral,
    Parameters,
    Program,
    PropertyExpression,
    ReturnStmt,
    Stmt,
    StringLiteral,
    PrimitiveType,
    VariableDeclaration,
    SimpleTypeNode,
    GenericTypeNode,
    TypeNode,
    ArrayLiteral,
    TypeMember,
    TypeDeclaration,
    LiteralExpr,
} from "./ast";
import { Token, tokenize, TokenType } from "./lexer";

export default class Parser {
    private tokens: Token[] = [];
    private sourceLines: string[] = [];
    private config: Cfg = Cfg.getInstance();

    private not_eof(): boolean {
        return this.tokens[0]?.type !== TokenType.EOF;
    }

    private at() {
        return this.tokens[0] as Token;
    }

    private eat() {
        return this.tokens.shift() as Token;
    }

    private getLine(line: number): string {
        return this.sourceLines[line - 1] || "";
    }

    public isTypeToken(tokenType: TokenType): boolean {
        return (
            tokenType === TokenType.INT_LITERAL ||
            tokenType === TokenType.FLOAT_LITERAL ||
            tokenType === TokenType.LONG_LITERAL ||
            tokenType === TokenType.NUMBER_LITERAL ||
            tokenType === TokenType.CHAR_LITERAL ||
            tokenType === TokenType.STRING_LITERAL ||
            tokenType === TokenType.BOOL_LITERAL ||
            tokenType === TokenType.NULL_LITERAL ||
            tokenType === TokenType.VOID
        );
    }

    private expect(
        type: TokenType | null,
        element: any = {
            expect: undefined,
            message: undefined,
            accepted: {
                actived: false,
                values: [],
            },
        }
    ) {
        const prev = this.tokens.shift() as Token;

        const {
            expect: expectedValue,
            message: errorMessage,
            accepted,
        } = element;

        if (type !== null && prev.type === type) {
            return prev;
        }

        if (
            accepted?.actived &&
            (accepted.values.includes(prev.value) ||
                accepted.values.includes(prev.type))
        ) {
            return prev;
        }

        throw new ParseError(
            errorMessage ??
                (expectedValue
                    ? `Expected "${expectedValue}" but got "${prev.value}"`
                    : `Unexpected token "${prev.value}" (${prev.type})`),
            prev.position.line,
            prev.position.column,
            prev.value,
            this.getLine(prev.position.line)
        );
    }

    public produceAST(sourceLines: string): Program {
        this.tokens = tokenize(sourceLines);
        this.sourceLines = sourceLines.split("\n");

        const program: Program = {
            kind: "Program",
            body: [],
        };

        while (this.not_eof()) {
            program.body.push(this.parse_stmt());
        }

        return program;
    }

    private parse_stmt(): Stmt {
        switch (this.at().type) {
            case TokenType.LET:
            case TokenType.CONST:
                return this.parse_variable_declaration();

            case TokenType.FN:
                return this.parse_function_declaration();

            case TokenType.RETURN:
                return this.parse_return_statement();

            case TokenType.LIB:
                return this.parse_lib_import();

            case TokenType.EXPORT:
                return this.parse_decorated_statement();

            case TokenType.TYPE:
                return this.parse_type_declaration();

            case TokenType.LINE_COMMENT:
            case TokenType.MULTILINE_COMMENT:
                return this.parse_comment();

            default:
                const expr = this.parse_expression();

                this.expect(TokenType.SEMICOLON, { expect: ";" });

                return expr;
        }
    }

    private parse_type_declaration(): Stmt {
        this.eat();

        const name = this.expect(TokenType.IDENTIFIER, {
            expect: "type name",
        }).value;

        this.expect(TokenType.EQUALS, { expect: "=" });
        this.expect(TokenType.LEFT_BRACE, { expect: "{" });

        const members: TypeMember[] = [];

        while (this.at().type !== TokenType.RIGHT_BRACE) {
            const memberName = this.expect(TokenType.IDENTIFIER, {
                expect: "member name",
            }).value;
            this.expect(TokenType.COLON, { expect: ":" });

            const typeNode = this.parse_type();

            members.push({
                name: memberName,
                type: typeNode,
            });

            this.expect(TokenType.SEMICOLON, { expect: ";" });
        }

        this.expect(TokenType.RIGHT_BRACE, { expect: "}" });

        return {
            kind: "TypeDeclaration",
            name,
            members,
        } as TypeDeclaration;
    }

    private parse_decorated_statement(): Stmt {
        this.eat();
        const next = this.at();
        if (next.type === TokenType.FN) {
            const fn = this.parse_function_declaration();
            (fn as FunctionDeclaration).exported = true;
            return fn;
        }

        throw new Error("Unexpected decorator target: " + next.value);
    }

    private parse_lib_import(): Stmt {
        this.expect(TokenType.LIB, { expect: "lib" });

        this.expect(TokenType.LEFT_PAREN);
        const libPath = this.expect(TokenType.STRING_LITERAL).value;
        this.expect(TokenType.RIGHT_PAREN);

        this.expect(TokenType.LEFT_BRACE);

        const identifiers: string[] = [];

        if (this.at().type === TokenType.MULTIPLY) {
            this.eat();
            this.expect(TokenType.RIGHT_BRACE);

            this.expect(
                TokenType.AS,
                "Unexpected token after '*' (required: as)"
            );
            const asName = this.expect(
                TokenType.IDENTIFIER,
                "Expected identifier after 'as'"
            ).value;

            return {
                kind: "LibImportStmt",
                libPath,
                imports: ["*"],
                asName,
            } as LibImportStmt;
        }

        while (this.not_eof() && this.at().type !== TokenType.RIGHT_BRACE) {
            const id = this.expect(TokenType.IDENTIFIER).value;
            identifiers.push(id);

            if (this.at().type === TokenType.COMMA) {
                this.eat();
            }
        }

        this.expect(TokenType.RIGHT_BRACE);

        this.expect(TokenType.AS, { expect: "as" });
        this.expect(TokenType.IDENTIFIER, { expect: "identifier" });

        return {
            kind: "LibImportStmt",
            libPath,
            imports: identifiers,
        } as LibImportStmt;
    }

    private parse_return_statement(): Stmt {
        this.eat();

        if (this.at().type === TokenType.SEMICOLON) {
            this.eat();
            return {
                kind: "ReturnStmt",
                returnType: "@void",
            } as ReturnStmt;
        }

        const value = this.parse_expression();

        this.expect(
            TokenType.SEMICOLON,
            "Return statement must end with a semicolon."
        );

        const returnType = "@any";

        return {
            kind: "ReturnStmt",
            value,
            returnType,
        } as ReturnStmt;
    }

    private parse_function_declaration(): Stmt {
        this.eat();
        const name = this.expect(
            TokenType.IDENTIFIER,
            "Expected function name following 'fn' keyword."
        ).value;

        const params = this.parse_parameters();

        let returnedType: PrimitiveType = "@void";
        if (this.at().type === TokenType.COLON) {
            this.eat();

            const next = this.at();
            if (!this.isTypeToken(next.type as TokenType)) {
                throw new Error(
                    `Expected a valid return type after ':', but got '${next.value}'`
                );
            }

            returnedType = next.value as PrimitiveType;
            this.eat();
        }

        this.expect(
            TokenType.LEFT_BRACE,
            "Expected '{' after function declaration."
        );

        const body: Stmt[] = [];

        while (this.not_eof() && this.at().type !== TokenType.RIGHT_BRACE) {
            body.push(this.parse_stmt());
        }

        this.expect(TokenType.RIGHT_BRACE, "Expected '}' after function body.");

        const fn = {
            kind: "FunctionDeclaration",
            name,
            parameters: params,
            body,
            returnedType,
        } as FunctionDeclaration;
        return fn;
    }

    private parse_type(): TypeNode {
        const token = this.eat();

        const primitiveTypes = [
            "@int",
            "@float",
            "@number",
            "@long",
            "@char",
            "@string",
            "@bool",
            "@null",
            "@void",
            "@any",
        ];

        if (primitiveTypes.includes(token.value)) {
            return {
                kind: "SimpleTypeNode",
                type: token.value as PrimitiveType,
            } as SimpleTypeNode;
        }

        const genericTypes = [
            "@array",
            "@tuple",
            "@object",
            "@map",
            "@promise",
            "@result",
            "@optional",
        ];
        if (genericTypes.includes(token.value)) {
            const genericType: GenericTypeNode = {
                kind: "GenericTypeNode",
                name: token.value,
                typeParameters: [],
            };

            this.expect(TokenType.LESS, { expect: "<" });

            while (true) {
                const typeArg = this.parse_type();
                genericType.typeParameters.push(typeArg);

                if (this.at().type === TokenType.COMMA) {
                    this.eat();
                } else {
                    break;
                }
            }

            this.expect(TokenType.GREATER, { expect: ">" });

            return genericType;
        }

        return {
            kind: "SimpleTypeNode",
            type: token.value,
        } as SimpleTypeNode;
    }

    private parse_variable_declaration(): Stmt {
        const isConstant = this.eat().type === TokenType.CONST;
        const identifier = this.expect(TokenType.IDENTIFIER, {
            expect: "identifier",
            message: "Expected identifier after 'let' or 'const'",
        }).value;

        let type = "@any";

        if (this.at().type === TokenType.COLON) {
            this.eat();
            const parsed_type = this.parse_type();
            if (parsed_type.kind === "SimpleTypeNode") {
                type = parsed_type.type;
            } else if (parsed_type.kind === "GenericTypeNode") {
                type = parsed_type.name;
            }
        }

        if (this.at().type === TokenType.SEMICOLON) {
            this.eat();
            if (isConstant) {
                throw new ParseError(
                    `Expected value after 'const'`,
                    this.at().position.line,
                    this.at().position.column,
                    this.at().value,
                    this.getLine(this.at().position.line)
                );
            }

            return {
                kind: "VariableDeclaration",
                constant: isConstant,
                identifier,
                type: type,
            } as VariableDeclaration;
        }

        this.expect(TokenType.EQUALS, { expect: "=" });
        const declaration = {
            kind: "VariableDeclaration",
            constant: isConstant,
            identifier,
            value: this.parse_expression(),
            type,
        } as VariableDeclaration;

        this.expect(TokenType.SEMICOLON, { expect: ";" });

        return declaration;
    }

    private parse_comment(): Stmt {
        const comment = this.eat();

        return {
            kind: "Comment",
            value: comment.value,
            type:
                comment.type === TokenType.LINE_COMMENT
                    ? "LineComment"
                    : "MultilineComment",

            position: comment.position,
        } as Comment;
    }

    private parse_expression(): Expr {
        return this.parse_assignment_expression();
    }

    private parse_assignment_expression(): Expr {
        const left = this.parse_object_expr();

        if (this.at().type === TokenType.EQUALS) {
            this.eat();
            const value = this.parse_assignment_expression();
            return {
                kind: "AssignmentExpression",
                assignee: left,
                value,
            } as AssignmentExpression;
        }

        return left;
    }

    private parse_object_expr() {
        if (this.at().type !== TokenType.LEFT_BRACE) {
            return this.parse_comparison_expression();
        }

        this.eat();
        const properties = new Array<PropertyExpression>();

        while (this.not_eof() && this.at().type !== TokenType.RIGHT_BRACE) {
            const key = this.expect(
                TokenType.IDENTIFIER,
                "Object literal key expected"
            ).value;

            if (this.at().type === TokenType.COMMA) {
                this.eat();
                properties.push({
                    key,
                    kind: "PropertyExpression",
                    value: { kind: "Identifier", symbol: key },
                } as PropertyExpression);
                continue;
            } else if (this.at().type === TokenType.RIGHT_BRACE) {
                properties.push({
                    key,
                    kind: "PropertyExpression",
                    value: { kind: "Identifier", symbol: key },
                } as PropertyExpression);
                continue;
            }

            this.expect(
                TokenType.COLON,
                "Missing colon following identifier in ObjectExpr"
            );
            const value = this.parse_expression();

            properties.push({ kind: "PropertyExpression", value, key });
            if (this.at().type !== TokenType.RIGHT_BRACE) {
                this.expect(
                    TokenType.COMMA,
                    "Expected comma or closing bracket following property"
                );
            }
        }

        this.expect(
            TokenType.RIGHT_BRACE,
            "Object literal missing closing brace."
        );
        return { kind: "ObjectLiteral", properties } as ObjectLiteral;
    }

    private parse_comparison_expression(): Expr {
        let left = this.parse_additive_expression();

        while (
            this.at().value === "<" ||
            this.at().value === ">" ||
            this.at().value === "==" ||
            this.at().value === "!=" ||
            this.at().value === "<=" ||
            this.at().value === ">="
        ) {
            const operator = this.eat().value;
            const right = this.parse_additive_expression();

            left = {
                kind: "BinaryExpression",
                left,
                right,
                operator: operator,
            } as BinaryExpression;
        }

        return left;
    }

    private parse_additive_expression(): Expr {
        let left = this.parse_multiplicative_expression();

        while (this.at().value === "+" || this.at().value === "-") {
            const operator = this.eat().value;
            const right = this.parse_multiplicative_expression();

            left = {
                kind: "BinaryExpression",
                left,
                right,
                operator: operator,
            } as BinaryExpression;
        }

        return left;
    }

    private parse_multiplicative_expression(): Expr {
        let left = this.parse_call_expression();

        while (
            this.at().value === "*" ||
            this.at().value === "/" ||
            this.at().value === "%"
        ) {
            const operator = this.eat().value;
            const right = this.parse_call_expression();

            left = {
                kind: "BinaryExpression",
                left,
                right,
                operator: operator,
            } as BinaryExpression;
        }

        return left;
    }

    private parse_call_expression(): Expr {
        let expr = this.parse_member_expr();

        while (this.at().type === TokenType.LEFT_PAREN) {
            const args = this.parse_args_list();

            expr = {
                kind: "CallExpression",
                callee: expr,
                args: args,
            } as CallExpression;
        }

        return expr;
    }

    private parse_args_list(): Expr[] {
        this.expect(TokenType.LEFT_PAREN, "Expected '(' in function call.");

        const args: Expr[] = [];

        if (this.at().type !== TokenType.RIGHT_PAREN) {
            do {
                args.push(this.parse_expression());
            } while (this.at().type === TokenType.COMMA && this.eat());
        }

        this.expect(TokenType.RIGHT_PAREN, "Expected ')' after arguments.");

        return args;
    }

    private parse_member_expr(): Expr {
        let object = this.parse_primary_expression();

        while (
            this.at().type === TokenType.DOT ||
            this.at().type === TokenType.LEFT_BRACKET
        ) {
            const operator = this.eat();
            let property: Expr;
            let computed: boolean;

            if (operator.type == TokenType.DOT) {
                computed = false;
                property = this.parse_primary_expression();
                if (property.kind != "Identifier") {
                    throw `Cannonot use dot operator without right hand side being a identifier`;
                }
            } else {
                computed = true;
                property = this.parse_expression();
                this.expect(
                    TokenType.RIGHT_BRACKET,
                    "Missing closing bracket in computed value."
                );
            }

            object = {
                kind: "MemberExpression",
                object,
                property,
                computed,
            } as MemberExpression;
        }

        return object;
    }

    private parse_primary_expression(): Expr {
        const tk = this.at().type;

        switch (tk) {
            case TokenType.IDENTIFIER:
                if (this.at().value === "true" || this.at().value === "false") {
                    return {
                        kind: "BooleanLiteral",
                        value: this.eat().value === "true",
                    } as BooleanLiteral;
                }
                return {
                    kind: "Identifier",
                    symbol: this.eat().value,
                } as Identifier;
            case TokenType.NUMBER_LITERAL:
                return {
                    kind: "NumericLiteral",
                    value: this.config.getWithProfile("use_true_maths")
                        ? this.eat().value
                        : parseFloat(this.eat().value),
                } as NumericLiteral;
            case TokenType.STRING_LITERAL:
                return {
                    kind: "StringLiteral",
                    value: this.eat().value,
                } as StringLiteral;
            case TokenType.CHAR_LITERAL:
                return {
                    kind: "CharLiteral",
                    value: this.eat().value,
                } as CharLiteral;
            case TokenType.BOOL_LITERAL:
                return {
                    kind: "BooleanLiteral",
                    value: this.eat().value === "true",
                } as BooleanLiteral;
            case TokenType.LEFT_BRACKET:
                return this.parse_array_literal();
            default:
                throw new ParseError(
                    `Unexpected token ${this.at().value}`,
                    this.at().position.line,
                    this.at().position.column,
                    this.at().value,
                    this.getLine(this.at().position.line)
                );
        }
    }

    private parse_array_literal(): Expr {
        this.expect(
            TokenType.LEFT_BRACKET,
            "Expected '[' to start array literal"
        );

        const elements: Expr[] = [];

        if (this.at().type !== TokenType.RIGHT_BRACKET) {
            do {
                elements.push(this.parse_expression());
            } while (this.at().type === TokenType.COMMA && this.eat());
        }

        this.expect(
            TokenType.RIGHT_BRACKET,
            "Expected ']' after array elements"
        );

        return {
            kind: "ArrayLiteral",
            elements,
        } as ArrayLiteral;
    }

    private parse_parameters(): Parameters[] {
        this.expect(TokenType.LEFT_PAREN, "Expected '(' after function name.");

        const parameters: Parameters[] = [];

        if (this.at().type !== TokenType.RIGHT_PAREN) {
            do {
                const name = this.expect(
                    TokenType.IDENTIFIER,
                    "Expected parameter name."
                ).value;

                let type: TypeNode = { kind: "SimpleTypeNode", type: "@any" };
                let defaultValue: LiteralExpr | undefined = undefined;

                if (this.at().type === TokenType.COLON) {
                    this.expect(TokenType.COLON);
                    type = this.parse_type();
                }

                if (this.at().type === TokenType.EQUALS) {
                    this.expect(TokenType.EQUALS);
                    const tok = this.at();

                    switch (tok.type) {
                        case TokenType.STRING_LITERAL:
                            this.eat();
                            defaultValue = {
                                kind: "StringLiteral",
                                value: tok.value,
                            };
                            break;
                        case TokenType.INT_LITERAL:
                        case TokenType.NUMBER_LITERAL:
                        case TokenType.FLOAT_LITERAL:
                        case TokenType.LONG_LITERAL:
                            this.eat();
                            defaultValue = {
                                kind: "NumericLiteral",
                                value: tok.value,
                            };
                            break;
                        case TokenType.BOOL_LITERAL:
                            this.eat();
                            defaultValue = {
                                kind: "BooleanLiteral",
                                value: tok.value === "true",
                            };
                            break;
                        case TokenType.CHAR_LITERAL:
                            this.eat();
                            defaultValue = {
                                kind: "CharLiteral",
                                value: tok.value,
                            };
                            break;
                        case TokenType.NULL_LITERAL:
                            this.eat();
                            defaultValue = {
                                kind: "ObjectLiteral",
                                properties: [],
                                value: tok.value,
                            };
                            break;
                        default:
                            throw new Error(
                                `Unexpected token '${tok.type}' for default parameter value.`
                            );
                    }
                }

                parameters.push({
                    kind: "Parameters",
                    name,
                    type,
                    defaultValue,
                });
            } while (this.at().type === TokenType.COMMA && this.eat());
        }

        this.expect(TokenType.RIGHT_PAREN, "Expected ')' after parameters.");

        return parameters;
    }
}
