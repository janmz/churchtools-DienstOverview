package main

// Version and BuildTime are the single source of the project version: the
// release workflow overrides them via -ldflags -X, and the ChurchTools
// extension (extension/vite.config.ts) reads them from this file.
var (
	Version   = "1.0.3.28" // Major, Minor, Patch, Build
	BuildTime = "2026-12-08 20:47:26"
)
