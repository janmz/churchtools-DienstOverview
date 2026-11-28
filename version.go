package main

// Version and BuildTime are the single source of the project version: the
// release workflow overrides them via -ldflags -X, and the ChurchTools
// extension (extension/vite.config.ts) reads them from this file.
var (
	Version   = "0.2.0.5" // Major, Minor, Patch, Build
	BuildTime = "2026-11-28 15:43:27"
)
