import fs from "fs";
import path from "path";
import prettier, { Options } from "prettier";

const prettierConfig = (JSON.parse(fs.readFileSync(path.join(__dirname, "../.prettierrc"), "utf-8")) as Options) || {};
console.log(prettierConfig);

async function parseCode(arrayFolder: string[]) {
	arrayFolder.forEach(async (folder) => {
		const items = fs.readdirSync(folder);
		for (const item of items) {
			const fullPath = path.join(folder, item);
			const stats = fs.statSync(fullPath);

			if (stats.isFile() && fullPath.endsWith(".ts")) {
				const content = fs.readFileSync(fullPath, "utf-8");
				const formatted = await prettier.format(content, {
					...prettierConfig,
					parser: "typescript"
				});
				fs.writeFileSync(fullPath, formatted);
			}
		}
	});
}

await parseCode([
	path.join(__dirname, "../src/"),
]);
