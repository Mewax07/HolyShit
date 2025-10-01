import { $ } from "bun";
import { cli_info } from "../src/cli";

type Target = {
    name: string;
    target: string;
    ext: string;
    [key: string]: any;
};

const version = cli_info.version || "1.0.0";

const targets: Target[] = [
    {
        name: "hellno",
        target: "bun-windows-x64",
        ext: ".exe",
        windows: {
            title: "Hellno - HolyShit",
            publisher: "MewaxCorp.",
            version: version,
            description: "HolyShit is a new programming language.",
        },
    },
    {
        name: "hellno-macos-x64",
        target: "bun-darwin-x64",
        ext: "",
    },
    {
        name: "hellno-macos-arm64",
        target: "bun-darwin-arm64",
        ext: "",
    },
    {
        name: "hellno-linux-x64",
        target: "bun-linux-x64",
        ext: "",
    },
];

async function buildRelease(mode: "release" | "debug" = "release") {
    console.log(`🚀 Building Hellno v${version} in ${mode} mode...\n`);

    for (const t of targets) {
        const outfile = `build/${mode}/${t.name}-v${version}${t.ext}`;
        console.log(`⚙️  Building ${outfile} (${t.target})...`);

        const args = [
            "build",
            "--compile",
            "--target=" + t.target,
            "./src/cli.ts",
            "--outfile",
            outfile,
        ];

        if (mode === "release") {
            args.push("--minify");
            args.push(`--define:__VERSION__='"${version}"'`);
        } else {
            args.push("--sourcemap");
        }

        await $`bun ${args}`;
        console.log(`✅ Done: ${outfile}\n`);
    }

    console.log("🎉 All builds completed!");
}

const mode = process.argv.includes("debug") ? "debug" : "release";
await buildRelease(mode as "release" | "debug");
