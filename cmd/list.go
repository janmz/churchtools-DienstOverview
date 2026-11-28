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
	Short: "Dienstkategorien oder Standorte auflisten",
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
	listCmd.AddCommand(listCategoriesCmd, listCampusesCmd)
}

func campusNames(campuses []ctapi.Campus) map[int]string {
	names := map[int]string{overview.NoCampusID: "ohne Standort"}
	for _, c := range campuses {
		names[c.ID] = c.Name
	}
	return names
}

// printCategories prints "ID  Name  (Standorte)"; the ID of a category is
// the ID of its first service group and is accepted by --category.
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
		fmt.Fprintf(w, "%5d  %-30s (%s)\n", cat.GroupIDs[0], textnorm.Printable(cat.Name), strings.Join(names, ", "))
	}
}

// categoryKind describes --category for lookup error messages.
var categoryKind = ctcli.LookupKind{Flag: "--category", Label: "Dienstkategorie", ListCmd: "dienstoverview list categories"}

// campusKind describes --campus for lookup error messages.
var campusKind = ctcli.LookupKind{Flag: "--campus", Label: "Standort", ListCmd: "dienstoverview list campuses"}

// resolveCategory accepts a category name or the ID of any of its groups.
func resolveCategory(categories []overview.Category, value string) (overview.Category, error) {
	var items []ctcli.NamedItem
	byGroup := map[int]overview.Category{}
	for _, cat := range categories {
		items = append(items, ctcli.NamedItem{ID: cat.GroupIDs[0], Name: cat.Name})
		for _, id := range cat.GroupIDs {
			byGroup[id] = cat
		}
	}
	// Any group ID of a category selects the whole category.
	if cat, ok := lookupByGroupID(byGroup, value); ok {
		return cat, nil
	}
	id, err := ctcli.ResolveNamedItem(categoryKind, items, value)
	if err != nil {
		return overview.Category{}, err
	}
	return byGroup[id], nil
}

func lookupByGroupID(byGroup map[int]overview.Category, value string) (overview.Category, bool) {
	id, err := strconv.Atoi(strings.TrimSpace(value))
	if err != nil {
		return overview.Category{}, false
	}
	cat, ok := byGroup[id]
	return cat, ok
}
