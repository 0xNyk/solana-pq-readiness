import struct
import unittest

import mainnet


def program(version, code, extra=b""):
    header = bytearray(64)
    header[:4] = b"\x7fELF"
    struct.pack_into("<Q", header, 32, 64)
    struct.pack_into("<I", header, 48, version)
    struct.pack_into("<H", header, 56, 1)
    segment = struct.pack("<IIQQQQQQ", 1, 1, 120, 0, 0, len(code), len(code), 0)
    return bytes(header) + segment + code + extra


def syscall(name, opcode=0x85):
    return bytes([opcode, 0, 0, 0]) + mainnet.murmur3(name.encode()).to_bytes(4, "little")


class BytecodeTest(unittest.TestCase):
    def test_hash_matches_the_runtime(self):
        self.assertEqual(mainnet.murmur3(b"abort"), 0xB6FC1A11)
        self.assertEqual(mainnet.murmur3(b"sol_panic_"), 0x686093BB)

    def test_reads_system_calls_from_both_formats(self):
        old = program(0, b"", b"\0sol_log_\0sol_secp256k1_recover\0")
        new = program(3, syscall("sol_log_") + syscall("sol_secp256k1_recover"))
        other = program(3, syscall("sol_secp256k1_recover", 0x95))
        for elf, version in ((old, 0), (new, 3), (other, 3)):
            found = mainnet.read_bytecode(elf)
            self.assertEqual((found["sbpf_version"], found["classical_crypto"]), (version, ["secp256k1"]))
            self.assertFalse(found["reads_instructions"])

    def test_finds_an_address_split_over_loads(self):
        raw = mainnet.unbase58(mainnet.INSTRUCTIONS)
        loads = b"".join(
            bytes([0x18, 1, 0, 0]) + raw[i:i + 4] + bytes(4) + raw[i + 4:i + 8] for i in range(0, 32, 8))
        self.assertTrue(mainnet.carries(loads, mainnet.INSTRUCTIONS))
        self.assertTrue(mainnet.carries(raw, mainnet.INSTRUCTIONS))
        self.assertFalse(mainnet.carries(loads[:48], mainnet.INSTRUCTIONS))

    def test_fails_closed_when_nothing_is_recognized(self):
        with self.assertRaises(SystemExit):
            mainnet.read_bytecode(program(3, bytes(64)))


if __name__ == "__main__":
    unittest.main()
