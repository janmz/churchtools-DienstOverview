package main

// Version and BuildTime are the single source of the project version: the
// release workflow overrides them via -ldflags -X, and the ChurchTools
// extension (extension/vite.config.ts) reads them from this file.
var (
	Version   = "0.3.1.11" // Major, Minor, Patch, Build
	BuildTime = "2026-11-29 17:41:53"
)
