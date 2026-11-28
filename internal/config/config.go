// Package config holds the DienstOverview CLI settings. Storage, secret
// encryption and URL checks come from the shared ctconfig package.
package config

import (
	"errors"
	"fmt"
	"strings"
	"time"
	_ "time/tzdata" // time zones also on Windows without a zoneinfo database

	"github.com/janmz/churchtools-utilities/ctconfig"
)

// DefaultConfigName is the config file used when --config is not given.
const DefaultConfigName = ctconfig.DefaultConfigName

// Central defaults. Change them only here; they are applied at runtime and
// never written to the config file.
const (
	// DefaultMonths is the export range when neither --to nor --months is given.
	DefaultMonths = 3
	// MaxMonths is the largest accepted --months value.
	MaxMonths = 12
	// DefaultTimezone is used for dates in exports when timezone is not set.
	DefaultTimezone = "Europe/Berlin"
)

// Config holds connection and display settings.
//
// Secrets are stored with github.com/janmz/sconfig: a plaintext value in
// "login_token" or "password" is encrypted (machine-bound) into
// "login_token_secure" / "secure_password" on the first load.
type Config struct {
	BaseURL                  string `json:"base_url"`
	MainURL                  string `json:"main_url,omitempty"`
	LoginTokenPassword       string `json:"login_token,omitempty"`
	LoginTokenSecurePassword string `json:"login_token_secure,omitempty"`
	Username                 string `json:"username,omitempty"`
	Password                 string `json:"password,omitempty"`
	SecurePassword           string `json:"secure_password,omitempty"`
	// Timezone (IANA name) for dates in exports, e.g. "Europe/Berlin".
	Timezone string `json:"timezone,omitempty"`
	// Category is the default service category (service groups with the
	// same name; name or ID) for export.
	Category string `json:"category,omitempty"`
	// Service is the default service (first word of the service names, e.g.
	// "Predigt" for "Predigt A", "Predigt B"; name or ID) for export. Only one
	// of Category and Service may be set.
	Service string `json:"service,omitempty"`
}

// Location returns the configured time zone (DefaultTimezone when unset).
func (c Config) Location() (*time.Location, error) {
	name := strings.TrimSpace(c.Timezone)
	if name == "" {
		name = DefaultTimezone
	}
	loc, err := time.LoadLocation(name)
	if err != nil {
		return nil, fmt.Errorf("timezone %q unbekannt: %w", name, err)
	}
	return loc, nil
}

// UseLoginToken switches the login to token and removes stored passwords,
// including the encrypted copies.
func (c *Config) UseLoginToken(token string) {
	c.LoginTokenPassword = strings.TrimSpace(token)
	c.LoginTokenSecurePassword = ""
	c.Username = ""
	c.Password = ""
	c.SecurePassword = ""
}

// UsePassword switches the login to username/password and removes a stored
// login token. The password is kept verbatim.
func (c *Config) UsePassword(username, password string) {
	c.Username = strings.TrimSpace(username)
	c.Password = password
	c.SecurePassword = ""
	c.LoginTokenPassword = ""
	c.LoginTokenSecurePassword = ""
}

// Load reads the file, applies CT_* environment overrides and validates.
func Load(path string) (Config, error) {
	cfg, err := LoadFile(path)
	if err != nil {
		return cfg, err
	}
	cfg.applyEnv()
	return cfg, cfg.Validate()
}

// LoadFile reads only the file (no environment, no validation). Use it
// before saving, so environment values never end up on disk.
func LoadFile(path string) (Config, error) {
	var cfg Config
	if err := ctconfig.CheckSize(path); err != nil {
		return cfg, err
	}
	err := ctconfig.LoadSecure(&cfg, path)
	return cfg, err
}

// Save writes the configuration with encrypted secrets (owner-only file).
func Save(path string, cfg Config) error {
	return ctconfig.SaveSecure(&cfg, path)
}

// Exists reports whether a config file exists at path.
func Exists(path string) bool {
	return ctconfig.Exists(path)
}

func (c *Config) applyEnv() {
	ctconfig.ApplyConnectionEnv(&c.BaseURL, &c.MainURL, &c.LoginTokenPassword, &c.Username, &c.Password)
	ctconfig.ApplyEnv(&c.Timezone, "CT_TIMEZONE")
}

// Validate normalises the URLs and checks credentials, time zone and that
// at most one of category and service is set.
func (c *Config) Validate() error {
	if strings.TrimSpace(c.Category) != "" && strings.TrimSpace(c.Service) != "" {
		return errors.New("category und service nicht gleichzeitig setzen (nur eine Standardauswahl für export)")
	}
	conn := ctconfig.Connection{
		BaseURL: c.BaseURL, MainURL: c.MainURL,
		LoginToken: c.LoginTokenPassword, Username: c.Username, Password: c.Password,
	}
	err := conn.Validate()
	// Keep the normalised URLs even when the credentials are missing.
	c.BaseURL, c.MainURL = conn.BaseURL, conn.MainURL
	if err != nil {
		return err
	}
	_, err = c.Location()
	return err
}

// SetTestEnvironment prepares sconfig for tests (see ctconfig).
func SetTestEnvironment(homeDir string) {
	ctconfig.SetTestEnvironment(homeDir)
}
