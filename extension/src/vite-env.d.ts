/// <reference types="vite/client" />

interface ImportMetaEnv {
    /** Extension key in ChurchTools (/ccm/<key>/). */
    readonly VITE_KEY?: string;
    /**
     * Development only: instance URL (target of the dev proxy, links). The
     * login (CT_LOGIN_TOKEN / CT_USERNAME / CT_PASSWORD) is deliberately no
     * VITE_* variable: those would be inlined into the bundle.
     */
    readonly VITE_BASE_URL?: string;
    /** "1" = sample data instead of ChurchTools (development only). */
    readonly VITE_MOCK?: string;
}

interface ImportMeta {
    readonly env: ImportMetaEnv;
}

/** Project version from ../version.go (injected by vite.config.ts). */
declare const __APP_VERSION__: string;
