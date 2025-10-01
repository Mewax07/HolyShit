import type { YML_Package_Config } from "../package";

export function generateReadmeFile(pkg: YML_Package_Config) {
    const finalCode = `# ${pkg.name}\n\n${pkg.description}\n\n## Version\n\n${pkg.version}\n\n## Author\n\n${pkg.author}\n\n## License\n\n${pkg.license}`;
    return finalCode;
}