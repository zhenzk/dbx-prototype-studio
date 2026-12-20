package main

import (
	"crypto/aes"
	"crypto/cipher"
	"crypto/ecdh"
	"crypto/rand"
	"crypto/sha256"
	"encoding/json"
	"strings"
)

// A different recipient key per sidecar process. The host may log RPC arguments.
var recipient, keyError = ecdh.P256().GenerateKey(rand.Reader)

type sealedSettings struct {
	Public, Nonce, Data []byte
}

func (s *sealedSettings) open() settings {
	bad := settings{disabled: "会话已失效，请重新填写模型设置。"}
	if keyError != nil || len(s.Nonce) != 12 || len(s.Data) > 16384 {
		return bad
	}
	pub, err := ecdh.P256().NewPublicKey(s.Public)
	if err != nil {
		return bad
	}
	shared, err := recipient.ECDH(pub)
	if err != nil {
		return bad
	}
	key := sha256.Sum256(shared)
	block, err := aes.NewCipher(key[:])
	if err != nil {
		return bad
	}
	g, err := cipher.NewGCM(block)
	if err != nil {
		return bad
	}
	raw, err := g.Open(nil, s.Nonce, s.Data, nil)
	if err != nil {
		return bad
	}
	defer clear(raw)
	var v struct{ Base, Model, Key string }
	if json.Unmarshal(raw, &v) != nil || len(v.Key) > 4096 || strings.ContainsAny(v.Key, "\r\n") {
		return bad
	}
	return configure(v.Base, v.Model, v.Key)
}

func describe(c settings) map[string]any {
	return map[string]any{"enabled": c.disabled == "", "message": c.disabled, "endpoint": c.endpoint, "model": c.model, "loopback": c.local, "mock": c.mock}
}
