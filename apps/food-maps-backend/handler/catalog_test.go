package handler

import (
	"context"
	"path/filepath"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
	"github.com/tanjd/core-repository/apps/food-maps-backend/gmaps"
	"github.com/tanjd/core-repository/apps/food-maps-backend/model"
	"github.com/tanjd/core-repository/apps/food-maps-backend/repository/sqlite"
)

type stubFetcher struct{ list *gmaps.List }

func (s *stubFetcher) Fetch(context.Context, string) (*gmaps.List, error) { return s.list, nil }

func newCatalog(t *testing.T, list *gmaps.List) (*Catalog, *sqlite.DB) {
	t.Helper()
	path := filepath.Join(t.TempDir(), "test.db")
	require.NoError(t, sqlite.InitializeDatabase(path))
	db, err := sqlite.NewDB(path)
	require.NoError(t, err)
	t.Cleanup(func() { _ = db.Close() })
	return NewCatalog(db, &stubFetcher{list: list}), db
}

func place(name, cid string) gmaps.Place {
	return gmaps.Place{Name: name, CID: cid, Lat: 1, Lng: 2, Address: "1 Road, Chiang Mai 50300, Thailand"}
}

func TestImportRefreshAndCSVMerge(t *testing.T) {
	ctx := context.Background()
	list := &gmaps.List{ID: "l1", Title: "food", Places: []gmaps.Place{place("A", "0x1:0x2"), place("B", "0x3:0x4")}}
	catalog, db := newCatalog(t, list)

	csv := model.CSVPlace{
		ID: "0123456789abcdef0123456789abcdef", Name: "A (csv)", Description: "book ahead",
		GoogleMapsURL: "https://www.google.com/maps/place/A/data=!4m2!3m1!1s0x1:0x2",
		Tags:          []string{"thai"}, City: "Chiang Mai", Country: "Thailand",
	}
	_, err := db.SaveCSVPlaces(ctx, []model.CSVPlace{csv})
	require.NoError(t, err)

	preview, err := catalog.preview(ctx, "link")
	require.NoError(t, err)
	assert.Equal(t, "Chiang Mai", preview.City)
	assert.Equal(t, "Thailand", preview.Country)
	assert.Equal(t, "saved", preview.Places[0].Status)
	assert.Equal(t, "new", preview.Places[1].Status)

	result, err := catalog.save(ctx, "link", "Chiang Mai", "Thailand")
	require.NoError(t, err)
	assert.Equal(t, 1, result.Added)
	assert.Equal(t, 1, result.Updated)

	list.Places = list.Places[:1]
	result, err = catalog.save(ctx, "link", "Chiang Mai", "Thailand")
	require.NoError(t, err)
	assert.Equal(t, 1, result.Skipped)
	assert.Equal(t, 1, result.Removed)

	places, err := db.PlacesInCity(ctx, "Thailand", "Chiang Mai")
	require.NoError(t, err)
	require.Len(t, places, 2)
	assert.Equal(t, "A", places[0].Name)
	assert.Equal(t, "book ahead", places[0].Description)
	assert.Equal(t, []string{"thai"}, places[0].Tags)
	assert.False(t, places[0].RemovedFromList)
	assert.True(t, places[1].RemovedFromList)
}

func TestTransactionRollsBack(t *testing.T) {
	ctx := context.Background()
	_, db := newCatalog(t, nil)

	tx, err := db.BeginTx(ctx)
	require.NoError(t, err)
	require.NoError(t, tx.CreateTag(ctx, &model.Tag{Name: "rolled-back"}))
	require.NoError(t, tx.Rollback())

	tags, err := db.ListTags(ctx)
	require.NoError(t, err)
	assert.Empty(t, tags)
}

func TestUpdatePlaceSurvivesRefresh(t *testing.T) {
	ctx := context.Background()
	list := &gmaps.List{ID: "l1", Title: "food", Places: []gmaps.Place{place("A", "0x1:0x2")}}
	catalog, db := newCatalog(t, list)
	_, err := catalog.save(ctx, "link", "Chiang Mai", "Thailand")
	require.NoError(t, err)
	places, err := db.AllPlaces(ctx)
	require.NoError(t, err)

	verdict, note, tags := "again", "get the beef", []string{"noodles"}
	require.NoError(t, db.UpdatePlace(ctx, places[0].ID,
		model.PlaceUpdate{Verdict: &verdict, Description: &note, Tags: &tags}))
	_, err = catalog.save(ctx, "link", "Chiang Mai", "Thailand")
	require.NoError(t, err)

	places, err = db.AllPlaces(ctx)
	require.NoError(t, err)
	assert.Equal(t, verdict, places[0].Verdict)
	assert.Equal(t, note, places[0].Description)
	assert.Equal(t, tags, places[0].Tags)
	require.ErrorIs(t, db.UpdatePlace(ctx, "missing", model.PlaceUpdate{}), sqlite.ErrPlaceNotFound)
}
