import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig, loadEnv } from 'vite';

/**
 * Reads Version and BuildTime from ../version.go, the single source of the
 * project version (the Go CLI and the extension always ship the same one).
 */
export function readProjectVersion(goFile = fileURLToPath(new URL('../version.go', import.meta.url))): string {
    const text = readFileSync(goFile, 'utf8');
    const version = /Version\s*=\s*"([^"]+)"/.exec(text)?.[1];
    if (!version) {
        throw new Error(`Version nicht in ${goFile} gefunden`);
    }
    return version;
}

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
    const env = loadEnv(mode, process.cwd());
    const key = env.VITE_KEY || 'dienstoverview';
    if (!/^[a-z0-9-]+$/.test(key)) {
        throw new Error(`VITE_KEY "${key}" ungültig (nur a-z, 0-9, -)`);
    }
    return {
        // ChurchTools serves extensions below /ccm/<key>/.
        base: `/ccm/${key}/`,
        define: {
            __APP_VERSION__: JSON.stringify(readProjectVersion()),
        },
        build: {
            sourcemap: false,
            target: 'es2022',
        },
        server: {
            // The shared library is linked from ../../utilities/ts.
            fs: { allow: ['..', '../../utilities/ts'] },
        },
    };
});
