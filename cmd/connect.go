package cmd

import (
	"fmt"
	"os"

	"github.com/janmz/churchtools-DienstOverview/internal/config"
	"github.com/janmz/churchtools-utilities/ctapi"
)

// loadConfig reads the config file (with CT_* overrides) and explains how
// to create one when it is missing.
func loadConfig() (config.Config, error) {
	if !config.Exists(configPath) {
		return config.Config{}, fmt.Errorf("konfiguration %s fehlt – zuerst 'dienstoverview setup init' ausführen", configPath)
	}
	return config.Load(configPath)
}

// connect logs in to ChurchTools. DienstOverview only reads data, so unlike
// the other tools it never joins groups to obtain permissions: it shows
// exactly what the configured user may see.
func connect(cfg config.Config) (*ctapi.Client, error) {
	client := ctapi.NewClient(cfg.BaseURL, cfg.LoginTokenPassword, cfg.Username, cfg.Password)
	client.SetMainInstanceURL(cfg.MainURL)
	if err := client.Login(); err != nil {
		return nil, err
	}
	if note := client.LoginRedirectNote(); note != "" {
		fmt.Fprintln(os.Stderr, note)
	}
	return client, nil
}

// loadAndConnect combines loadConfig and connect.
func loadAndConnect() (config.Config, *ctapi.Client, error) {
	cfg, err := loadConfig()
	if err != nil {
		return cfg, nil, err
	}
	client, err := connect(cfg)
	return cfg, client, err
}
