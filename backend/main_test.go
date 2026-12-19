package main

import (
	"context"
	"encoding/json"
	sdk "github.com/t8y2/dbx/plugins/sdk/go/dbx-plugin-sdk"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"testing"
	"time"
)

func TestConfig(t *testing.T) {
	for _, base := range []string{"", "file:///test", "http://example.invalid/v1", "https://example.invalid/v1?q=1", "https://example.invalid/#x"} {
		if configure(base, "test", "").disabled == "" {
			t.Fatal("bad config accepted")
		}
	}
	for _, base := range []string{"http://127.0.0.1:1234/v1", "http://[::1]:1234/v1", "https://example.invalid/v1/"} {
		c := configure(base, "m", "")
		if c.disabled != "" || !strings.HasSuffix(c.endpoint, "/v1/chat/completions") {
			t.Fatal("bad endpoint")
		}
	}
}
func TestChat(t *testing.T) {
	for _, tc := range []struct {
		mode string
		ok   bool
	}{
		{"raw", true}, {"fenced", true}, {"bad", false}, {"oversized", false}, {"redirect", false}, {"failure", false}, {"length", false}, {"cancel", false},
	} {
		t.Run(tc.mode, func(t *testing.T) {
			handler := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
				if r.Method != "POST" || r.URL.Path != "/v1/chat/completions" || r.Header.Get("Authorization") != "" {
					t.Error("wrong model request")
				}
				var body struct {
					Model    string
					Stream   bool
					Messages []struct{ Role, Content string }
				}
				if json.NewDecoder(r.Body).Decode(&body) != nil || body.Model != "studio-mock" || body.Stream || len(body.Messages) != 2 || body.Messages[0].Role != "system" || body.Messages[1].Content != "虚构的图书目录" {
					t.Error("unexpected body")
				}
				out := "{\"version\":1}"
				switch tc.mode {
				case "fenced":
					out = strings.Repeat(string(rune(96)), 3) + "json\n" + out + "\n" + strings.Repeat(string(rune(96)), 3)
				case "bad":
					out = "invalid"
				case "oversized":
					out = strings.Repeat("z", 520*1024)
				case "redirect":
					http.Redirect(w, r, "/unexpected", 302)
					return
				case "failure":
					http.Error(w, "do-not-reflect", 429)
					return
				case "cancel":
					time.Sleep(50 * time.Millisecond)
				}
				json.NewEncoder(w).Encode(map[string]any{"choices": []any{map[string]any{"message": map[string]string{"content": out}, "finish_reason": tc.mode}}})
			})
			server := httptest.NewServer(handler)
			defer server.Close()
			c := configure(server.URL+"/v1", "studio-mock", "")
			ctx, cancel := context.WithCancel(context.Background())
			defer cancel()
			if tc.mode == "cancel" {
				cancel()
			}
			response, err := c.generate(ctx, "虚构的图书目录")
			if (err == nil) != tc.ok || (err != nil && strings.Contains(err.Message, "do-not-reflect")) {
				t.Fatal(err)
			}
			if tc.ok {
				data, _ := json.Marshal(response)
				if string(data) != "{\"project\":{\"version\":1}}" {
					t.Fatal("bad shape")
				}
			}
		})
	}
}
func TestNoImplicitSend(t *testing.T) {
	p := plugin{cfg: configure("http://127.0.0.1:1/v1", "studio-mock", "")}
	for _, body := range []string{"{}", "{\"id\":\"a\",\"brief\":\"样例\"}", "{\"id\":\"b\",\"confirmed\":true}"} {
		_, e := p.Handle(sdk.RequestContext{}, "studio/generate", json.RawMessage(body), nil)
		if e == nil || strings.Contains(e.Message, "连接") {
			t.Fatal("expected validation error")
		}
	}
}
func TestExport(t *testing.T) {
	t.Setenv("DBX_PROTOTYPE_EXPORT_DIR", t.TempDir())
	var previous string
	for _, kind := range []string{"json", "html", "html", "../no"} {
		params, _ := json.Marshal(map[string]any{"kind": kind, "project": map[string]string{"title": "</script><b>演示</b>"}})
		ret, e := exportFile(params)
		if kind == "../no" {
			if e == nil {
				t.Fatal("bad kind")
			}
			continue
		}
		if e != nil {
			t.Fatal(e)
		}
		path := ret.(map[string]any)["path"].(string)
		b, err := os.ReadFile(path)
		if err != nil || previous == path || strings.Contains(string(b), "</script><b>") || strings.Contains(string(b), "__STUDIO_DATA__") || !strings.Contains(string(b), "演示") {
			t.Fatal("unsafe export")
		}
		previous = path
	}
}
