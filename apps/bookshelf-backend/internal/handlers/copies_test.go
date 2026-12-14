package handlers

import (
	"context"
	"os"
	"path/filepath"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"

	"github.com/tanjd/core-repository/apps/bookshelf-backend/internal/models"
	"github.com/tanjd/core-repository/apps/bookshelf-backend/internal/repotest"
)

func newCopyHandler(coversDir string) (*CopyHandler, *repotest.CopyRepository, *repotest.BookRepository, *repotest.WishlistRequestRepository) {
	copies := repotest.NewCopyRepository()
	users := repotest.NewUserRepository()
	notifs := repotest.NewNotificationRepository()
	waitlists := repotest.NewWaitlistRepository()
	admin := repotest.NewAdminRepository()
	books := repotest.NewBookRepository()
	books.SetCopies(copies)
	wishlists := repotest.NewWishlistRequestRepository()
	return NewCopyHandler(copies, users, notifs, waitlists, admin, books, wishlists, coversDir, nil, nil), copies, books, wishlists
}

func TestDeleteCopy_OrphanedKeylessBookCleanup(t *testing.T) {
	t.Run("deletes the book when its last copy was keyless", func(t *testing.T) {
		h, copies, books, _ := newCopyHandler("")

		book := models.Book{Title: "Handwritten Notes", Author: "A"}
		require.NoError(t, books.Create(&book))
		bookCopy := models.Copy{BookID: book.ID, OwnerID: 1, Status: "available"}
		require.NoError(t, copies.Create(&bookCopy))

		_, err := h.deleteCopy(fakeAuthedCtx(t, 1, "user"), &deleteCopyInput{ID: bookCopy.ID})
		require.NoError(t, err)

		_, err = books.GetByIDWithCopies(book.ID)
		require.Error(t, err, "keyless book should be deleted once its last copy is gone")
	})

	t.Run("keeps the book when it carries an OLKey", func(t *testing.T) {
		h, copies, books, _ := newCopyHandler("")

		book := models.Book{Title: "Cataloged Book", Author: "A", OLKey: "OL123"}
		require.NoError(t, books.Create(&book))
		bookCopy := models.Copy{BookID: book.ID, OwnerID: 1, Status: "available"}
		require.NoError(t, copies.Create(&bookCopy))

		_, err := h.deleteCopy(fakeAuthedCtx(t, 1, "user"), &deleteCopyInput{ID: bookCopy.ID})
		require.NoError(t, err)

		got, err := books.GetByIDWithCopies(book.ID)
		require.NoError(t, err, "book with an external key must survive its last copy being deleted")
		assert.Equal(t, "Cataloged Book", got.Title)
	})

	t.Run("keeps a keyless book that still has another copy", func(t *testing.T) {
		h, copies, books, _ := newCopyHandler("")

		book := models.Book{Title: "Shared By Two", Author: "A"}
		require.NoError(t, books.Create(&book))
		first := models.Copy{BookID: book.ID, OwnerID: 1, Status: "available"}
		require.NoError(t, copies.Create(&first))
		second := models.Copy{BookID: book.ID, OwnerID: 1, Status: "available"}
		require.NoError(t, copies.Create(&second))

		_, err := h.deleteCopy(fakeAuthedCtx(t, 1, "user"), &deleteCopyInput{ID: first.ID})
		require.NoError(t, err)

		got, err := books.GetByIDWithCopies(book.ID)
		require.NoError(t, err, "book should not be deleted while a copy remains")
		assert.Equal(t, "Shared By Two", got.Title)
	})

	t.Run("nulls a wishlist request's fulfilled_book_id rather than leaving a dangling reference", func(t *testing.T) {
		h, copies, books, wishlists := newCopyHandler("")

		book := models.Book{Title: "Manually Linked", Author: "A"}
		require.NoError(t, books.Create(&book))
		bookCopy := models.Copy{BookID: book.ID, OwnerID: 1, Status: "available"}
		require.NoError(t, copies.Create(&bookCopy))

		req := models.WishlistRequest{RequesterID: 2, Title: "Manually Linked", Author: "A", Status: "fulfilled", FulfilledBookID: &book.ID}
		require.NoError(t, wishlists.Create(&req))

		_, err := h.deleteCopy(fakeAuthedCtx(t, 1, "user"), &deleteCopyInput{ID: bookCopy.ID})
		require.NoError(t, err)

		_, err = books.GetByIDWithCopies(book.ID)
		require.Error(t, err, "book should still be deleted")

		got, err := wishlists.GetByID(req.ID)
		require.NoError(t, err, "wishlist request row must survive, just with the dangling pointer cleared")
		assert.Nil(t, got.FulfilledBookID)
	})

	t.Run("clears the orphaned book's recommendation rows", func(t *testing.T) {
		copies := repotest.NewCopyRepository()
		users := repotest.NewUserRepository()
		notifs := repotest.NewNotificationRepository()
		waitlists := repotest.NewWaitlistRepository()
		admin := repotest.NewAdminRepository()
		books := repotest.NewBookRepository()
		books.SetCopies(copies)
		wishlists := repotest.NewWishlistRequestRepository()
		recommendations := repotest.NewRecommendationRepository(users)
		h := NewCopyHandler(copies, users, notifs, waitlists, admin, books, wishlists, "", nil, recommendations)

		book := models.Book{Title: "Recommended Then Orphaned", Author: "A"}
		require.NoError(t, books.Create(&book))
		bookCopy := models.Copy{BookID: book.ID, OwnerID: 1, Status: "available"}
		require.NoError(t, copies.Create(&bookCopy))
		require.NoError(t, recommendations.Create(book.ID, 2))

		_, err := h.deleteCopy(fakeAuthedCtx(t, 1, "user"), &deleteCopyInput{ID: bookCopy.ID})
		require.NoError(t, err)

		assert.Equal(t, 0, recommendations.Count(), "the orphaned book's recommendation rows must not survive its deletion")
	})

	t.Run("removes the cached cover file for a deleted orphaned book", func(t *testing.T) {
		coversDir := t.TempDir()
		h, copies, books, _ := newCopyHandler(coversDir)

		coverPath := filepath.Join(coversDir, "0123456789abcdef.jpg")
		require.NoError(t, os.WriteFile(coverPath, []byte("fake image"), 0o600))

		book := models.Book{Title: "Has A Cover", Author: "A", CoverURL: "/api/covers/0123456789abcdef.jpg"}
		require.NoError(t, books.Create(&book))
		bookCopy := models.Copy{BookID: book.ID, OwnerID: 1, Status: "available"}
		require.NoError(t, copies.Create(&bookCopy))

		_, err := h.deleteCopy(fakeAuthedCtx(t, 1, "user"), &deleteCopyInput{ID: bookCopy.ID})
		require.NoError(t, err)

		_, statErr := os.Stat(coverPath)
		assert.True(t, os.IsNotExist(statErr), "cached cover file should have been removed")
	})
}

