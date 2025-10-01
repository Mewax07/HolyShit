import {
    ArrayLiteral,
    AssignmentExpression,
    BinaryExpression,
    BooleanLiteral,
    CallExpression,
    Comment,
    Expr,
    FunctionDeclaration,
    Identifier,
    MemberExpression,
    NumericLiteral,
    ObjectLiteral,
    PropertyExpression,
    StringLiteral,
    TypeNode,
} from "../../frontend/ast";
import { logger } from "../../utils/logger";
import _Number from "../../utils/number";
import Cfg from "../../utils/package";
import Environment from "../environment";
import { evaluate } from "../interpreter";
import {
    ArrayValue,
    FunctionValue,
    HS_ARRAY,
    HS_BOOL,
    HS_CHAR,
    HS_FLOAT,
    HS_INT,
    HS_LONG,
    HS_NULL,
    HS_NUMBER,
    HS_STRING,
    NativeFunctionValue,
    NumberValue,
    ObjectValue,
    RuntimeValue,
} from "../value";

export function isNumericType(type: string): boolean {
    const numericTypes = ["@int", "@float", "@long", "@number"];
    return numericTypes.includes(type);
}

function eval_number_type(astNode: NumericLiteral): RuntimeValue {
    const value = typeof astNode.value === "string" ? parseFloat(astNode.value) : astNode.value;

    if (Number.isInteger(value)) {
        if (Number.isSafeInteger(value)) {
            return HS_INT(value);
        } else {
            return HS_LONG(value);
        }
    }

    if (typeof value === "number" && isFinite(value)) {
        return HS_FLOAT(value);
    }

    return HS_NUMBER(value);
}

export function eval_literals(astNode: Expr, env: Environment): RuntimeValue {
    switch (astNode.kind) {
        case "NumericLiteral":
            return eval_number_type(astNode as NumericLiteral);

        case "StringLiteral":
            return HS_STRING((astNode as StringLiteral).value);

        case "CharLiteral":
            return HS_CHAR((astNode as StringLiteral).value);

        case "BooleanLiteral":
            return HS_BOOL((astNode as BooleanLiteral).value);

        default:
            throw new Error("Unreachable");
    }
}

export function eval_array_literal(
    array: ArrayLiteral,
    env: Environment
): RuntimeValue {
    const elements = array.elements.map((el) => {
        const eval_result = evaluate(el, env);
        return eval_result;
    });
    const uniqueTypes = [...new Set(elements.map((e) => e.type))];
    const subtype = uniqueTypes.length === 1 ? uniqueTypes[0] : "@any";
    return HS_ARRAY(elements, subtype);
}

export function eval_object_expr(
    obj: ObjectLiteral,
    env: Environment
): RuntimeValue {
    const object = { type: "object", properties: new Map() } as ObjectValue;
    for (const { key, value } of obj.properties) {
        const runtimeVal =
            value === undefined
                ? env.lookupVariable(key)
                : evaluate(value, env);

        object.properties.set(key, runtimeVal);
    }

    return object;
}

export function eval_identifier(
    astNode: Identifier,
    env: Environment
): RuntimeValue {
    const value = env.lookupVariable(astNode.symbol);

    if (!value) {
        throw new Error(
            `Undefined identifier '${astNode.symbol}' at unknown location`
        );
    }

    logger.debug(
        `(identifier): $${astNode.symbol}: ${value.type} =`,
        (value as NativeFunctionValue).call
            ? (value as NativeFunctionValue).call
            : (value as unknown as FunctionDeclaration).body
            ? (value as unknown as FunctionDeclaration).body
            : value.value
    );

    return value;
}

function eval_numeric_binary_expression(
    operator: string,
    left: NumberValue,
    right: NumberValue,
    env: Environment
): RuntimeValue {
    let result: number | string;
    const config = Cfg.getInstance();

    if (
        config.getWithProfile("use_true_maths")
    ) {
        const leftNum = new _Number(left.value);
        const rightNum = new _Number(right.value);

        switch (operator) {
            case "+":
                result = leftNum.plus(rightNum).valueOf();
                break;
            case "-":
                result = leftNum.minus(rightNum).valueOf();
                break;
            case "*":
                result = leftNum.times(rightNum).valueOf();
                break;
            case "/":
                if (right.value === 0) {
                    throw new Error("Division by zero");
                }
                result = leftNum.div(rightNum).valueOf();
                break;
            case "%":
                if (right.value === 0) {
                    throw new Error("Modulo by zero");
                }
                result = leftNum.mod(rightNum).valueOf();
                break;

            case "<":
                return HS_BOOL(leftNum.lt(rightNum));
            case ">":
                return HS_BOOL(leftNum.gt(rightNum));
            case "<=":
                return HS_BOOL(leftNum.lte(rightNum));
            case ">=":
                return HS_BOOL(leftNum.gte(rightNum));
            case "==":
                return HS_BOOL(leftNum.eq(rightNum));
            case "!=":
                return HS_BOOL(!leftNum.eq(rightNum));

            default:
                throw new Error(`Unknown operator: ${operator}`);
        }
    } else {
        switch (operator) {
            case "+":
                result = left.value + right.value;
                break;
            case "-":
                result = left.value - right.value;
                break;
            case "*":
                result = left.value * right.value;
                break;
            case "/":
                if (right.value === 0) {
                    throw new Error("Division by zero");
                }
                result = left.value / right.value;
                break;
            case "%":
                if (right.value === 0) {
                    throw new Error("Modulo by zero");
                }
                result = left.value % right.value;
                break;

            case "<":
                return HS_BOOL(left.value < right.value);
            case ">":
                return HS_BOOL(left.value > right.value);
            case "<=":
                return HS_BOOL(left.value <= right.value);
            case ">=":
                return HS_BOOL(left.value >= right.value);
            case "==":
                return HS_BOOL(left.value == right.value);
            case "!=":
                return HS_BOOL(left.value != right.value);

            default:
                throw new Error(`Unknown operator: ${operator}`);
        }
    }

    return eval_number_type({
        kind: "NumericLiteral",
        value: result,
    });
}

