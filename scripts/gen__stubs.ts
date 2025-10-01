// scripts/generateStub.ts
import fs from "fs";
import path from "path";

const inputFile = process.argv[2]; // exemple: src/runtime/lib/maths/index.ts
if (!inputFile) {
    console.error("❌ Usage: ts-node scripts/generateStub.ts <inputFile>");
    process.exit(1);
}

const outputFile = path.resolve(
    "dist",
    "native_" + path.basename(path.dirname(inputFile)) + "_stub.ts"
);

const content = fs.readFileSync(inputFile, "utf8");

const funcRegex =
    /props\.set\(\s*["'](\w+)["']\s*,\s*HS_NATIVE_FUNCTION\(\(\[([^\]]*)\]: RuntimeValue\[\]\) => \{\s*return\s+(?:HS_FLOAT\()?(.+?)(?:\))?;\s*\}\)\)/gs;

const constRegex =
    /props\.set\(\s*["'](\w+)["']\s*,\s*(?:HS_FLOAT\()?(.+?)(?:\))?\s*\)/gs;

const stubObj: Record<string, string> = {};

let match;
while ((match = funcRegex.exec(content)) !== null) {
    const name = match[1];
    const rawArgs = match[2].split(",").map((s) => s.trim().split(":")[0]);
    const args = rawArgs.filter(Boolean).join(", "); // ex: x, y
    const body = match[3].replace(/\.value/g, ""); // supprime `.value`

    stubObj[name] = `(${args ? args + ": number" : ""}) => ${body}`;
}

while ((match = constRegex.exec(content)) !== null) {
    const name = match[1];
    const value = match[2];
    stubObj[name] = value;
}

const libName = path.basename(path.dirname(inputFile));

const lines: string[] = [
    `export const native${libName[0].toUpperCase() + libName.slice(1)}Stub = {`,
];

for (const [key, val] of Object.entries(stubObj)) {
    lines.push(`  ${key}: ${val},`);
}

lines.push("};\n");

fs.mkdirSync(path.dirname(outputFile), { recursive: true });
fs.writeFileSync(outputFile, lines.join("\n"));

console.log(`✅ Stub generated at ${outputFile}`);
