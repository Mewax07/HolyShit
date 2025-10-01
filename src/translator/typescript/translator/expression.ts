import {
    ArrayLiteral,
    AssignmentExpression,
    BinaryExpression,
    BooleanLiteral,
    CallExpression,
    Expr,
    Identifier,
    Literal,
    LiteralExpr,
    MemberExpression,
    NumericLiteral,
    ObjectLiteral,
    StringLiteral,
} from "../../../frontend/ast";
import { translate } from "../main";

export function translate_literals(astNode: LiteralExpr): string {
    switch (astNode.kind) {
        case "NumericLiteral":
            if (Number.isInteger((astNode as Literal).value)) {
                return parseInt(
                    (astNode as NumericLiteral).value.toString()
                ).toString();
            } else {
                return parseFloat(
                    (astNode as NumericLiteral).value.toString()
                ).toString();
            }

        case "StringLiteral":
        case "CharLiteral":
            return `"${(astNode as StringLiteral).value.toString()}"`;

        case "BooleanLiteral":
            return `${(astNode as BooleanLiteral).value}`;

        case "ArrayLiteral":
            return `[${(astNode as ArrayLiteral).elements
                .map((el) => translate(el))
                .join(", ")}]`;

        default:
            return `// Unknown literal type: ${astNode.kind}`;
    }
}

export function translate_identifier(astNode: Identifier): string {
    return astNode.symbol.toString();
}

export function translate_binary_expression(astNode: BinaryExpression): string {
    const left = translate(astNode.left);
    const right = translate(astNode.right);

    return `${left.toString()} ${astNode.operator} ${right.toString()}`;
}

export function translate_assignment(astNode: AssignmentExpression): string {
    return `${translate(astNode.assignee)} = ${translate(astNode.value)}`;
}

export function translate_member_expression(astNode: MemberExpression): string {
    const object = translate(astNode.object);
    const property = translate(astNode.property);

    return `${object}.${property}`;
}

export function translate_object_literal(astNode: ObjectLiteral): string {
    return `{${astNode.properties
        .map((prop) => {
            const key = prop.key;
            const value = translate(prop.value);
            return `${key}: ${value},`;
        })
        .join("\n\t")}}`;
}

export function translate_call_expression(astNode: CallExpression): string {
    const args = astNode.args.map((arg) => translate(arg)).join(", ");
    const caller = translate(astNode.callee);

    return `${caller}(${args})`;
}
