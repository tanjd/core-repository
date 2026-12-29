package api

import (
	"net/http"

	"github.com/danielgtaylor/huma/v2"
	"github.com/tanjd/core-repository/apps/food-maps-backend/handler"
)

// AddCatalogRoutes registers the routes the web app uses.
func AddCatalogRoutes(api huma.API, h *handler.Catalog) {
	huma.Get(api, "/health", h.Health)
	huma.Get(api, "/api/locations/by-country", h.ByCountry)
	huma.Get(api, "/api/locations/by-city", h.ByCity)
	huma.Register(api, huma.Operation{Method: http.MethodPost, Path: "/api/locations"}, h.SaveCSV)
	huma.Get(api, "/api/places", h.Places)
	huma.Patch(api, "/api/places/{id}", h.UpdatePlace)
	huma.Get(api, "/api/lists", h.Lists)
	huma.Post(api, "/api/imports/preview", h.Preview)
	huma.Post(api, "/api/imports", h.Import)
	huma.Post(api, "/api/lists/{id}/refresh", h.Refresh)
}
