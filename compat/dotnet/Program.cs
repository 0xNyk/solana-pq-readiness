// Reads each saved transaction with Solnet, then writes it back.
using System.Text.Json;
using System.Text.Json.Nodes;
using Solnet.Rpc.Models;

JsonNode Load(string name) => JsonNode.Parse(File.ReadAllText(Path.Combine("..", name)))!;
void Print(JsonObject row) => Console.WriteLine(row.ToJsonString());
// V0 and V1 have their own class. Transaction.Deserialize only finds it for V0, and Serialize is not virtual.
Transaction Read(byte[] wire) => wire[0] == 0x81 ? VersionedTransaction.Deserialize(wire) : Transaction.Deserialize(wire);
byte[] Write(Transaction tx) => tx is VersionedTransaction v ? v.Serialize() : tx.Serialize();
string First(Exception e) => e.Message.Split('\n')[0].Trim();

foreach (var item in Load("wires.json").AsArray())
{
    var wire = Convert.FromBase64String((string)item!["wire"]!);
    var (result, error) = ("ok", "");
    try
    {
        var tx = Read(wire);
        try { if (!Write(tx).AsSpan().SequenceEqual(wire)) result = "different bytes"; }
        catch (Exception e) { (result, error) = ("read only", First(e)); }
    }
    catch (Exception e) { (result, error) = ("cannot read", First(e)); }
    Print(new() { ["sdk"] = "Solnet", ["version"] = "10.0.0", ["transaction"] = (string)item["transaction"]!, ["result"] = result, ["error"] = error });
}
foreach (var item in Load("invalid.json")["vectors"]!.AsArray())
{
    var wire = Convert.FromBase64String((string)item!["wire"]!);
    var (step, error) = ("read", "");
    try
    {
        var tx = Read(wire);
        step = "write";
        step = Write(tx).AsSpan().SequenceEqual(wire) ? "nothing" : "changed";
    }
    catch (Exception e) { error = First(e); }
    Print(new() { ["sdk"] = "Solnet", ["version"] = "10.0.0", ["format"] = (string)item["format"]!, ["vector"] = (string)item["name"]!, ["refused_by"] = step, ["error"] = error });
}
