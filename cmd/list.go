package cmd

import (
	"fmt"
	"io"
	"sort"
	"strconv"
	"strings"

	"github.com/janmz/churchtools-DienstOverview/internal/overview"
	"github.com/janmz/churchtools-utilities/ctapi"
	"github.com/janmz/churchtools-utilities/ctcli"
	"github.com/janmz/churchtools-utilities/textnorm"
	"github.com/spf13/cobra"
)

var listCmd = &cobra.Command{
	Use:   "list",
	Short: "Dienstkategorien, Dienste oder Standorte auflisten",
	Args:  ctcli.NoSubcommandArgs,
	RunE:  ctcli.SubcommandRequired,
}

var listCategoriesCmd = &cobra.Command{
	Use:   "categories",
	Short: "Dienstkategorien (gleichnamige Dienstgruppen aller Standorte) auflisten",
	Args:  ctcli.NoSubcommandArgs,
	RunE: func(cmd *cobra.Command, _ []string) error {
		_, client, err := loadAndConnect()
		if err != nil {
			return err
		}
		groups, err := client.ListServiceGroups()
		if err != nil {
			return err
		}
		campuses, err := client.ListCampuses()
		if err != nil {
			return err
		}
		printCategories(cmd.OutOrStdout(), overview.Categories(groups), campusNames(campuses))
		return nil
	},
}

var listServicesCmd = &cobra.Command{
	Use:   "services",
	Short: "Dienste mit gleichem ersten Wort (z. B. \"Predigt A\", \"Predigt B\" → \"Predigt\") auflisten",
	Args:  ctcli.NoSubcommandArgs,
	RunE: func(cmd *cobra.Command, _ []string) error {
		_, client, err := loadAndConnect()
		if err != nil {
			return err
		}
		groups, err := client.ListServiceGroups()
		if err != nil {
			return err
		}
		services, err := client.ListServices()
		if err != nil {
			return err
		}
		campuses, err := client.ListCampuses()
		if err != nil {
			return err
		}
		printCategories(cmd.OutOrStdout(), overview.ServiceCategories(services, groups), campusNames(campuses))
		return nil
	},
}

var listCampusesCmd = &cobra.Command{
	Use:   "campuses",
	Short: "Standorte (Predigtorte) auflisten",
	Args:  ctcli.NoSubcommandArgs,
	RunE: func(cmd *cobra.Command, _ []string) error {
		_, client, err := loadAndConnect()
		if err != nil {
			return err
		}
		campuses, err := client.ListCampuses()
		if err != nil {
			return err
		}
		sort.Slice(campuses, func(i, j int) bool { return campuses[i].SortKey < campuses[j].SortKey })
		for _, c := range campuses {
			fmt.Fprintf(cmd.OutOrStdout(), "%5d  %s\n", c.ID, textnorm.Printable(c.Name))
		}
		return nil
	},
}

func init() {
	listCmd.AddCommand(listCategoriesCmd, listServicesCmd, listCampusesCmd)
}

func campusNames(campuses []ctapi.Campus) map[int]string {
	names := map[int]string{overview.NoCampusID: "ohne Standort"}
	for _, c := range campuses {
		names[c.ID] = c.Name
	}
	return names
}

// printCategories prints "ID  Name  (Standorte)"; the ID is that of the
// first service group (--category) or the first service (--service) of the
// category; any of its IDs is accepted.
func printCategories(w io.Writer, categories []overview.Category, campuses map[int]string) {
	for _, cat := range categories {
		var names []string
		for _, id := range cat.CampusIDs {
			if name, ok := campuses[id]; ok {
				names = append(names, textnorm.Printable(name))
			} else {
				names = append(names, fmt.Sprintf("Standort %d", id))
			}
		}
		fmt.Fprintf(w, "%5d  %-30s (%s)\n", categoryIDs(cat)[0], textnorm.Printable(cat.Name), strings.Join(names, ", "))
	}
}

// categoryKind and serviceKind describe --category and --service for lookup
// error messages.
var (
	categoryKind = ctcli.LookupKind{Flag: "--category", Label: "Dienstkategorie", ListCmd: "dienstoverview list categories"}
	serviceKind  = ctcli.LookupKind{Flag: "--service", Label: "Dienst", ListCmd: "dienstoverview list services"}
)

// campusKind describes --campus for lookup error messages.
var campusKind = ctcli.LookupKind{Flag: "--campus", Label: "Standort", ListCmd: "dienstoverview list campuses"}

// resolveCategory accepts a category name or the ID of any of its service
// groups (KindGroup) or services (KindService). All categories must be of
// one kind; kind only shapes the error messages.
func resolveCategory(categories []overview.Category, value string, kind ctcli.LookupKind) (overview.Category, error) {
	var items []ctcli.NamedItem
	byID := map[int]overview.Category{}
	for _, cat := range categories {
		ids := categoryIDs(cat)
		items = append(items, ctcli.NamedItem{ID: ids[0], Name: cat.Name})
		for _, id := range ids {
			byID[id] = cat
		}
	}
	// Any ID of a category selects the whole category.
	if id, err := strconv.Atoi(strings.TrimSpace(value)); err == nil {
		if cat, ok := byID[id]; ok {
			return cat, nil
		}
	}
	id, err := ctcli.ResolveNamedItem(kind, items, value)
	if err != nil {
		return overview.Category{}, err
	}
	return byID[id], nil
}

// categoryIDs returns the IDs that select a category: its services for
// KindService, its service groups otherwise. Never empty.
func categoryIDs(cat overview.Category) []int {
	if cat.Kind == overview.KindService {
		return cat.ServiceIDs
	}
	return cat.GroupIDs
}
