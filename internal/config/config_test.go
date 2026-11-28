package config_test

import (
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/janmz/churchtools-DienstOverview/internal/config"
)

func TestMain(m *testing.M) {
	config.SetTestEnvironment(os.TempDir())
	os.Exit(m.Run())
}

func TestLoadEncryptsAndAppliesEnv(t *testing.T) {
	path := filepath.Join(t.TempDir(), "config.json")
	if err := os.WriteFile(path, []byte(`{"base_url":"gemeinde","login_token":"geheim","category":"Technik"}`), 0o600); err != nil {
		t.Fatal(err)
	}
	t.Setenv("CT_TIMEZONE", "Europe/Vienna")
	cfg, err := config.Load(path)
	if err != nil {
		t.Fatal(err)
	}
	if cfg.BaseURL != "https://gemeinde.church.tools" || cfg.LoginTokenPassword != "geheim" || cfg.Timezone != "Europe/Vienna" {
		t.Fatalf("cfg = %+v", cfg)
	}
	data, _ := os.ReadFile(path)
	if strings.Contains(string(data), "geheim") || strings.Contains(string(data), "Vienna") {
		t.Fatalf("plaintext token or environment value on disk:\n%s", data)
	}
}

func TestValidateRejectsBadTimezoneAndMissingLogin(t *testing.T) {
	cfg := config.Config{BaseURL: "https://x.church.tools", LoginTokenPassword: "t", Timezone: "Mars/Olympus"}
	if err := cfg.Validate(); err == nil || !strings.Contains(err.Error(), "timezone") {
		t.Fatalf("err = %v", err)
	}
	cfg = config.Config{BaseURL: "https://x.church.tools"}
	if err := cfg.Validate(); err == nil {
		t.Fatal("missing login accepted")
	}
}

func TestLocationDefault(t *testing.T) {
	loc, err := config.Config{}.Location()
	if err != nil || loc.String() != config.DefaultTimezone {
		t.Fatalf("loc = %v, %v", loc, err)
	}
}

func TestSwitchLoginMethodClearsOtherSecrets(t *testing.T) {
	cfg := config.Config{LoginTokenPassword: "t", LoginTokenSecurePassword: "enc"}
	cfg.UsePassword(" user ", " pw ")
	if cfg.LoginTokenPassword != "" || cfg.LoginTokenSecurePassword != "" || cfg.Username != "user" || cfg.Password != " pw " {
		t.Fatalf("cfg = %+v", cfg)
	}
	cfg.UseLoginToken(" neu ")
	if cfg.Username != "" || cfg.Password != "" || cfg.LoginTokenPassword != "neu" {
		t.Fatalf("cfg = %+v", cfg)
	}
}

func TestSaveRoundTrip(t *testing.T) {
	path := filepath.Join(t.TempDir(), "config.json")
	if err := config.Save(path, config.Config{BaseURL: "https://x.church.tools", LoginTokenPassword: "abc", Category: "Musik"}); err != nil {
		t.Fatal(err)
	}
	cfg, err := config.LoadFile(path)
	if err != nil || cfg.LoginTokenPassword != "abc" || cfg.Category != "Musik" {
		t.Fatalf("cfg = %+v, %v", cfg, err)
	}
}

func TestValidateNormalisesURLWithoutLogin(t *testing.T) {
	cfg := config.Config{BaseURL: "demo"}
	if err := cfg.Validate(); err == nil {
		t.Fatal("expected validation error without credentials")
	}
	if cfg.BaseURL != "https://demo.church.tools" {
		t.Fatalf("base url = %q", cfg.BaseURL)
	}
}

func TestValidateRejectsCategoryAndService(t *testing.T) {
	cfg := config.Config{BaseURL: "demo", LoginTokenPassword: "tok", Category: "Technik", Service: "Predigt"}
	if err := cfg.Validate(); err == nil || !strings.Contains(err.Error(), "nicht gleichzeitig") {
		t.Fatalf("expected error for category and service, got %v", err)
	}
	cfg.Category = ""
	if err := cfg.Validate(); err != nil {
		t.Fatalf("service only: %v", err)
	}
}
