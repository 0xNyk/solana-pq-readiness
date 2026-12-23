import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.nio.file.Path;
import java.util.Arrays;
import java.util.Base64;

/// Reads each saved transaction with sava or Solana Mobile's web3-solana, then writes it back.
public class Probe {
  interface Sdk {
    Object read(byte[] wire) throws Exception;

    /// Returns the limit the SDK reports as broken, or null.
    default String check(Object tx) {
      return null;
    }

    byte[] write(Object tx) throws Exception;
  }

  static class Sava implements Sdk {
    public Object read(final byte[] wire) {
      final var tx = software.sava.core.tx.TransactionSkeleton.deserializeSkeleton(wire);
      // Parsing is lazy, so also read what a caller would look at.
      tx.id();
      tx.blockHash();
      tx.feePayer();
      if (tx.version() == 0) tx.parseInstructionsWithoutTableAccounts();
      else tx.parseInstructions(tx.parseAccounts());
      return tx;
    }

    public String check(final Object skeleton) {
      final var parsed = (software.sava.core.tx.TransactionSkeleton) skeleton;
      if (parsed.version() == 0) return null;
      final var tx = parsed.createTransaction(Arrays.asList(parsed.parseInstructions(parsed.parseAccounts())));
      return tx.exceedsSizeLimit() ? "exceedsSizeLimit"
          : tx.exceedsAccountLimit() ? "exceedsAccountLimit"
          : tx.exceedsInstructionLimit() ? "exceedsInstructionLimit"
          : tx.exceedsSignatureLimit() ? "exceedsSignatureLimit" : null;
    }

    public byte[] write(final Object tx) {
      return ((software.sava.core.tx.TransactionSkeleton) tx).data();
    }
  }

  static class Mobile implements Sdk {
    public Object read(final byte[] wire) {
      return com.solana.transaction.Transaction.Companion.from(wire);
    }

    public byte[] write(final Object tx) {
      return ((com.solana.transaction.Transaction) tx).serialize();
    }
  }

  static String message(final Throwable e) {
    final var text = e.getMessage() == null ? e.getClass().getSimpleName() : e.getMessage();
    return text.lines().findFirst().orElse("");
  }

  public static void main(final String[] args) throws Exception {
    final var json = new ObjectMapper();
    final Sdk sdk = args[0].equals("sava") ? new Sava() : new Mobile();
    for (final JsonNode item : json.readTree(Path.of("..", "wires.json").toFile())) {
      final byte[] wire = Base64.getDecoder().decode(item.get("wire").asText());
      String result = "cannot read", error = "";
      try {
        final var tx = sdk.read(wire);
        result = "read only";
        result = Arrays.equals(sdk.write(tx), wire) ? "ok" : "different bytes";
      } catch (final Throwable e) {
        error = message(e);
      }
      System.out.println(json.createObjectNode().put("sdk", args[0]).put("version", args[1])
          .put("transaction", item.get("transaction").asText()).put("result", result).put("error", error));
    }
    for (final JsonNode item : json.readTree(Path.of("..", "invalid.json").toFile()).get("vectors")) {
      final byte[] wire = Base64.getDecoder().decode(item.get("wire").asText());
      String step = "read", error = "";
      try {
        final var tx = sdk.read(wire);
        step = "check";
        final var broken = sdk.check(tx);
        if (broken != null) throw new IllegalStateException(broken);
        step = "write";
        step = Arrays.equals(sdk.write(tx), wire) ? "nothing" : "changed";
      } catch (final Throwable e) {
        error = message(e);
      }
      System.out.println(json.createObjectNode().put("sdk", args[0]).put("version", args[1])
          .put("format", item.get("format").asText()).put("vector", item.get("name").asText())
          .put("refused_by", step).put("error", error));
    }
  }
}
