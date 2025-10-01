import fs from "fs";
import path from "path";
import util from "util";
import {
    FunctionDeclaration,
    LibImportStmt,
    Program,
    ReturnStmt,
    VariableDeclaration,
} from "../../frontend/ast";
import Parser from "../../frontend/parser";
import { logger } from "../../utils/logger";
import Environment from "../environment";
import { evaluate } from "../interpreter";
import {
    ArrayValue,
    FunctionValue,
    HS_NULL,
    HS_RETURN,
    ObjectValue,
    RuntimeValue,
} from "../value";
import { NATIVE_LIBRARIES } from "../lib/manager";

export function eval_program(prgoram: Program, env: Environment): RuntimeValue {
    let lastEvaluated: RuntimeValue = HS_NULL();

    logger.debug("(program): initialized");

    for (const statement of prgoram.body) {
        lastEvaluated = evaluate(statement, env);
    }

    logger.debug("(program): finished");

    return lastEvaluated;
}

export function eval_var_declaration(
    declaration: VariableDeclaration,
    env: Environment
): RuntimeValue {
    const value = declaration.value
        ? evaluate(declaration.value, env)
        : HS_NULL();

    const declaredType = declaration.type || "@any";

    if (declaredType.startsWith("@array<")) {
        const expectedType = declaredType.substring(7, -1);
        if (value.type !== "@array") {
            throw new Error(
                `Expected an array for variable '${declaration.identifier}', got ${value.type}`
            );
        }
        for (let el of (value as ArrayValue).elements) {
            if (el.type !== expectedType && expectedType !== "@any") {
                throw new Error(
                    `Invalid array element type. Expected ${expectedType}, got ${el.type}`
                );
            }
        }
    } else if (declaredType.startsWith("@tuple<")) {
        const tupleTypes = declaredType
            .slice(7, -1)
            .split(",")
            .map((s) => s.trim());
        if (value.type !== "@tuple") {
            throw new Error(
                `Expected a tuple for variable '${declaration.identifier}', got ${value.type}`
            );
        }
        if ((value as ArrayValue).elements.length !== tupleTypes.length) {
            throw new Error(
                `Tuple length mismatch for '${declaration.identifier}'. Expected ${tupleTypes.length} elements.`
            );
        }
        for (let i = 0; i < tupleTypes.length; i++) {
            if (
                (value as ArrayValue).elements[i].type !== tupleTypes[i] &&
                tupleTypes[i] !== "@any"
            ) {
                throw new Error(
                    `Invalid tuple element at index ${i}. Expected ${tupleTypes[i]}, got ${(value as ArrayValue).elements[i].type}`
                );
            }
        }
        (value as ArrayValue).subtype = tupleTypes;
    }

    env.declareVariable(
        declaration.identifier,
        value,
        declaration.constant,
        declaredType
    );

    logger.debug(
        `(init): [${declaration.constant ? "const" : "let"}] ${
            declaration.identifier
        }: ${declaration.type} =`,
        value
    );

    return value;
}

export function eval_function_declaration(
    declaration: FunctionDeclaration,
    env: Environment
): RuntimeValue {
    const value = {
        type: "function",
        name: declaration.name,
        parameters: declaration.parameters,
        body: declaration.body,
        declarationEnv: env,
        isExported: declaration.exported,
    } as FunctionValue;

    return env.declareVariable(declaration.name, value, true, "@any");
}

export function eval_return_statement(
    stmt: ReturnStmt,
    env: Environment
): RuntimeValue {
    const value = stmt.value ? evaluate(stmt.value, env) : HS_NULL();

    return HS_RETURN(value);
}

export function importLib(
    astNode: LibImportStmt,
    env: Environment
): RuntimeValue {
    const nativeLoader = NATIVE_LIBRARIES[astNode.libPath];
    if (nativeLoader) {
        const nativeLib = nativeLoader(env);

        if (astNode.imports.includes("*") && astNode.asName) {
            env.declareVariable(astNode.asName, nativeLib, true, "@any");
        } else {
            for (const name of astNode.imports) {
                const fn = nativeLib.properties.get(name);
                if (!fn) {
                    throw new Error(
                        `Function '${name}' not found in '${astNode.libPath}'`
                    );
                }
                env.declareVariable(name, fn, true, "@any");
            }
        }

        return HS_NULL();
    }

    const file = fs.readFileSync(
        path.resolve(env.getDirPath(), astNode.libPath + ".hlysht"),
        "utf8"
    );

    const parser = new Parser();
    const program = parser.produceAST(file);

    logger.debug(
        `(import): imported ${astNode.libPath}`,
        util.inspect(program, { depth: null, colors: true })
    );

    const moduleEnv = new Environment(env);
    evaluate(program, moduleEnv);

    const exports: Record<string, RuntimeValue> = {};

    for (const [name, value] of moduleEnv["variables"].entries()) {
        if (value.type === "function" && (value as FunctionValue).isExported) {
            if (astNode.imports.includes("*")) {
                exports[name] = value;
            } else if (astNode.imports.includes(name)) {
                env.declareVariable(name, value, true, "@null");
            }
        }
    }

    if (astNode.imports.includes("*") && astNode.asName) {
        const props = new Map<string, RuntimeValue>();

        for (const [name, val] of Object.entries(exports)) {
            props.set(name, val);
        }

        const objectValue: ObjectValue = {
            type: "object",
            value: null,
            properties: props,
        };

        env.declareVariable(astNode.asName, objectValue, true, "@any");
    }

    return HS_NULL();
}