func TestDeleteCachedCover_OnlyRemovesWellFormedFilesInsideCoversDir(t *testing.T) {
	root := t.TempDir()
	coversDir := filepath.Join(root, "covers")
	require.NoError(t, os.MkdirAll(coversDir, 0o750))
	outside := filepath.Join(root, "bookshelf.db")
	require.NoError(t, os.WriteFile(outside, []byte("db"), 0o600))
	nested := filepath.Join(coversDir, "sub")
	require.NoError(t, os.MkdirAll(nested, 0o750))
	nestedFile := filepath.Join(nested, "0123456789abcdef.jpg")
	require.NoError(t, os.WriteFile(nestedFile, []byte("x"), 0o600))

	h, _, _, _ := newCopyHandler(coversDir)
	for _, bad := range []string{
		"/api/covers/../bookshelf.db",
		"/api/covers/..%2fbookshelf.db",
		"/api/covers/" + outside,
		"/api/covers/sub/0123456789abcdef.jpg",
		"/api/covers/",
		"/api/covers/0123456789abcdef.exe",
	} {
		h.deleteCachedCover(context.Background(), bad)
	}
	assert.FileExists(t, outside)
	assert.FileExists(t, nestedFile)

	good := filepath.Join(coversDir, "0123456789abcdef.png")
	require.NoError(t, os.WriteFile(good, []byte("img"), 0o600))
	h.deleteCachedCover(context.Background(), "/api/covers/0123456789abcdef.png")
	assert.NoFileExists(t, good)
}
