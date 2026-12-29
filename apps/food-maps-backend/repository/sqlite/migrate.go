package sqlite

import (
	"context"
	"fmt"
)

// addMissingColumns upgrades a locations table created before places had
// coordinates, which CREATE TABLE IF NOT EXISTS leaves untouched.
func (s *DB) addMissingColumns(ctx context.Context) error {
	columns := []struct{ name, definition string }{
		{"cid", "TEXT"},
		{"address", "TEXT NOT NULL DEFAULT ''"},
		{"lat", "REAL"},
		{"lng", "REAL"},
		{"verdict", "TEXT NOT NULL DEFAULT ''"},
	}
	for _, column := range columns {
		var count int
		row := s.db.QueryRowContext(ctx,
			`SELECT COUNT(*) FROM pragma_table_info('locations') WHERE name = ?`, column.name)
		if err := row.Scan(&count); err != nil {
			return fmt.Errorf("checking column %s: %w", column.name, err)
		}
		if count > 0 {
			continue
		}
		query := fmt.Sprintf("ALTER TABLE locations ADD COLUMN %s %s", column.name, column.definition)
		if _, err := s.db.ExecContext(ctx, query); err != nil {
			return fmt.Errorf("adding column %s: %w", column.name, err)
		}
	}
	_, err := s.db.ExecContext(ctx, `CREATE INDEX IF NOT EXISTS idx_locations_cid ON locations(cid)`)
	return err
}
