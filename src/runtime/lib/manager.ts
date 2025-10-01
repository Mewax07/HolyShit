import fs from "fs";
import path from "path";

import { LibImportStmt } from "../../frontend/ast";
import Environment from "../environment";
import { ObjectValue } from "../value";
import { loadDateLibrary } from "./date";
import { loadMathLibrary } from "./maths";

export const NATIVE_LIBRARIES: Record<
    string,
    (env: Environment) => ObjectValue
> = {
    "native:maths": loadMathLibrary,
    "native:date": loadDateLibrary,
};

export const NATIVE_STUBS: Record<string, Record<string, string>> = {
    date: {
        now: `export function now(): number { return Date.now(); }`,
    },
    maths: {
        random: `export function random(): number { return Math.random(); }`,
        sqrt: `export function sqrt(x: number): number { return Math.sqrt(x); }`,
    },
};

export function generateNativeLib(
    astNode: LibImportStmt,
    output: string
): string {
    const libName = astNode.libPath.replace("native:", "");
    const imports = astNode.imports;

    const outputDir = path.join(output, "hly_modules/native");

    const stubs = NATIVE_STUBS[libName];
    if (!stubs) {
        console.warn(`⚠️ Native lib "${libName}" not found`);
        return `// Native lib "${libName}" not found`;
    }

    const selected = imports.includes("*") ? Object.keys(stubs) : imports;

    const code = selected
        .map((fn) => stubs[fn])
        .filter(Boolean)
        .join("\n\n");

    const outFile = path.join(outputDir, `${libName}.ts`);
    fs.mkdirSync(outputDir, { recursive: true });
    fs.writeFileSync(outFile, code);

    if (imports.includes("*")) {
        const alias = astNode.asName || libName;
        return `import * as ${alias} from "./hly_modules/native/${libName}"`;
    } else {
        return `import { ${selected.join(", ")} } from "./hly_modules/native/${libName}"`;
    }
}
