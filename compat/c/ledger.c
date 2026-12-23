// Reads "name<TAB>hex" lines, where hex is a message without signatures, because that is all a Ledger sees.
// Follows handle_sign_message.c: version, header, then the instructions the device can show in full.
#include <stdio.h>
#include <string.h>

#include "sol/message.h"
#include "sol/parser.h"
#include "sol/print_config.h"
#include "sol/transaction_summary.h"

static const char *judge(const uint8_t *message, size_t length) {
    Parser parser = {message, length};
    PrintConfig config = {.expert_mode = true};
    if (message_has_unsupported_version(message, length)) return "refused\tunsupported version";
    if (parse_message_header(&parser, &config.header) != 0) return "refused\tinvalid message header";
    // The app looks for its own key among the signers (scan_header_for_signer in utils.c). Without one it stops here.
    if (config.header.pubkeys_header.num_required_signatures == 0) return "refused\tno signers";
    config.signer_pubkey = &config.header.pubkeys[0];
    transaction_summary_reset();
    if (process_message_body(parser.buffer, parser.buffer_length, &config) != 0)
        return "blind\tcannot show the instructions";
    return "accepted\t";
}

int main(void) {
    static char line[65536];
    static uint8_t message[32768];
    while (fgets(line, sizeof line, stdin)) {
        char *hex = strchr(line, '\t') + 1;
        size_t n = strcspn(hex, "\n") / 2;
        for (size_t i = 0; i < n; i++) {
            unsigned b;
            sscanf(hex + 2 * i, "%2x", &b);
            message[i] = (uint8_t) b;
        }
        printf("%.*s\t%s\n", (int) (hex - line - 1), line, judge(message, n));
    }
    return 0;
}
