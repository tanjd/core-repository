package model

// Place is a location as the web app shows it.
type Place struct {
	ID              string   `json:"id"`
	Name            string   `json:"name"`
	Description     string   `json:"description"`
	Address         string   `json:"address"`
	GoogleMapsURL   string   `json:"googleMapsUrl"`
	Tags            []string `json:"tags"`
	City            string   `json:"city"`
	Country         string   `json:"country"`
	Lat             *float64 `json:"lat"`
	Lng             *float64 `json:"lng"`
	LastUpdated     string   `json:"lastUpdated"`
	RemovedFromList bool     `json:"removedFromList" doc:"Gone from every Google Maps list it was imported from"`
	Verdict         string   `json:"verdict" doc:"Empty until visited" enum:",again,fine,skip"`
}

// CitySummary counts the places in a city.
type CitySummary struct {
	Name          string `json:"name"`
	LocationCount int    `json:"locationCount"`
}

// CountryGroup lists the cities of a country.
type CountryGroup struct {
	Country        string        `json:"country"`
	Cities         []CitySummary `json:"cities"`
	TotalLocations int           `json:"totalLocations"`
}

// SavedList is an imported Google Maps list.
type SavedList struct {
	ID          string `json:"id"`
	URL         string `json:"url"`
	Title       string `json:"title"`
	City        string `json:"city"`
	Country     string `json:"country"`
	RefreshedAt string `json:"refreshedAt"`
	PlaceCount  int    `json:"placeCount"`
}

// PreviewPlace is a place that an import would save.
type PreviewPlace struct {
	Name    string `json:"name"`
	Address string `json:"address"`
	Status  string `json:"status" enum:"new,saved"`
}

// ImportPreview describes a list before it is imported.
type ImportPreview struct {
	Title   string         `json:"title"`
	City    string         `json:"city" doc:"Suggested from the list's addresses"`
	Country string         `json:"country" doc:"Suggested from the list's addresses"`
	Places  []PreviewPlace `json:"places"`
}

// ImportResult counts what an import changed.
type ImportResult struct {
	Added   int      `json:"added"`
	Updated int      `json:"updated"`
	Skipped int      `json:"skipped"`
	Removed int      `json:"removed"`
	Errors  []string `json:"errors"`
}

// CSVPlace is one row of a Google Takeout export, as parsed by the web app.
type CSVPlace struct {
	_             struct{} `json:"-" additionalProperties:"true"`
	ID            string   `json:"id" minLength:"32" maxLength:"36"`
	Name          string   `json:"name" minLength:"1"`
	Description   string   `json:"description"`
	GoogleMapsURL string   `json:"googleMapsUrl" minLength:"1"`
	Tags          []string `json:"tags"`
	City          string   `json:"city" minLength:"1"`
	Country       string   `json:"country" minLength:"1"`
}

// PlaceUpdate changes what the user knows about a place. Omitted fields stay.
type PlaceUpdate struct {
	Verdict     *string   `json:"verdict,omitempty" enum:",again,fine,skip"`
	Description *string   `json:"description,omitempty" maxLength:"2000"`
	Tags        *[]string `json:"tags,omitempty" maxItems:"20"`
}
