#!/usr/bin/env python3
"""
Extract tip strings from OpenCode's tips.tsx source file.

Fetches the latest tips.tsx from the OpenCode GitHub repo (dev branch),
parses out the TIPS array line-by-line, strips formatting tags, and
outputs clean tip strings as JSON.

Usage:
  python3 scripts/extract-tips.py                    # fetch from GitHub
  python3 scripts/extract-tips.py --file tips.tsx    # parse local file
  python3 scripts/extract-tips.py --output raw.json  # write to file
"""

import argparse
import json
import re
import sys
import urllib.request

TIPS_URL = "https://raw.githubusercontent.com/anomalyco/opencode/dev/packages/opencode/src/cli/cmd/tui/component/tips.tsx"


def fetch_source(url: str) -> str:
    """Fetch tips.tsx content from GitHub."""
    req = urllib.request.Request(url, headers={"User-Agent": "opencode-tips-sync/1.0"})
    with urllib.request.urlopen(req, timeout=30) as resp:
        return resp.read().decode("utf-8")


def read_file(path: str) -> str:
    """Read tips.tsx from a local file."""
    with open(path, "r", encoding="utf-8") as f:
        return f.read()


def extract_tips(source: str) -> list[str]:
    """
    Extract tip strings from the TIPS array in tips.tsx.

    Strategy: find the TIPS array, then process line-by-line.
    Each tip is a quoted string on its own line (or a variable reference
    like `themeTip` which we skip).
    """
    lines = source.split("\n")
    in_array = False
    tips = []

    for line in lines:
        stripped = line.strip()

        # Detect start of TIPS array
        if re.match(r"const\s+TIPS\s*=\s*\[", stripped):
            in_array = True
            # Check if the opening line also has a tip
            if stripped.endswith("["):
                continue
            # Otherwise fall through to process it

        if not in_array:
            continue

        # Detect end of array
        if stripped == "]" or stripped == "];":
            break

        # Skip empty lines and comments
        if not stripped or stripped.startswith("//"):
            continue

        # Skip variable references (like `themeTip`)
        # These are bare identifiers without quotes
        bare = stripped.rstrip(",").strip()
        if (
            bare
            and not bare.startswith('"')
            and not bare.startswith("'")
            and not bare.startswith("`")
        ):
            continue

        # Extract the string content from a quoted line
        # Match: "...", '...', or `...` (possibly with trailing comma)
        match = re.match(r"""^(['"`])(.*)\1,?\s*$""", stripped, re.DOTALL)
        if match:
            raw = match.group(2)
            cleaned = clean_tip(raw)
            if cleaned and len(cleaned) > 20:  # Real tips are >20 chars
                tips.append(cleaned)

    return tips


def clean_tip(raw: str) -> str:
    """Remove {highlight}...{/highlight} tags and normalize whitespace."""
    cleaned = re.sub(r"\{/?highlight\}", "", raw)
    cleaned = re.sub(r"\s+", " ", cleaned).strip()
    return cleaned


def main():
    parser = argparse.ArgumentParser(description="Extract tips from OpenCode tips.tsx")
    parser.add_argument("--file", "-f", help="Path to local tips.tsx file")
    parser.add_argument("--output", "-o", help="Output file path (default: stdout)")
    parser.add_argument("--url", default=TIPS_URL, help="URL to fetch tips.tsx from")
    args = parser.parse_args()

    if args.file:
        print(f"Reading from {args.file}...", file=sys.stderr)
        source = read_file(args.file)
    else:
        print(f"Fetching from {args.url}...", file=sys.stderr)
        source = fetch_source(args.url)

    tips = extract_tips(source)
    print(f"Extracted {len(tips)} tips", file=sys.stderr)

    result = {"count": len(tips), "tips": tips}
    output = json.dumps(result, indent=2, ensure_ascii=False)

    if args.output:
        with open(args.output, "w", encoding="utf-8") as f:
            f.write(output + "\n")
        print(f"Written to {args.output}", file=sys.stderr)
    else:
        print(output)


if __name__ == "__main__":
    main()
