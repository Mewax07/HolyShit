import { logger } from "../utils/logger";
import { HS_BOOL, HS_NATIVE_FUNCTION, HS_NULL, RuntimeValue } from "./value";

export function createGlobalEnv(
    resolvedPath: string
) {
    const env = new Environment();

    env.declareVariable("@null", HS_NULL(), true, "@null");
    env.declareVariable("true", HS_BOOL(true), true, "@bool");
    env.declareVariable("false", HS_BOOL(false), true, "@bool");

    env.declareVariable(
        "print",
        HS_NATIVE_FUNCTION((_args, _env) => {
            console.log(...(_args as RuntimeValue[]).map((v) => v.value));
            logger.debug("(print):", _args);
            return HS_NULL();
        }),
        true,
        "@null"
    );

    env.setDirPath(resolvedPath);

    return env;
}

export default class Environment {
    private parent?: Environment;
    private variables: Map<string, RuntimeValue>;
    private constants: Set<string>;
    private typages: Map<string, any>;
    private resolvedPath: string = "./";

    constructor(parent?: Environment) {
        this.parent = parent;
        this.variables = new Map();
        this.constants = new Set();
        this.typages = new Map();
    }

    public declareVariable(
        varName: string,
        value: RuntimeValue,
        constant: boolean,
        declaredType: string
    ): RuntimeValue {
        if (this.variables.has(varName)) {
            throw new Error(
                `Cannot declare variable ${varName}. Already declared.`
            );
        }

        this.variables.set(varName, value);
        if (constant) {
            this.constants.add(varName);
        }
        this.typages.set(varName, declaredType);

        return value;
    }

    public assignVariable(varName: string, value: RuntimeValue): RuntimeValue {
        const env = this.resolve(varName);

        if (env.constants.has(varName)) {
            throw new Error(
                `Cannot assign to variable ${varName}. It is constant.`
            );
        }

        if (!env.variables.has(varName)) {
            throw new Error(
                `Cannot assign to variable ${varName}. Not declared.`
            );
        }

        if (
            env.typages.get(varName) !== "@any" &&
            value.type !== env.typages.get(varName)
        ) {
            throw new Error(
                `Cannot assign to variable ${varName}. Expected type ${env.typages.get(
                    varName
                )}, got ${value.type}.`
            );
        }

        env.variables.set(varName, value);

        return value;
    }

    public lookupVariable(varName: string): RuntimeValue {
        const env = this.resolve(varName);
        return env.variables.get(varName) as RuntimeValue;
    }

    public resolve(varName: string): Environment {
        if (this.variables.has(varName)) {
            return this;
        }

        if (this.parent == undefined) {
            throw new Error(`Cannot resolve ${varName}. Not declared.`);
        }

        return this.parent.resolve(varName);
    }

    public isConstant(varName: string): boolean {
        return this.constants.has(varName);
    }

    public getTypage(varName: string): any {
        return this.typages.get(varName);
    }

    public debug_data() {
        logger.debug("(env):", this.variables);
        logger.debug("(const):", this.constants);
        logger.debug("(typage):", this.typages);
    }

    public setDirPath(path: string) {
        this.resolvedPath = path;
    }

    public getDirPath(): string {
        return this.resolvedPath;
    }
}
