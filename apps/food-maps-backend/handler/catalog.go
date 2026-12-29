package handler

import (
	"context"
	"errors"
	"strings"
	"unicode"

	"github.com/danielgtaylor/huma/v2"
	"github.com/rs/zerolog/log"
	"github.com/tanjd/core-repository/apps/food-maps-backend/gmaps"
	"github.com/tanjd/core-repository/apps/food-maps-backend/model"
	"github.com/tanjd/core-repository/apps/food-maps-backend/repository/sqlite"
)

// ListFetcher reads a shared Google Maps list.
type ListFetcher interface {
	Fetch(ctx context.Context, link string) (*gmaps.List, error)
}

// Catalog serves the web app: browsing places and importing them.
type Catalog struct {
	db      *sqlite.DB
	fetcher ListFetcher
}

// NewCatalog returns the web app's handlers.
func NewCatalog(db *sqlite.DB, fetcher ListFetcher) *Catalog {
	return &Catalog{db: db, fetcher: fetcher}
}

// Response wraps a response body.
type Response[T any] struct{ Body T }

func respond[T any](value T, err error) (*Response[T], error) {
	switch {
	case err == nil:
		return &Response[T]{Body: value}, nil
	case errors.Is(err, sqlite.ErrListNotFound), errors.Is(err, sqlite.ErrPlaceNotFound):
		return nil, huma.Error404NotFound(err.Error())
	case errors.Is(err, gmaps.ErrInvalidLink), errors.Is(err, gmaps.ErrListTooLarge):
		return nil, huma.Error422UnprocessableEntity(err.Error())
	case errors.Is(err, gmaps.ErrUnexpectedResponse):
		return nil, huma.Error502BadGateway(err.Error())
	default:
		log.Error().Err(err).Msg("Request failed")
		return nil, huma.Error500InternalServerError("request failed, see the server log")
	}
}

// Health reports that the server is up.
func (h *Catalog) Health(context.Context, *struct{}) (*Response[string], error) {
	return &Response[string]{Body: "ok"}, nil
}

// ByCountry lists countries and their cities.
func (h *Catalog) ByCountry(ctx context.Context, _ *struct{}) (*Response[[]model.CountryGroup], error) {
	return respond(h.db.CountryGroups(ctx))
}

// ByCity lists a city's places.
func (h *Catalog) ByCity(ctx context.Context, req *struct {
	Country string `query:"country" required:"true"`
	City    string `query:"city" required:"true"`
}) (*Response[[]model.Place], error) {
	return respond(h.db.PlacesInCity(ctx, req.Country, req.City))
}

// Places lists every saved place.
func (h *Catalog) Places(ctx context.Context, _ *struct{}) (*Response[[]model.Place], error) {
	return respond(h.db.AllPlaces(ctx))
}

// UpdatePlace records a visit, note or tags.
func (h *Catalog) UpdatePlace(ctx context.Context, req *struct {
	ID   string `path:"id"`
	Body model.PlaceUpdate
}) (*Response[string], error) {
	return respond("ok", h.db.UpdatePlace(ctx, req.ID, req.Body))
}

// SaveCSV stores places parsed from a Takeout export.
func (h *Catalog) SaveCSV(ctx context.Context, req *struct{ Body []model.CSVPlace }) (*Response[model.ImportResult], error) {
	return respond(h.db.SaveCSVPlaces(ctx, req.Body))
}

// Lists returns the imported lists.
func (h *Catalog) Lists(ctx context.Context, _ *struct{}) (*Response[[]model.SavedList], error) {
	return respond(h.db.Lists(ctx))
}

// Preview shows what importing a link would do, without saving anything.
func (h *Catalog) Preview(ctx context.Context, req *struct {
	Body struct {
		URL string `json:"url" minLength:"1"`
	}
}) (*Response[model.ImportPreview], error) {
	return respond(h.preview(ctx, req.Body.URL))
}

func (h *Catalog) preview(ctx context.Context, link string) (model.ImportPreview, error) {
	list, err := h.fetcher.Fetch(ctx, link)
	if err != nil {
		return model.ImportPreview{}, err
	}
	preview := model.ImportPreview{Title: list.Title, Places: []model.PreviewPlace{}}
	preview.City, preview.Country = suggestArea(list.Places)
	for _, p := range list.Places {
		saved, err := h.db.HasPlace(ctx, p.CID)
		if err != nil {
			return model.ImportPreview{}, err
		}
		status := "new"
		if saved {
			status = "saved"
		}
		preview.Places = append(preview.Places, model.PreviewPlace{Name: p.Name, Address: p.Address, Status: status})
	}
	return preview, nil
}

// Import saves a list under the chosen city.
func (h *Catalog) Import(ctx context.Context, req *struct {
	Body struct {
		URL     string `json:"url" minLength:"1"`
		City    string `json:"city" minLength:"1"`
		Country string `json:"country" minLength:"1"`
	}
}) (*Response[model.ImportResult], error) {
	city, country := strings.TrimSpace(req.Body.City), strings.TrimSpace(req.Body.Country)
	if city == "" || country == "" {
		return nil, huma.Error422UnprocessableEntity("city and country are required")
	}
	return respond(h.save(ctx, strings.TrimSpace(req.Body.URL), city, country))
}

// Refresh fetches an imported list again.
func (h *Catalog) Refresh(ctx context.Context, req *struct {
	ID string `path:"id"`
}) (*Response[model.ImportResult], error) {
	list, err := h.db.List(ctx, req.ID)
	if err != nil {
		return respond(model.ImportResult{}, err)
	}
	return respond(h.save(ctx, list.URL, list.City, list.Country))
}

func (h *Catalog) save(ctx context.Context, link, city, country string) (model.ImportResult, error) {
	list, err := h.fetcher.Fetch(ctx, link)
	if err != nil {
		return model.ImportResult{}, err
	}
	return h.db.SaveList(ctx, list, link, city, country)
}

// suggestArea guesses a list's city and country from the last two parts of
// its addresses, ignoring postcodes, and returns the most common pair.
func suggestArea(places []gmaps.Place) (city, country string) {
	type area struct{ city, country string }
	counts := map[area]int{}
	var best area
	for _, p := range places {
		parts := strings.Split(p.Address, ",")
		if len(parts) < 2 {
			continue
		}
		var words []string
		for _, word := range strings.Fields(parts[len(parts)-2]) {
			if strings.IndexFunc(word, unicode.IsDigit) < 0 {
				words = append(words, word)
			}
		}
		a := area{strings.Join(words, " "), strings.TrimSpace(parts[len(parts)-1])}
		counts[a]++
		if counts[a] > counts[best] {
			best = a
		}
	}
	return best.city, best.country
}
