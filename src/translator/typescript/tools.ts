import { PrimitiveType, TypeNode } from "../../frontend/ast";

export function parseType(type: TypeNode | PrimitiveType): string {
    if (typeof type === "string") {
        switch (type) {
            case "@int":
            case "@float":
            case "@number":
            case "@long":
                return "number";
            case "@char":
            case "@string":
                return "string";
            case "@bool":
                return "boolean";
            case "@any":
                return "any";
            case "@void":
                return "void";
            case "@null":
                return "null";
            default:
                return "any";
        }
    }

    switch (type.kind) {
        case "SimpleTypeNode":
            return parseType(type.type);

        case "GenericTypeNode":
            return `${parseGenericType(type.name)}<${type.typeParameters.map(parseType).join(", ")}>`;

        default:
            return "any";
    }
}

export function parseGenericType(name: string) {
    switch (name) {
        case "@array":
            return "Array";
        default:
            return "any";
    }
}

const remplacements: Record<string, string> = {
    "print(": "console.log(",
};

export function applyReplacements(line: string): string {
    for (const [key, value] of Object.entries(remplacements)) {
        line = line.replaceAll(key, value);
    }
    return line;
}
