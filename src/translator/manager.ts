import { Program } from "../frontend/ast";
import { logger } from "../utils/logger";
import Cfg, { YML_Package_Config } from "../utils/package";
import { customProjectStructureGenerationTS } from "./typescript/main";

export default class TranslateManager {
    static translate(astNode: Program, config: YML_Package_Config, inputDir: string) {
        const languages: any[] = this.getLanguages(config);
        languages.forEach(lang => {
            switch (lang) {
                case "typescript":
                    customProjectStructureGenerationTS(astNode, inputDir);
                    break;

                case "javascript":
                    // Do javascript translation
                    break;

                case "python":
                    // Do python translation
                    break;

                default:
                    logger.error(`Sorry this programming language is not supported, if you want this install plugin or contact creator of HolyShit. (Langage ${lang})`);
                    break;
            }
        })
    }

    private static getLanguages(config: YML_Package_Config) {
        const cfg = Cfg.getInstance().getProfile();
        return config.opts![cfg].translate ?? [];
    }
}