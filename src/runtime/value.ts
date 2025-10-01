import { CallExpression, Parameters, Stmt, TypeNode } from "../frontend/ast";
import { logger } from "../utils/logger";
import { BigNumberValue } from "../utils/number";
import Environment from "./environment";
import { eval_call_expression } from "./eval/expressions";
import { evaluate } from "./interpreter";

export type ValueType =
    | "@null"
    | "@number"
    | "@int"
    | "@float"
    | "@long"
    | "@string"
    | "@char"
    | "@bool"
    | "@array"
    | "@tuple"
    | "object"
    | "native-func"
    | "function"
    | "return"
    | "comment";

export interface RuntimeValue {
    type: ValueType;
    value: any;
}

export interface NullValue extends RuntimeValue {
    type: "@null";
    value: null;
}

export function HS_NULL(): NullValue {
    return { type: "@null", value: null } as NullValue;
}

export interface NumberValue extends RuntimeValue {
    type: "@number";
    value: number;
}

export function HS_NUMBER(value: BigNumberValue): NumberValue {
    return { type: "@number", value: value } as NumberValue;
}

export interface LongValue extends RuntimeValue {
    type: "@long";
    value: number;
}

export function HS_LONG(value: BigNumberValue): LongValue {
    return { type: "@long", value: value } as LongValue;
}

export interface FloatValue extends RuntimeValue {
    type: "@float";
    value: number;
}

export function HS_FLOAT(value: BigNumberValue): FloatValue {
    return { type: "@float", value: value } as FloatValue;
}

export interface IntValue extends RuntimeValue {
    type: "@int";
    value: number;
}

export function HS_INT(value: BigNumberValue): IntValue {
    return { type: "@int", value: value } as IntValue;
}

export interface StringValue extends RuntimeValue {
    type: "@string";
    value: string;
}

export function HS_STRING(value: string): StringValue {
    return { type: "@string", value: value } as StringValue;
}

export interface CharValue extends RuntimeValue {
    type: "@char";
    value: string;
}

export function HS_CHAR(value: string): CharValue {
    return { type: "@char", value: value } as CharValue;
}

export interface BooleanValue extends RuntimeValue {
    type: "@bool";
    value: boolean;
}

export function HS_BOOL(value: boolean): BooleanValue {
    return { type: "@bool", value: value } as BooleanValue;
}

export interface ArrayValue extends RuntimeValue {
    type: "@array" | "@tuple";
    elements: RuntimeValue[];
    subtype?: string | string[];
    methods: Map<string, RuntimeValue>;
}

export function HS_ARRAY(
    elements: RuntimeValue[],
    subtype?: string | string[]
): ArrayValue {
    const arrayValue: ArrayValue = {
        type: "@array",
        elements,
        methods: new Map<string, RuntimeValue>(),
        subtype,
        value: elements.map((e) => e.value),
    };

    const getValue = (val: RuntimeValue) => val?.value;
    const syncValue = () => {
        arrayValue.value = arrayValue.elements.map((e) => e.value);
    };

    arrayValue.methods.set(
        "push",
        HS_NATIVE_FUNCTION((args) => {
            arrayValue.elements.push(...args);
            syncValue();
            return HS_INT(arrayValue.elements.length);
        })
    );

    arrayValue.methods.set(
        "pop",
        HS_NATIVE_FUNCTION(() => {
            const res = arrayValue.elements.pop() ?? HS_NULL();
            syncValue();
            return res;
        })
    );

    arrayValue.methods.set(
        "shift",
        HS_NATIVE_FUNCTION(() => {
            const res = arrayValue.elements.shift() ?? HS_NULL();
            syncValue();
            return res;
        })
    );

    arrayValue.methods.set(
        "unshift",
        HS_NATIVE_FUNCTION((args) => {
            arrayValue.elements.unshift(...args);
            syncValue();
            return HS_INT(arrayValue.elements.length);
        })
    );

    arrayValue.methods.set(
        "includes",
        HS_NATIVE_FUNCTION((args) => {
            const searchValue = getValue(args[0]);
            const found = arrayValue.elements.some(
                (e) => getValue(e) === searchValue
            );
            return HS_BOOL(found);
        })
    );

    arrayValue.methods.set(
        "indexOf",
        HS_NATIVE_FUNCTION((args) => {
            const searchValue = getValue(args[0]);
            const index = arrayValue.elements.findIndex(
                (e) => getValue(e) === searchValue
            );
            return HS_INT(index);
        })
    );

    arrayValue.methods.set(
        "reverse",
        HS_NATIVE_FUNCTION(() => {
            arrayValue.elements.reverse();
            syncValue();
            return arrayValue;
        })
    );

    arrayValue.methods.set(
        "join",
        HS_NATIVE_FUNCTION((args) => {
            const separator = getValue(args[0]) ?? ",";
            const joined = arrayValue.elements.map(getValue).join(separator);
            return HS_STRING(joined);
        })
    );

    arrayValue.methods.set(
        "find",
        HS_NATIVE_FUNCTION((args, env) => {
            const fn = args[0];
            assertCallable(fn);
            for (let i = 0; i < arrayValue.elements.length; i++) {
                const result = callFunctionLike(
                    fn,
                    [arrayValue.elements[i]],
                    env
                );
                if (getValue(result)) return arrayValue.elements[i];
            }
            return HS_NULL();
        })
    );

    arrayValue.methods.set(
        "forEach",
        HS_NATIVE_FUNCTION((args, env) => {
            const fn = args[0];
            assertCallable(fn);
            for (let i = 0; i < arrayValue.elements.length; i++) {
                callFunctionLike(fn, [arrayValue.elements[i]], env);
            }
            return HS_NULL();
        })
    );

    arrayValue.methods.set(
        "map",
        HS_NATIVE_FUNCTION((args, env) => {
            const fn = args[0];
            assertCallable(fn);
            const newElements = arrayValue.elements.map((el) =>
                callFunctionLike(fn, [el], env)
            );
            return HS_ARRAY(newElements, subtype);
        })
    );

    arrayValue.methods.set(
        "filter",
        HS_NATIVE_FUNCTION((args, env) => {
            const fn = args[0];
            assertCallable(fn);
            const filtered = arrayValue.elements.filter((el) =>
                getValue(callFunctionLike(fn, [el], env))
            );
            return HS_ARRAY(filtered, subtype);
        })
    );

    return arrayValue;
}

