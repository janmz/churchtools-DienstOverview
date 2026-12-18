#!/usr/bin/env node
// Packs dist/ into releases/dienstoverview-<version>.zip for upload under
// ChurchTools → Administration → Erweiterungen → Erweiterung hochladen.
// The version comes from ../version.go (same as the Go CLI).
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const versionFile = path.join(root, '..', 'version.go');
const version = /Version\s*=\s*"([^"]+)"/.exec(readFileSync(versionFile, 'utf8'))?.[1];
if (!version || !/^[0-9.]+$/.test(version)) {
    console.error(`Version in ${versionFile} nicht gefunden oder ungültig.`);
    process.exit(1);
}

const dist = path.join(root, 'dist');
if (!existsSync(path.join(dist, 'index.html'))) {
    console.error('dist/index.html fehlt – zuerst "npm run build" ausführen.');
    process.exit(1);
}

// The bundle is uploaded to ChurchTools and may be shared: it must not contain
// the address of a real instance (e.g. VITE_BASE_URL from .env). Only the
// neutral placeholder example.church.tools is allowed.
const instancePattern = /[a-z0-9-]+\.church\.tools/gi;
const leaks = new Set();
const scan = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
        const file = path.join(dir, entry.name);
        if (entry.isDirectory()) {
            scan(file);
        } else if (/\.(js|css|html|json|txt|svg)$/i.test(entry.name)) {
            for (const host of readFileSync(file, 'utf8').match(instancePattern) ?? []) {
                if (host.toLowerCase() !== 'example.church.tools') leaks.add(`${path.relative(root, file)}: ${host}`);
            }
        }
    }
};
scan(dist);
if (leaks.size > 0) {
    console.error(`dist/ enthält Adressen echter ChurchTools-Instanzen – nicht paketieren:\n${[...leaks].join('\n')}`);
    process.exit(1);
}

const releases = path.join(root, 'releases');
mkdirSync(releases, { recursive: true });
const archive = path.join(releases, `dienstoverview-${version}.zip`);
rmSync(archive, { force: true });

// ChurchTools expects dist/ as the only root folder of the archive
// (dist/index.html, dist/assets/…), as the official boilerplate does on Unix.
// Arguments are passed as an array (no shell), so paths with spaces work.
// Windows: bsdtar from System32 writes ZIP entries with "/" separators;
// PowerShell 5.1 Compress-Archive would write "assets\x.js", which breaks
// on the Linux servers ChurchTools runs on.
const isWindows = os.platform() === 'win32';
const tar = path.join(process.env.SystemRoot ?? 'C:/Windows', 'System32', 'tar.exe');
if (isWindows) {
    execFileSync(tar, ['-a', '-c', '-f', archive, '--exclude', '*.map', '-C', root, 'dist'], { stdio: 'inherit' });
} else {
    execFileSync('zip', ['-r', '-q', archive, 'dist/', '-x', '*.map', '*.DS_Store'], { cwd: root, stdio: 'inherit' });
}

// Verify the layout of the finished archive.
const listing = isWindows
    ? execFileSync(tar, ['-t', '-f', archive], { encoding: 'utf8' })
    : execFileSync('unzip', ['-Z1', archive], { encoding: 'utf8' });
const names = listing.split(/\r?\n/).filter(Boolean);
if (!names.includes('dist/index.html') || names.some((name) => !name.startsWith('dist/') || name.includes('\\'))) {
    rmSync(archive, { force: true });
    console.error(`Archiv hat nicht das ChurchTools-Format (dist/ als einziger Wurzelordner):\n${names.join('\n')}`);
    process.exit(1);
}

// Only the current package stays, so releases/ always holds exactly the
// version of version.go (local only; GitHub releases get theirs from the
// release workflow).
for (const name of readdirSync(releases)) {
    if (/^dienstoverview-[0-9.]+\.zip$/.test(name) && path.join(releases, name) !== archive) {
        rmSync(path.join(releases, name), { force: true });
        console.log(`Altes Paket entfernt: releases/${name}`);
    }
}

const size = (statSync(archive).size / 1024).toFixed(1);
console.log(`Paket erstellt: ${path.relative(root, archive)} (${size} KiB)`);
console.log('Hochladen unter: ChurchTools → Administration → Erweiterungen → Erweiterung hochladen');
