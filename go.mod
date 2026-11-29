module github.com/janmz/churchtools-DienstOverview

go 1.25.0

require (
	github.com/janmz/churchtools-utilities v0.0.0
	github.com/spf13/cobra v1.9.1
)

require (
	github.com/inconshreveable/mousetrap v1.1.0 // indirect
	github.com/janmz/sconfig/v3 v3.1.1 // indirect
	github.com/nicksnyder/go-i18n/v2 v2.6.0 // indirect
	github.com/spf13/pflag v1.0.6 // indirect
	golang.org/x/sys v0.44.0 // indirect
	golang.org/x/term v0.28.0 // indirect
	golang.org/x/text v0.41.0 // indirect
)

// The extension (incl. node_modules with third-party Go files) is no Go code.
ignore ./extension

// The shared library lives next to this repository (../utilities).
// CI checks it out at the same relative location.
replace github.com/janmz/churchtools-utilities => ../utilities
