package sqlite

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"regexp"
	"strings"

	"github.com/google/uuid"
	"github.com/tanjd/core-repository/apps/food-maps-backend/gmaps"
	"github.com/tanjd/core-repository/apps/food-maps-backend/model"
)

// ErrListNotFound means no imported list has the given ID.
var ErrListNotFound = errors.New("list not found")

// ErrPlaceNotFound means no place has the given ID.
var ErrPlaceNotFound = errors.New("place not found")

var cidPattern = regexp.MustCompile(`!1s(0x[0-9a-f]+:0x[0-9a-f]+)`)

// inTx runs fn in a transaction, committing only if it succeeds.
func (s *DB) inTx(ctx context.Context, fn func(*sql.Tx) error) error {
	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return fmt.Errorf("beginning transaction: %w", err)
	}
	defer func() { _ = tx.Rollback() }()
	if err := fn(tx); err != nil {
		return err
	}
	return tx.Commit()
}

func query[T any](ctx context.Context, db *sql.DB, scan func(*sql.Rows) (T, error), q string, args ...any) ([]T, error) {
	rows, err := db.QueryContext(ctx, q, args...)
	if err != nil {
		return nil, fmt.Errorf("querying: %w", err)
	}
	defer func() { _ = rows.Close() }()

	result := []T{}
	for rows.Next() {
		item, err := scan(rows)
		if err != nil {
			return nil, fmt.Errorf("scanning: %w", err)
		}
		result = append(result, item)
	}
	return result, rows.Err()
}

// CountryGroups returns every city that has places, grouped by country.
func (s *DB) CountryGroups(ctx context.Context) ([]model.CountryGroup, error) {
	type row struct {
		country, city string
		count         int
	}
	rows, err := query(ctx, s.db, func(r *sql.Rows) (row, error) {
		var v row
		return v, r.Scan(&v.country, &v.city, &v.count)
	}, `SELECT co.name, c.name, COUNT(l.id)
		FROM countries co
		JOIN cities c ON c.country_id = co.id
		JOIN locations l ON l.city_id = c.id
		GROUP BY co.id, c.id
		ORDER BY co.name, c.name`)
	if err != nil {
		return nil, err
	}

	groups := []model.CountryGroup{}
	for _, r := range rows {
		if len(groups) == 0 || groups[len(groups)-1].Country != r.country {
			groups = append(groups, model.CountryGroup{Country: r.country})
		}
		group := &groups[len(groups)-1]
		group.Cities = append(group.Cities, model.CitySummary{Name: r.city, LocationCount: r.count})
		group.TotalLocations += r.count
	}
	return groups, nil
}

// PlacesInCity returns the places saved for one city.
func (s *DB) PlacesInCity(ctx context.Context, country, city string) ([]model.Place, error) {
	return s.places(ctx, `WHERE co.name = ? AND c.name = ?`, country, city)
}

// AllPlaces returns every saved place.
func (s *DB) AllPlaces(ctx context.Context) ([]model.Place, error) {
	return s.places(ctx, "")
}

func (s *DB) places(ctx context.Context, where string, args ...any) ([]model.Place, error) {
	return query(ctx, s.db, func(r *sql.Rows) (model.Place, error) {
		p := model.Place{Tags: []string{}}
		var tags sql.NullString
		err := r.Scan(&p.ID, &p.Name, &p.Description, &p.Address, &p.GoogleMapsURL,
			&p.Lat, &p.Lng, &p.LastUpdated, &tags, &p.RemovedFromList, &p.Verdict, &p.City, &p.Country)
		if tags.Valid {
			p.Tags = strings.Split(tags.String, "\x1f")
		}
		return p, err
	}, `SELECT l.id, l.name, COALESCE(l.description, ''), l.address, l.google_maps_url,
		       l.lat, l.lng, l.updated_at,
		       (SELECT GROUP_CONCAT(t.name, char(31)) FROM location_tags lt
		          JOIN tags t ON t.id = lt.tag_id WHERE lt.location_id = l.id),
		       EXISTS (SELECT 1 FROM list_locations ll WHERE ll.location_id = l.id)
		         AND NOT EXISTS (SELECT 1 FROM list_locations ll
		                          WHERE ll.location_id = l.id AND ll.removed_at IS NULL),
		       l.verdict, c.name, co.name
		FROM locations l
		JOIN cities c ON c.id = l.city_id
		JOIN countries co ON co.id = c.country_id `+where+`
		ORDER BY l.name`, args...)
}

// UpdatePlace records a visit, note or tags, all or nothing.
func (s *DB) UpdatePlace(ctx context.Context, id string, u model.PlaceUpdate) error {
	return s.inTx(ctx, func(tx *sql.Tx) error {
		// Also bumps updated_at, which orders cities by recent use.
		res, err := tx.ExecContext(ctx, `UPDATE locations SET verdict = COALESCE(?, verdict),
			description = COALESCE(?, description) WHERE id = ?`, u.Verdict, u.Description, id)
		if err != nil {
			return fmt.Errorf("updating place: %w", err)
		}
		if n, err := res.RowsAffected(); err != nil || n == 0 {
			return errors.Join(ErrPlaceNotFound, err)
		}
		if u.Tags == nil {
			return nil
		}
		if _, err := tx.ExecContext(ctx, `DELETE FROM location_tags WHERE location_id = ?`, id); err != nil {
			return fmt.Errorf("clearing tags: %w", err)
		}
		return addTags(ctx, tx, id, *u.Tags)
	})
}

