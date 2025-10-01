import type { YML_Package_Config } from "../package";

export function generateDocumentationFile(options: {
    fileContent: string;
    fileName: string;
    language: string;
}) {
    const metadata = extractMetadataFromContent(options.fileContent);
    const functions = extractAllFunctionDocs(options.fileContent);

    const frontmatter = [
        "---",
        `title: ${metadata.name || options.fileName}`,
        `description: ${metadata.description || "No description"}`,
        `version: ${metadata.version || "0.0.1"}`,
        `language: ${options.language}`,
        `sourceFile: ${options.fileName}`,
        "---",
    ].join("\n");

    let functionsDoc = functions
        .map((fn) => {
            const params = fn.params
                .map((p: { name: string; type: string; description: string }) => `- \`${p.name}\` {${p.type}}: ${p.description}`)
                .join("\n");
            const returns = fn.returns
                ? `\n**Returns:** {${fn.returns.type}} - ${fn.returns.description}`
                : "";

            return `### ${fn.name}\n\n${fn.description}\n\n**Parameters:**\n${params}${returns}\n`;
        })
        .join("\n");

    return `${frontmatter}\n\n${functionsDoc}`;
}

function extractMetadataFromContent(content: string) {
    const metadata: Record<string, string> = {};
    const metadataRegex = /@(\w+)\s+([^\n]+)/g;
    const metadataBlock = content.match(/\/\*\*([\s\S]*?)\*\//);

    if (metadataBlock && metadataBlock[1]) {
        let match;
        while ((match = metadataRegex.exec(metadataBlock[1]))) {
            const [, key, value] = match;
            if (key && value) {
                metadata[key] = value.trim();
            }
        }
    }

    return {
        name: metadata["name"],
        description: metadata["description"],
        version: metadata["version"],
    };
}

export function generateDocumentationProject(options: {
    packageConfig: YML_Package_Config;
    language: string;
}) {
    const frontmatter = [
        "---",
        `title: ${options.packageConfig.name}`,
        `description: ${options.packageConfig.description || "No description"}`,
        `version: ${options.packageConfig.version}`,
        `language: ${options.language}`,
        "---",
    ].join("\n");

    return `${frontmatter}\n`;
}

function extractAllFunctionDocs(content: string) {
    const functionDocs = [];
    const docBlockRegex = /\/\*\*([\s\S]*?)\*\//g;
    const metadataRegex =
        /@(\w+)(?:\s+\{([^}]+)\})?(?:\s+(\w+))?(?:\s*-\s*([^\n]+))?/g;

    let match;
    while ((match = docBlockRegex.exec(content)) !== null) {
        const block = match[1];
        const doc: any = { params: [] };

        let metaMatch;
        while ((metaMatch = metadataRegex.exec(block)) !== null) {
            const [, tag, type, name, desc] = metaMatch;

            switch (tag) {
                case "name":
                    doc.name = desc || name || "";
                    break;
                case "description":
                    doc.description = desc || name || "";
                    break;
                case "param":
                    doc.params.push({ name, type, description: desc });
                    break;
                case "returns":
                    doc.returns = { type, description: desc };
                    break;
            }
        }

        if (doc.name) {
            functionDocs.push(doc);
        }
    }

    return functionDocs;
}
