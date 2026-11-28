package cmd

import (
	"fmt"

	"github.com/janmz/churchtools-utilities/ctcli"
	"github.com/janmz/churchtools-utilities/textnorm"
	"github.com/spf13/cobra"
)

var whoamiCmd = &cobra.Command{
	Use:   "whoami",
	Short: "Angemeldeten Benutzer und Instanz anzeigen",
	Args:  ctcli.NoSubcommandArgs,
	RunE: func(cmd *cobra.Command, _ []string) error {
		_, client, err := loadAndConnect()
		if err != nil {
			return err
		}
		user, err := client.WhoAmI()
		if err != nil {
			return err
		}
		out := cmd.OutOrStdout()
		fmt.Fprintf(out, "Instanz:  %s\n", client.BaseURL())
		fmt.Fprintf(out, "Benutzer: %s %s (ID %d)\n", textnorm.Printable(user.FirstName), textnorm.Printable(user.LastName), user.ID)
		return nil
	},
}
