export interface YML_Profile_Config {
    translate?: YML_Language_Config[];
    platforms?: YML_Platforms_Config | YML_Platforms_Config[];
    javascript?: YML_Javascript_Opts;
    typescript?: YML_Typescript_Opts;
    project_setting?: YML_Project_Setting_Config;
}

export type YML_Language_Config = "typescript" | "javascript" | "python";

export type YML_Platforms_Config = "windows" | "linux" | "mac";

export interface YML_Project_Setting_Config {
    auto_main?: boolean;
    use_true_maths?: boolean;
}

export interface YML_Javascript_Opts {
    project_type: "node" | "bun";
    generate_auto_docs?: boolean;
}

export interface YML_Typescript_Opts {
    project_type: "deno" | "bun";
    generate_auto_docs?: boolean;
}

export interface YML_Package_Config {
    package: string;
    name: string;
    description?: string;
    version: string;
    author?: string;
    main: string;
    opts?: {
        default: YML_Profile_Config;
        [key: string]: YML_Profile_Config;
    };
    commands?: {
        [key: string]: {
            description?: string;
            usage?: string;
            [key: string]: unknown;
        };
    };
    [key: string]: unknown;
}

export default class Cfg {
    private config: YML_Package_Config;
    private currentProfile: string = "default";

    private static instance: Cfg | null = null;

    constructor(config: YML_Package_Config, initialProfile?: string) {
        this.config = config;
        this.currentProfile = initialProfile || "default";
    }

    public static init(
        config: YML_Package_Config,
        initialProfile?: string
    ): Cfg {
        if (!Cfg.instance) {
            Cfg.instance = new Cfg(config, initialProfile);
        }
        return Cfg.instance;
    }

    public static getInstance(): Cfg {
        if (!Cfg.instance) {
            throw new Error("Cfg not initialized. Call Cfg.init(...) first.");
        }
        return Cfg.instance;
    }

    setConfig(newConfig: YML_Package_Config): void {
        this.config = newConfig;
    }

    getConfig(): YML_Package_Config {
        return this.config;
    }

    setProfile(profile: string): void {
        this.currentProfile = profile;
    }

    getProfile(): string {
        return this.currentProfile;
    }

    get(path: string, defaultValue?: any): any {
        const parts = path.split(".");
        let current: any = this.config;

        for (const part of parts) {
            if (current && typeof current === "object" && part in current) {
                current = current[part];
            } else {
                return defaultValue;
            }
        }
        return current;
    }

    getWithProfile(
        key: string,
        psKey: string = "project_setting",
        defaultValue?: any
    ): any {
        if (!this.currentProfile) return defaultValue;
        return this.get(
            `opts.${this.currentProfile}.${psKey}.${key}`,
            defaultValue
        );
    }
}
