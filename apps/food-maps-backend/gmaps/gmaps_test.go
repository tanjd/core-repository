package gmaps

import (
	"context"
	"io"
	"net/http"
	"strings"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

type fakeGoogle struct {
	redirect string
	body     string
	hosts    []string
}

func (f *fakeGoogle) RoundTrip(req *http.Request) (*http.Response, error) {
	f.hosts = append(f.hosts, req.URL.Host)
	res := &http.Response{StatusCode: http.StatusOK, Header: http.Header{}, Request: req}
	body := ""
	switch {
	case req.URL.Host == "maps.app.goo.gl":
		res.StatusCode = http.StatusFound
		res.Header.Set("Location", f.redirect)
	case strings.HasSuffix(req.URL.Path, "/getlist"):
		body = f.body
	}
	res.Body = io.NopCloser(strings.NewReader(body))
	return res, nil
}

const (
	listURL  = "https://www.google.com/maps/@1,2,3z/data=!4m2!11m1!2sabc_-123!3e3"
	goodBody = `)]}'
[[null,null,null,null,"chiangmai-food",null,null,null,[
 [null,[null,null,"x",null,"2 Road, Chiang Mai 50300, Thailand",[null,null,18.79,99.0],["3520190631679126169","-942227252223542726"]],"Duck Noodles"]
]]]`
)

func TestFetch(t *testing.T) {
	list, err := NewClient(&fakeGoogle{redirect: listURL, body: goodBody}).
		Fetch(context.Background(), "https://maps.app.goo.gl/xyz")
	require.NoError(t, err)

	assert.Equal(t, "abc_-123", list.ID)
	assert.Equal(t, "chiangmai-food", list.Title)
	require.Len(t, list.Places, 1)
	assert.Equal(t, Place{
		Name: "Duck Noodles", Address: "2 Road, Chiang Mai 50300, Thailand",
		Lat: 18.79, Lng: 99.0, CID: "0x30da3aba8ee46a99:0xf2ec894e6585fa3a",
	}, list.Places[0])
}

func TestFetchRejectsOtherHosts(t *testing.T) {
	for _, link := range []string{
		"http://maps.app.goo.gl/x", "https://example.com/x", "https://www.google.com.evil.test/x",
		"https://localhost/x", "https://www.google.com:8443/x", "not a link",
	} {
		fake := &fakeGoogle{}
		_, err := NewClient(fake).Fetch(context.Background(), link)
		require.ErrorIs(t, err, ErrInvalidLink, link)
		assert.Empty(t, fake.hosts, link)
	}

	fake := &fakeGoogle{redirect: "https://evil.test/"}
	_, err := NewClient(fake).Fetch(context.Background(), "https://maps.app.goo.gl/x")
	require.ErrorIs(t, err, ErrInvalidLink)
	assert.Equal(t, []string{"maps.app.goo.gl"}, fake.hosts)
}

func TestFetchRejectsChangedFormat(t *testing.T) {
	for _, body := range []string{"<html>", `[[]]`, `[[null,null,null,null,"t",null,null,null,[[null,[],"n"]]]]`} {
		_, err := NewClient(&fakeGoogle{redirect: listURL, body: body}).
			Fetch(context.Background(), "https://maps.app.goo.gl/x")
		require.ErrorIs(t, err, ErrUnexpectedResponse, body)
	}
}