function assertCallable(fn: RuntimeValue): asserts fn is RuntimeValue {
    if (
        typeof fn !== "object" ||
        (fn.type !== "native-func" && fn.type !== "function")
    ) {
        throw new Error("Expected a callable function.");
    }
}

function typeNodeToString(type: TypeNode): string {
    if (type.kind === "SimpleTypeNode") {
        return type.type;
    } else {
        const params = type.typeParameters.map(typeNodeToString).join(", ");
        return `${type.name}<${params}>`;
    }
}

function callFunctionLike(
    fn: RuntimeValue,
    args: RuntimeValue[],
    env: Environment
): RuntimeValue {
    if (fn.type === "native-func") {
        return (fn as NativeFunctionValue).call(args, env);
    } else if (fn.type === "function") {
        const func = fn as FunctionValue;
        const scope = new Environment(func.declarationEnv);

        for (let i = 0; i < func.parameters.length; i++) {
            const varname = func.parameters[i];
            if (varname) {
                scope.declareVariable(
                    varname.name,
                    args[i] ?? HS_NULL(),
                    false,
                    typeNodeToString(varname.type)
                );
            }
        }

        scope.setDirPath(env.getDirPath());

        let result: RuntimeValue = HS_NULL();
        for (const stmt of func.body) {
            result = evaluate(stmt, scope);
        }

        return result;
    }

    throw new Error("Tried to call a non-function value.");
}

export interface ObjectValue extends RuntimeValue {
    type: "object";
    properties: Map<string, RuntimeValue>;
}

export type FunctionCall = (
    args: RuntimeValue[],
    env: Environment
) => RuntimeValue;

export interface NativeFunctionValue extends RuntimeValue {
    type: "native-func";
    call: FunctionCall;
}

export function HS_NATIVE_FUNCTION(call: FunctionCall): NativeFunctionValue {
    return { type: "native-func", call: call } as NativeFunctionValue;
}

export interface FunctionValue extends RuntimeValue {
    type: "function";
    name: string;
    parameters: Parameters[];
    declarationEnv: Environment;
    body: Stmt[];
    isExported: boolean;
}

export interface ReturnValue extends RuntimeValue {
    type: "return";
    value: RuntimeValue;
}

export function HS_RETURN(value: RuntimeValue): RuntimeValue {
    switch (value.type) {
        case "@int":
            return HS_INT(value.value);
        case "@float":
            return HS_FLOAT(value.value);
        case "@long":
            return HS_LONG(value.value);
        case "@number":
            return HS_NUMBER(value.value);
        case "@string":
            return HS_STRING(value.value);
        case "@char":
            return HS_CHAR(value.value);
        case "@bool":
            return HS_BOOL(value.value);
        case "@null":
            return HS_NULL();
        default:
            return value;
    }
}
