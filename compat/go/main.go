package main

import (
	"bytes"
	"encoding/json"
	"fmt"
	"os"

	solana "github.com/solana-foundation/solana-go/v2"
)

type item struct {
	Transaction string `json:"transaction"`
	Wire        []byte `json:"wire"`
}

func probe(wire []byte) (string, string) {
	tx, err := solana.TransactionFromBytes(wire)
	if err != nil {
		return "cannot read", err.Error()
	}
	out, err := tx.MarshalBinary()
	if err != nil {
		return "read only", err.Error()
	}
	if !bytes.Equal(out, wire) {
		return "different bytes", ""
	}
	return "ok", ""
}

func refuse(wire []byte) (string, string) {
	tx, err := solana.TransactionFromBytes(wire)
	if err != nil {
		return "read", err.Error()
	}
	if err := tx.Sanitize(); err != nil {
		return "check", err.Error()
	}
	out, err := tx.MarshalBinary()
	if err != nil {
		return "write", err.Error()
	}
	if !bytes.Equal(out, wire) {
		return "changed", ""
	}
	return "nothing", ""
}

func build(total int) string {
	var accounts solana.AccountMetaSlice
	for i := 1; i < total-1; i++ {
		accounts = append(accounts, solana.Meta(solana.PublicKeyFromBytes(bytes.Repeat([]byte{byte(i + 1)}, 32))))
	}
	payer := solana.PublicKeyFromBytes(bytes.Repeat([]byte{1}, 32))
	call := solana.NewInstruction(solana.SystemProgramID, accounts, nil)
	tx, err := solana.NewTransaction([]solana.Instruction{call}, solana.Hash{}, solana.TransactionPayer(payer),
		solana.TransactionMessageVersion(solana.MessageVersionV1))
	if err == nil {
		_, err = tx.Message.MarshalBinary()
	}
	if err != nil {
		return "refused: " + err.Error()
	}
	return "built"
}

func main() {
	raw, err := os.ReadFile("../wires.json")
	if err != nil {
		panic(err)
	}
	var items []item
	if err := json.Unmarshal(raw, &items); err != nil {
		panic(err)
	}
	for _, it := range items {
		result, message := probe(it.Wire)
		row, _ := json.Marshal(map[string]string{"sdk": "solana-go", "version": "2.4.0", "transaction": it.Transaction, "result": result, "error": message})
		fmt.Println(string(row))
	}
	raw, err = os.ReadFile("../invalid.json")
	if err != nil {
		panic(err)
	}
	var invalid struct {
		Vectors []struct {
			Name   string `json:"name"`
			Format string `json:"format"`
			Wire   []byte `json:"wire"`
		} `json:"vectors"`
	}
	if err := json.Unmarshal(raw, &invalid); err != nil {
		panic(err)
	}
	for _, v := range invalid.Vectors {
		by, message := refuse(v.Wire)
		row, _ := json.Marshal(map[string]string{"sdk": "solana-go", "version": "2.4.0", "format": v.Format, "vector": v.Name, "refused_by": by, "error": message})
		fmt.Println(string(row))
	}
	row, _ := json.Marshal(map[string]any{"sdk": "solana-go", "version": "2.4.0", "format": "v1", "outcome": map[string]string{"64": build(64), "65": build(65)}})
	fmt.Println(string(row))
}
