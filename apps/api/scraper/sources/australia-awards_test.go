package sources_test

import (
	"testing"

	"app/models"
	"app/scraper/sources"
)

// TestAustraliaAwardsParsesFixture checks every field of the single award parsed
// from the saved DFAT page.
func TestAustraliaAwardsParsesFixture(t *testing.T) {
	adapter := sources.AustraliaAwards{}
	items := parseFixture(t, adapter)

	benefits := "full tuition fees; return air travel–payment of a single return, economy class airfare to and from Australia, via the most direct route; establishment allowance–a once only payment as a contribution towards accommodation expenses, text books, study materials; Contribution to Living Expenses (CLE) – a fortnightly contribution to basic living expenses paid at a rate determined by the department.; Introductory Academic Program (IAP)–a compulsory program prior to the commencement of formal academic studies covering information on living and studying in Australia; Overseas Student Health Cover (OSHC) for the duration of the award (for award holder only)–provided to cover the scholar's basic medical costs (with the exception of pre-existing conditions); Pre-course English (PCE) fees–if deemed necessary PCE may be available for students for in-country and/or in-Australia training; supplementary academic support may be available to ensure a scholar's academic success or enhance their academic experience; fieldwork (for research awards and Masters by coursework which have a research component where fieldwork is compulsory) may be available for eligible research students for one return economy class airfare via the most direct route to their country of citizenship or within Australia."

	assertItems(t, items, []sources.Item{
		{
			ExternalID: "australia-awards-scholarships",
			Name:       "Australia Awards Scholarships",
			Provider:   "Australian Government Department of Foreign Affairs and Trade",
			Country:    "Australia",
			Level:      models.LevelS1,
			Funding:    models.FundingFully,
			Status:     models.ScholarshipOpen,
			URL:        adapter.BaseURL(),
			Language:   sources.Ptr("English"),
			Benefits:   sources.Ptr(benefits),
		},
	})
}
