// Chainlink's Solana service decodes the transactions it simulates and submits with this call.
package main

import (
	"bytes"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"os"

	solana "github.com/gagliardetto/solana-go"
)

func probe(wire string) (string, string) {
	tx, err := solana.TransactionFromBase64(wire)
	if err != nil {
		return "cannot read", err.Error()
	}
	out, err := tx.MarshalBinary()
	if err != nil {
		return "read only", err.Error()
	}
	raw, err := base64.StdEncoding.DecodeString(wire)
	if err != nil {
		panic(err)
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
		row, _ := json.Marshal(map[string]string{"project": "smartcontractkit/chainlink-solana", "sdk": "solana-go", "version": "1.24.0", "transaction": it.Transaction, "result": result, "error": message})
		fmt.Println(string(row))
	}
}
