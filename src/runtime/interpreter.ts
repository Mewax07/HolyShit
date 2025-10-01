import {
    ArrayLiteral,
    AssignmentExpression,
    BinaryExpression,
    CallExpression,
    Comment,
    FunctionDeclaration,
    Identifier,
    LibImportStmt,
    Literal,
    MemberExpression,
    ObjectLiteral,
    Program,
    PropertyExpression,
    ReturnStmt,
    Stmt,
    VariableDeclaration,
} from "../frontend/ast";
import { logger } from "../utils/logger";
import Environment from "./environment";
import {
    eval_array_literal,
    eval_assignment,
    eval_binary_expression,
    eval_call_expression,
    eval_comment,
    eval_identifier,
    eval_literals,
    eval_member_expression,
    eval_object_expr as eval_object_expression,
    eval_property,
} from "./eval/expressions";
import {
    eval_function_declaration,
    eval_program,
    eval_return_statement,
    eval_var_declaration,
    importLib,
} from "./eval/statements";
import { RuntimeValue } from "./value";

export function evaluate(astNode: Stmt, env: Environment): RuntimeValue {
    switch (astNode.kind) {
        // Statements
        case "Program":
            return eval_program(astNode as Program, env);
        case "VariableDeclaration":
            return eval_var_declaration(astNode as VariableDeclaration, env);
        case "FunctionDeclaration":
            return eval_function_declaration(
                astNode as FunctionDeclaration,
                env
            );
        case "ReturnStmt":
            return eval_return_statement(astNode as ReturnStmt, env);
        case "LibImportStmt":
            return importLib(astNode as LibImportStmt, env);

        // Expressions
        case "NumericLiteral":
        case "StringLiteral":
        case "CharLiteral":
        case "BooleanLiteral":
            return eval_literals(astNode as Literal, env);
        case "ArrayLiteral":
            return eval_array_literal(astNode as ArrayLiteral, env);
        case "ObjectLiteral":
            return eval_object_expression(astNode as ObjectLiteral, env);
        case "Identifier":
            return eval_identifier(astNode as Identifier, env);
        case "BinaryExpression":
            return eval_binary_expression(astNode as BinaryExpression, env);
        case "AssignmentExpression":
            return eval_assignment(astNode as AssignmentExpression, env);
        case "MemberExpression":
            return eval_member_expression(astNode as MemberExpression, env);
        case "PropertyExpression":
            return eval_property(astNode as PropertyExpression, env);
        case "CallExpression":
            return eval_call_expression(astNode as CallExpression, env);

        // Comment & Errors
        case "Comment":
            return eval_comment(astNode as Comment);

        default:
            logger.error(`Unknown node type: ${astNode.kind}`);
            return {
                type: "@null",
                value: null,
            } as RuntimeValue;
    }
}
