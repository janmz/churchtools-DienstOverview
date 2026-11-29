import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig, loadEnv } from 'vite';
import { churchToolsDevProxy, readDevProxyEnv } from './dev-proxy.ts';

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
export default defineConfig(({ command, mode }) => {
    // All variables (also CT_*), but only VITE_* ever reach client code.
    const env = loadEnv(mode, process.cwd(), '');
    const key = env.VITE_KEY || 'dienstoverview';
    if (!/^[a-z0-9-]+$/.test(key)) {
        throw new Error(`VITE_KEY "${key}" ungültig (nur a-z, 0-9, -)`);
    }
    // Dev server only: forward /api to ChurchTools (see dev-proxy.ts).
    const proxyEnv = command === 'serve' ? readDevProxyEnv(env) : null;
    return {
        // ChurchTools serves extensions below /ccm/<key>/.
        base: `/ccm/${key}/`,
        plugins: proxyEnv ? [churchToolsDevProxy(proxyEnv)] : [],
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
