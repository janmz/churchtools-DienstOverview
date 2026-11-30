package main

// Version and BuildTime are the single source of the project version: the
// release workflow overrides them via -ldflags -X, and the ChurchTools
// extension (extension/vite.config.ts) reads them from this file.
var (
	Version   = "1.0.0.21" // Major, Minor, Patch, Build
	BuildTime = "2026-11-30 13:43:48"
)
