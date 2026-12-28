package handlers

import (
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"

	"github.com/tanjd/core-repository/apps/bookshelf-backend/internal/models"
	"github.com/tanjd/core-repository/apps/bookshelf-backend/internal/repotest"
)

// Contact details are only shared between the two parties while a loan is
// accepted. That has to hold for write responses too, not just the reads.
func TestLoanWriteResponsesRedactContacts(t *testing.T) {
	seed := func(t *testing.T) (*loanTestDeps, *models.User, *models.User, *models.Copy) {
		t.Helper()
		d := newLoanRequestHandler()
		owner, borrower, bookCopy := seedOwnerAndBorrower(t, d)
		owner.Phone, borrower.Phone = "111", "222"
		require.NoError(t, d.users.Save(owner))
		require.NoError(t, d.users.Save(borrower))
		bookCopy.Owner = *owner
		require.NoError(t, d.copies.Save(bookCopy))
		return d, owner, borrower, bookCopy
	}
	assertHidden := func(t *testing.T, u models.User) {
		t.Helper()
		assert.Empty(t, u.Email)
		assert.Empty(t, u.Phone)
	}

	t.Run("creating a pending request hides both parties' contacts", func(t *testing.T) {
		d, _, borrower, bookCopy := seed(t)

		out, err := d.handler.createLoanRequest(fakeAuthedCtx(t, borrower.ID, "user"), newCreateLoanRequestInput(bookCopy.ID))

		require.NoError(t, err)
		assertHidden(t, out.Body.Copy.Owner)
		assertHidden(t, out.Body.Borrower)
	})

	t.Run("rejecting hides the borrower's contacts and accepting reveals them", func(t *testing.T) {
		for status, revealed := range map[string]bool{"rejected": false, "accepted": true} {
			d, owner, borrower, bookCopy := seed(t)
			created, err := d.handler.createLoanRequest(fakeAuthedCtx(t, borrower.ID, "user"), newCreateLoanRequestInput(bookCopy.ID))
			require.NoError(t, err)

			in := &updateLoanRequestInput{ID: created.Body.ID}
			in.Body.Status = status
			out, err := d.handler.updateLoanRequest(fakeAuthedCtx(t, owner.ID, "user"), in)

			require.NoError(t, err)
			if revealed {
				assert.Equal(t, "222", out.Body.Borrower.Phone)
			} else {
				assertHidden(t, out.Body.Borrower)
			}
		}
	})
}

func TestTransferCopyDoesNotExposeNewOwnersContacts(t *testing.T) {
	copies := repotest.NewCopyRepository()
	users := repotest.NewUserRepository()
	h := NewCopyHandler(copies, users, repotest.NewNotificationRepository(), repotest.NewWaitlistRepository(),
		repotest.NewAdminRepository(), repotest.NewBookRepository(), repotest.NewWishlistRequestRepository(), "", nil, nil)
	target := &models.User{Name: "Target", Email: "target@example.com", Phone: "333"}
	require.NoError(t, users.Create(target))
	bookCopy := &models.Copy{OwnerID: target.ID + 1, Owner: *target, Status: "available"}
	require.NoError(t, copies.Create(bookCopy))

	in := &transferCopyInput{ID: bookCopy.ID}
	in.Body.Email = target.Email
	out, err := h.transferCopy(fakeAuthedCtx(t, target.ID+1, "user"), in)

	require.NoError(t, err)
	assert.Equal(t, "Target", out.Body.Owner.Name)
	assert.Empty(t, out.Body.Owner.Email)
	assert.Empty(t, out.Body.Owner.Phone)
}
