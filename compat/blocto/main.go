// OKX's Go wallet SDK decodes raw transactions with this library.
package main

import (
	"bytes"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"os"

	"github.com/blocto/solana-go-sdk/types"
)

func probe(wire string) (string, string) {
	raw, err := base64.StdEncoding.DecodeString(wire)
	if err != nil {
		panic(err)
	}
	tx, err := types.TransactionDeserialize(raw)
	if err != nil {
		return "cannot read", err.Error()
	}
	out, err := tx.Serialize()
	if err != nil {
		return "cannot read", err.Error()
	}
	if !bytes.Equal(out, raw) {
		return "different bytes", ""
	}
	return "ok", ""
}

func main() {
	raw, err := os.ReadFile("../wires.json")
	if err != nil {
		panic(err)
	}
	var items []struct{ Transaction, Wire string }
	if err := json.Unmarshal(raw, &items); err != nil {
		panic(err)
	}
	for _, it := range items {
		result, message := probe(it.Wire)
		row, _ := json.Marshal(map[string]string{"carrier": "blocto", "sdk": "blocto/solana-go-sdk", "version": "1.27.0", "transaction": it.Transaction, "result": result, "error": message})
		fmt.Println(string(row))
	}
}
