// The solana-go build that Firehose Solana locks.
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
		row, _ := json.Marshal(map[string]string{"carrier": "go-firehose", "sdk": "solana-go", "version": "1.23.1-0.20260904133908-937b5507386a", "transaction": it.Transaction, "result": result, "error": message})
		fmt.Println(string(row))
	}
}
