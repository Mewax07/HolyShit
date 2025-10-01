export type NodeType =
    | "Program"
    | "VariableDeclaration"
    | "FunctionDeclaration"
    | "ReturnStmt"
    | "LibImportStmt"
    | "BinaryExpression"
    | "AssignmentExpression"
    | "MemberExpression"
    | "PropertyExpression"
    | "CallExpression"
    | "NumericLiteral"
    | "StringLiteral"
    | "CharLiteral"
    | "BooleanLiteral"
    | "ObjectLiteral"
    | "Identifier"
    | "SimpleTypeNode"
    | "GenericTypeNode"
    | "ArrayLiteral"
    | "TypeDeclaration"
    /**
     * @experimental Experimental feature for comments
     */
    | "Comment";

export type TypeNode = SimpleTypeNode | GenericTypeNode;

export type PrimitiveType =
    | "@int"
    | "@float"
    | "@number"
    | "@long"
    | "@char"
    | "@string"
    | "@bool"
    | "@any"
    | "@void"
    | "@null";

export interface Stmt {
    kind: NodeType;
}

export interface Expr extends Stmt {}

export interface Literal extends Expr {
    value: number | string | boolean;
}

export type LiteralExpr =
    | NumericLiteral
    | StringLiteral
    | CharLiteral
    | BooleanLiteral
    | ArrayLiteral
    | ObjectLiteral;

export interface Program extends Stmt {
    kind: "Program";
    body: Stmt[];
}

export interface VariableDeclaration extends Stmt {
    kind: "VariableDeclaration";
    constant: boolean;
    identifier: string;
    value?: Expr;
    type?: PrimitiveType;
}

export interface FunctionDeclaration extends Stmt {
    kind: "FunctionDeclaration";
    name: string;
    parameters: Parameters[];
    body: Stmt[];
    returnedType: PrimitiveType;
    exported?: boolean;
}

export interface ReturnStmt extends Stmt {
    kind: "ReturnStmt";
    value?: Expr;
}

export interface LibImportStmt extends Stmt {
    kind: "LibImportStmt";
    libPath: string;
    imports: string[];
    asName: string;
}

export interface Parameters {
    kind: "Parameters";
    name: string;
    type: TypeNode;
    defaultValue?: LiteralExpr | undefined;
}

export interface BinaryExpression extends Expr {
    kind: "BinaryExpression";
    left: Expr;
    right: Expr;
    operator: string;
}

export interface AssignmentExpression extends Expr {
    kind: "AssignmentExpression";
    assignee: Expr;
    value: Expr;
}

export interface MemberExpression extends Expr {
    kind: "MemberExpression";
    object: Expr;
    property: Expr;
    computed: boolean;
}

export interface PropertyExpression extends Expr {
    kind: "PropertyExpression";
    key: string;
    value: Expr;
}

export interface CallExpression extends Expr {
    kind: "CallExpression";
    args: Expr[];
    callee: Expr;
}

export interface NumericLiteral extends Literal {
    kind: "NumericLiteral";
    value: number | string;
}

export interface StringLiteral extends Literal {
    kind: "StringLiteral";
    value: string;
}

export interface CharLiteral extends Literal {
    kind: "CharLiteral";
    value: string;
}

export interface BooleanLiteral extends Literal {
    kind: "BooleanLiteral";
    value: boolean;
}

export interface ObjectLiteral extends Literal {
    kind: "ObjectLiteral";
    properties: PropertyExpression[];
}

export interface Identifier extends Expr {
    kind: "Identifier";
    symbol: string;
}

export interface SimpleTypeNode extends Expr {
    kind: "SimpleTypeNode";
    type: PrimitiveType;
}

export interface GenericTypeNode extends Expr {
    kind: "GenericTypeNode";
    name: string;
    typeParameters: TypeNode[];
}

export interface ArrayLiteral extends Literal {
    kind: "ArrayLiteral";
    elements: Expr[];
}

export interface TypeMember {
    name: string;
    type: TypeNode;
}

export interface TypeDeclaration extends Stmt {
    kind: "TypeDeclaration";
    name: string;
    members: TypeMember[];
}

/**
 * @experimental Experimental feature for comments
 */
export interface Comment extends Stmt {
    kind: "Comment";
    value: string;
    type: "LineComment" | "MultilineComment";
    position: {
        line: number;
        column: number;
    };
}
