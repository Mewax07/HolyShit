import { YML_Language_Config } from "../utils/package";
import path from "path";
import prettier from "prettier";
import { logger } from "../utils/logger";

export class TranslateEnv {
    private resolvedPaths: Record<string, string> = {};

    public setDirPath({ key, path }: { key: string, path: string}): void {
        this.resolvedPaths[key] = path;
    }

    public getDirPath(key: string): string {
        const dir = this.resolvedPaths[key];
        if (!dir) {
            throw new Error(`No directory path registered for key: "${key}"`);
        }
        return dir;
    }

    public hasDirPath(key: string): boolean {
        return key in this.resolvedPaths;
    }

    public getAllDirPaths(): Record<string, string> {
        return { ...this.resolvedPaths };
    }
}

export const globalEnv = new TranslateEnv();

export function parseFileName(filePath: string, lang: YML_Language_Config): string {
    globalEnv.setDirPath({ key: "input", path: path.dirname(filePath) });
    const file = filePath.replaceAll("\\", "/").split("/")[
        filePath.replaceAll("\\", "/").split("/").length - 1
    ];
    const fileWithoutExtension = file.split(".")[0];

    switch (lang) {
        case "typescript":
            return `${fileWithoutExtension}.ts`
        case "javascript":
            return `${fileWithoutExtension}.js`
        case "python":
            return `${fileWithoutExtension}.py`
    }
}

export async function formatCode(code: string, parser: "typescript" | "babel" | "java"): Promise<string> {
    try {
        return await prettier.format(code, {
            parser,
            semi: true,
            singleQuote: false,
            tabWidth: 4,
            trailingComma: "all",
            printWidth: 400,
            plugins: [],
        });
    } catch (error) {
        logger.error(`❌ Formating error with Prettier: ${error}`);
        return code;
    }
}