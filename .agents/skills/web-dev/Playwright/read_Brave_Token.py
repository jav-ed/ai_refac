#!/usr/bin/env python3
"""Copy the Playwright extension's token out of the owner's Brave into an owner-only file, without printing it.

The extension (id mmlmfjhmonkocbjadbfplnigmagldckm, checked on version 0.6.0) keeps its token in its own
localStorage under the key "auth-token"; Brave writes extension localStorage into the profile's
"Local Storage/leveldb" folder. The script reads those files read-only, so Brave may keep running.

Usage: python3 -I read_Brave_Token.py <output file> [<Brave profile folder>]
Prints only how many copies were found and their length. Exits 1 when no token or more than one is found:
then ask the owner for the token (the extension's own page shows it) instead of guessing.
"""

import glob
import os
import re
import sys

Extension_Id = b"mmlmfjhmonkocbjadbfplnigmagldckm"
# Chromium stores a localStorage key as <origin>\x00\x01<key>; the value follows a one-byte encoding marker.
Key_Pattern = re.escape(Extension_Id) + rb"\x00\x01auth-token"
Token_Pattern = rb"[A-Za-z0-9_\-]{20,}"


def main() -> int:
    if len(sys.argv) not in (2, 3):
        print("Usage: python3 -I read_Brave_Token.py <output file> [<Brave profile folder>]", file=sys.stderr)
        return 2
    output = sys.argv[1]
    profile = sys.argv[2] if len(sys.argv) == 3 else os.path.expanduser("~/.config/BraveSoftware/Brave-Browser/Default")
    storage = os.path.join(profile, "Local Storage", "leveldb")
    if not os.path.isdir(storage):
        print(f"No Local Storage folder at {storage}: is this the Brave profile the extension is installed in?", file=sys.stderr)
        return 1

    found: set[bytes] = set()
    for path in glob.glob(os.path.join(storage, "*.ldb")) + glob.glob(os.path.join(storage, "*.log")):
        data = open(path, "rb").read()
        for match in re.finditer(Key_Pattern, data):
            value = re.search(Token_Pattern, data[match.end() : match.end() + 200])
            if value:
                found.add(value.group(0))

    if len(found) != 1:
        # None: the block may be compressed, or the extension never made a token. Several: an old one survives
        # until Brave compacts its files. Either way the right token is not certain.
        print(f"Found {len(found)} different tokens; expected exactly one. Ask the owner for the token.", file=sys.stderr)
        return 1

    token = found.pop()
    descriptor = os.open(output, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    os.write(descriptor, token)
    os.close(descriptor)
    print(f"One token found ({len(token)} characters), written to {output} (owner-only).")
    return 0


if __name__ == "__main__":
    sys.exit(main())