export function eval_binary_expression(
    binop: BinaryExpression,
    env: Environment
): RuntimeValue {
    const left = evaluate(binop.left, env);
    const right = evaluate(binop.right, env);

    logger.debug(
        `(binary): ${left.type} ${binop.operator} ${right.type} =`,
        left.value,
        binop.operator,
        right.value,
        `= ${
            eval_numeric_binary_expression(
                binop.operator,
                left as NumberValue,
                right as NumberValue,
                env
            ).value
        }`
    );

    if (isNumericType(left.type) && isNumericType(right.type)) {
        return eval_numeric_binary_expression(
            binop.operator,
            left as NumberValue,
            right as NumberValue,
            env
        );
    }

    if (binop.operator === "==" || binop.operator === "!=") {
        const isEqual = left.value === right.value;
        return HS_BOOL(binop.operator === "==" ? isEqual : !isEqual);
    }

    logger.error(
        `(binary): ${left.type} ${binop.operator} ${right.type} =`,
        left.value,
        binop.operator,
        right.value,
        "= @null"
    );
    return HS_NULL();
}

export function eval_assignment(
    astNode: AssignmentExpression,
    env: Environment
): RuntimeValue {
    const value = evaluate(astNode.value, env);

    if (astNode.assignee.kind === "Identifier") {
        const varname = (astNode.assignee as Identifier).symbol;

        logger.debug(
            `(assign): [${
                env.isConstant(varname) ? "const" : "let"
            }] $${varname}: ${env.getTypage(varname)} =`,
            value
        );

        return env.assignVariable(varname, value);
    }

    throw new Error("Unreachable");
}

export function eval_member_expression(
    expr: MemberExpression,
    env: Environment
): RuntimeValue {
    const object = evaluate(expr.object, env);
    const property = expr.computed
        ? evaluate(expr.property, env)
        : expr.property;

    if (object.type === "@array" || object.type === "@tuple") {
        const arr = object as ArrayValue;

        let key: string;

        if ("value" in property) {
            key = String((property as any).value);
        } else if ("symbol" in property) {
            key = (property as any).symbol;
        } else {
            throw new Error(
                "Unsupported property type for array/tuple indexing."
            );
        }

        if (key === "length") {
            return HS_INT(arr.elements.length);
        }

        const method = arr.methods?.get(key);
        if (method) {
            return method;
        }

        const index = Number(key);
        if (!isNaN(index)) {
            if (index < 0 || index >= (object as ArrayValue).elements.length) {
                throw new Error("Index out of bounds.");
            }
            return (object as ArrayValue).elements[index];
        }

        const objVal = object as ObjectValue;
        const propValue = objVal.properties.get(key);
        return propValue ?? HS_NULL();
    }

    if (object.type !== "object") {
        throw new Error("Left-hand side of assignment is not an object.");
    }

    const objVal = object as ObjectValue;

    let propName: string;

    if (expr.computed) {
        if ("value" in property) {
            propName = String((property as any).value);
        } else if ("symbol" in property) {
            propName = (property as any).symbol;
        } else {
            throw new Error("Unsupported property type for member expression.");
        }
    } else {
        propName = (property as any).symbol;
    }

    const propValue = objVal.properties.get(propName);
    return propValue ?? HS_NULL();
}

export function eval_property(
    prop: PropertyExpression,
    env: Environment
): RuntimeValue {
    return prop.value
        ? evaluate(prop.value, env)
        : env.lookupVariable(prop.key);
}

function typeNodeToString(type: TypeNode): string {
    if (type.kind === "SimpleTypeNode") {
        return type.type;
    } else {
        const params = type.typeParameters.map(typeNodeToString).join(", ");
        return `${type.name}<${params}>`;
    }
}

export function eval_call_expression(
    expr: CallExpression,
    env: Environment
): RuntimeValue {
    const args = expr.args.map((arg) => evaluate(arg, env));
    const callee = evaluate(expr.callee, env);

    if (callee.type === "native-func") {
        const result = (callee as NativeFunctionValue).call(args, env);
        return result;
    } else if (callee.type === "function") {
        const func = callee as FunctionValue;
        const scope = new Environment(func.declarationEnv);

        for (let i = 0; i < func.parameters.length; i++) {
            const param = func.parameters[i];
            if (!param) continue;

            let initialValue: RuntimeValue;

            if (i < args.length && args[i] !== undefined) {
                initialValue = args[i] as RuntimeValue;
            } else if ((param as any).defaultValue) {
                initialValue = (param as any).defaultValue as RuntimeValue;
            } else {
                initialValue = HS_NULL();
            }

            scope.declareVariable(
                param.name,
                initialValue,
                false,
                typeNodeToString(param.type)
            );
        }

        scope.setDirPath(env.getDirPath());

        let result: RuntimeValue = HS_NULL();
        for (const stmt of func.body) {
            result = evaluate(stmt, scope);
        }

        return result;
    }

    throw new Error(`Unknown function: ${callee.type}`);
}

export function eval_comment(astNode: Comment): RuntimeValue {
    const value = astNode.value;

    return {
        type: "comment",
        value,
    } as RuntimeValue;
}