// Lists returns the imported Google Maps lists.
func (s *DB) Lists(ctx context.Context) ([]model.SavedList, error) {
	return query(ctx, s.db, func(r *sql.Rows) (model.SavedList, error) {
		var l model.SavedList
		return l, r.Scan(&l.ID, &l.URL, &l.Title, &l.City, &l.Country, &l.RefreshedAt, &l.PlaceCount)
	}, `SELECT li.id, li.url, li.title, c.name, co.name, li.refreshed_at,
		       (SELECT COUNT(*) FROM list_locations ll WHERE ll.list_id = li.id AND ll.removed_at IS NULL)
		FROM lists li
		JOIN cities c ON c.id = li.city_id
		JOIN countries co ON co.id = c.country_id
		ORDER BY co.name, c.name, li.title`)
}

// List returns one imported list, or ErrListNotFound.
func (s *DB) List(ctx context.Context, id string) (*model.SavedList, error) {
	lists, err := s.Lists(ctx)
	if err != nil {
		return nil, err
	}
	for _, l := range lists {
		if l.ID == id {
			return &l, nil
		}
	}
	return nil, ErrListNotFound
}

// HasPlace reports whether a place with this Google ID is already saved.
func (s *DB) HasPlace(ctx context.Context, cid string) (bool, error) {
	var found bool
	err := s.db.QueryRowContext(ctx, `SELECT EXISTS (SELECT 1 FROM locations WHERE cid = ?)`, cid).Scan(&found)
	return found, err
}

// SaveList stores a fetched list, all or nothing. Places already saved keep
// their city, description and tags; places gone from the list are flagged.
func (s *DB) SaveList(ctx context.Context, list *gmaps.List, link, city, country string) (model.ImportResult, error) {
	result := model.ImportResult{Errors: []string{}}
	err := s.inTx(ctx, func(tx *sql.Tx) error {
		cityID, err := ensureCity(ctx, tx, city, country)
		if err != nil {
			return err
		}
		if _, err := tx.ExecContext(ctx, `INSERT INTO lists (id, url, title, city_id) VALUES (?, ?, ?, ?)
			ON CONFLICT (id) DO UPDATE SET url = excluded.url, title = excluded.title,
			  city_id = excluded.city_id, refreshed_at = CURRENT_TIMESTAMP`,
			list.ID, link, list.Title, cityID); err != nil {
			return fmt.Errorf("saving list: %w", err)
		}

		return saveMembers(ctx, tx, list, cityID, &result)
	})
	return result, err
}

// saveMembers saves the list's places and flags those no longer on it.
func saveMembers(ctx context.Context, tx *sql.Tx, list *gmaps.List, cityID int64, result *model.ImportResult) error {
	active, err := activeMembers(ctx, tx, list.ID)
	if err != nil {
		return err
	}
	for _, place := range list.Places {
		id, err := savePlace(ctx, tx, place, cityID, result)
		if err != nil {
			return err
		}
		delete(active, id)
		if _, err := tx.ExecContext(ctx, `INSERT INTO list_locations (list_id, location_id) VALUES (?, ?)
			ON CONFLICT (list_id, location_id) DO UPDATE SET removed_at = NULL`, list.ID, id); err != nil {
			return fmt.Errorf("saving list membership: %w", err)
		}
	}
	for id := range active {
		if _, err := tx.ExecContext(ctx, `UPDATE list_locations SET removed_at = CURRENT_TIMESTAMP
			WHERE list_id = ? AND location_id = ?`, list.ID, id); err != nil {
			return fmt.Errorf("flagging removed place: %w", err)
		}
		result.Removed++
	}
	return nil
}

func activeMembers(ctx context.Context, tx *sql.Tx, listID string) (map[string]bool, error) {
	rows, err := tx.QueryContext(ctx,
		`SELECT location_id FROM list_locations WHERE list_id = ? AND removed_at IS NULL`, listID)
	if err != nil {
		return nil, fmt.Errorf("reading list members: %w", err)
	}
	defer func() { _ = rows.Close() }()

	members := map[string]bool{}
	for rows.Next() {
		var id string
		if err := rows.Scan(&id); err != nil {
			return nil, fmt.Errorf("scanning list member: %w", err)
		}
		members[id] = true
	}
	return members, rows.Err()
}

