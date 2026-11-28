/// <reference types="vite/client" />

interface ImportMetaEnv {
    /** Extension key in ChurchTools (/ccm/<key>/). */
    readonly VITE_KEY?: string;
    /** Development only: instance URL and login. */
    readonly VITE_BASE_URL?: string;
    readonly VITE_USERNAME?: string;
    readonly VITE_PASSWORD?: string;
    /** "1" = sample data instead of ChurchTools (development only). */
    readonly VITE_MOCK?: string;
}

interface ImportMeta {
    readonly env: ImportMetaEnv;
}

/** Project version from ../version.go (injected by vite.config.ts). */
declare const __APP_VERSION__: string;