func savePlace(ctx context.Context, tx *sql.Tx, p gmaps.Place, cityID int64, result *model.ImportResult) (string, error) {
	var id, name, address string
	var lat, lng sql.NullFloat64
	err := tx.QueryRowContext(ctx, `SELECT id, name, address, lat, lng FROM locations WHERE cid = ?`, p.CID).
		Scan(&id, &name, &address, &lat, &lng)
	switch {
	case errors.Is(err, sql.ErrNoRows):
		id = uuid.NewString()
		result.Added++
		_, err = tx.ExecContext(ctx, `INSERT INTO locations
			(id, name, description, google_maps_url, city_id, cid, address, lat, lng)
			VALUES (?, ?, '', ?, ?, ?, ?, ?, ?)`,
			id, p.Name, p.URL(), cityID, p.CID, p.Address, p.Lat, p.Lng)
	case err != nil:
		return "", fmt.Errorf("looking up place: %w", err)
	case name == p.Name && address == p.Address && lat.Valid && lat.Float64 == p.Lat && lng.Float64 == p.Lng:
		result.Skipped++
	default:
		result.Updated++
		_, err = tx.ExecContext(ctx, `UPDATE locations SET name = ?, address = ?, lat = ?, lng = ? WHERE id = ?`,
			p.Name, p.Address, p.Lat, p.Lng, id)
	}
	if err != nil {
		return "", fmt.Errorf("saving place %q: %w", p.Name, err)
	}
	return id, nil
}

// SaveCSVPlaces stores places from a Takeout export. A place already imported
// from a list only has its empty description and tags filled in.
func (s *DB) SaveCSVPlaces(ctx context.Context, places []model.CSVPlace) (model.ImportResult, error) {
	result := model.ImportResult{Errors: []string{}}
	err := s.inTx(ctx, func(tx *sql.Tx) error {
		for _, p := range places {
			if err := saveCSVPlace(ctx, tx, p, &result); err != nil {
				return fmt.Errorf("saving %q: %w", p.Name, err)
			}
		}
		return nil
	})
	return result, err
}

func saveCSVPlace(ctx context.Context, tx *sql.Tx, p model.CSVPlace, result *model.ImportResult) error {
	var cid sql.NullString
	if m := cidPattern.FindStringSubmatch(p.GoogleMapsURL); m != nil {
		cid = sql.NullString{String: m[1], Valid: true}
	}

	var id, description string
	var tagCount int
	err := tx.QueryRowContext(ctx, `SELECT id, COALESCE(description, ''),
		(SELECT COUNT(*) FROM location_tags WHERE location_id = locations.id)
		FROM locations WHERE id = ? OR cid = ? LIMIT 1`, p.ID, cid).Scan(&id, &description, &tagCount)
	switch {
	case errors.Is(err, sql.ErrNoRows):
		cityID, err := ensureCity(ctx, tx, p.City, p.Country)
		if err != nil {
			return err
		}
		if _, err := tx.ExecContext(ctx, `INSERT INTO locations
			(id, name, description, google_maps_url, city_id, cid) VALUES (?, ?, ?, ?, ?, ?)`,
			p.ID, p.Name, p.Description, p.GoogleMapsURL, cityID, cid); err != nil {
			return err
		}
		result.Added++
		return addTags(ctx, tx, p.ID, p.Tags)
	case err != nil:
		return err
	}

	return fillEmpty(ctx, tx, id, p, description == "" && p.Description != "", tagCount == 0 && len(p.Tags) > 0, result)
}

// fillEmpty adds a CSV row's note and tags to a place that lacks them.
func fillEmpty(ctx context.Context, tx *sql.Tx, id string, p model.CSVPlace, note, tags bool, result *model.ImportResult) error {
	if !note && !tags {
		result.Skipped++
		return nil
	}
	result.Updated++
	if note {
		if _, err := tx.ExecContext(ctx, `UPDATE locations SET description = ? WHERE id = ?`, p.Description, id); err != nil {
			return err
		}
	}
	if tags {
		return addTags(ctx, tx, id, p.Tags)
	}
	return nil
}

func addTags(ctx context.Context, tx *sql.Tx, locationID string, tags []string) error {
	for _, tag := range tags {
		if tag == "" {
			continue
		}
		if _, err := tx.ExecContext(ctx, `INSERT OR IGNORE INTO tags (name) VALUES (?)`, tag); err != nil {
			return err
		}
		if _, err := tx.ExecContext(ctx, `INSERT OR IGNORE INTO location_tags (location_id, tag_id)
			SELECT ?, id FROM tags WHERE name = ?`, locationID, tag); err != nil {
			return err
		}
	}
	return nil
}

func ensureCity(ctx context.Context, tx *sql.Tx, city, country string) (int64, error) {
	if _, err := tx.ExecContext(ctx, `INSERT OR IGNORE INTO countries (name) VALUES (?)`, country); err != nil {
		return 0, fmt.Errorf("saving country: %w", err)
	}
	if _, err := tx.ExecContext(ctx, `INSERT OR IGNORE INTO cities (name, country_id)
		SELECT ?, id FROM countries WHERE name = ?`, city, country); err != nil {
		return 0, fmt.Errorf("saving city: %w", err)
	}
	var id int64
	err := tx.QueryRowContext(ctx, `SELECT c.id FROM cities c JOIN countries co ON co.id = c.country_id
		WHERE c.name = ? AND co.name = ?`, city, country).Scan(&id)
	if err != nil {
		return 0, fmt.Errorf("finding city: %w", err)
	}
	return id, nil
}
