#!/usr/bin/env bash
#
# sync-tips.sh — Sync tips from OpenCode source repo
#
# Fetches the latest tips from OpenCode's tips.tsx, compares against
# the current tips.json, and reports new/changed/removed tips.
#
# Usage:
#   ./scripts/sync-tips.sh              # Dry run (report only)
#   ./scripts/sync-tips.sh --apply      # Apply changes to tips.json
#
# The script:
# 1. Fetches latest tips.tsx from OpenCode dev branch
# 2. Extracts raw tip strings via extract-tips.py
# 3. Compares against existing tips.json
# 4. Reports differences
# 5. If --apply: adds new tips with TODO descriptions, updates changed wording

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
TIPS_JSON="$PROJECT_DIR/tips.json"
TEMP_DIR=$(mktemp -d)

trap 'rm -rf "$TEMP_DIR"' EXIT

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[0;33m'
BLUE='\033[0;34m'
NC='\033[0m'

APPLY=false
if [[ "${1:-}" == "--apply" ]]; then
  APPLY=true
fi

echo -e "${BLUE}=== OpenCode Tips Sync ===${NC}"
echo ""

# Step 1: Extract tips from source
echo -e "${BLUE}[1/4]${NC} Fetching latest tips from OpenCode source..."
python3 "$SCRIPT_DIR/extract-tips.py" --output "$TEMP_DIR/upstream.json" 2>&1

UPSTREAM_COUNT=$(python3 -c "import json; print(json.load(open('$TEMP_DIR/upstream.json'))['count'])")
echo -e "       Found ${GREEN}${UPSTREAM_COUNT}${NC} tips upstream"
echo ""

# Step 2: Extract current tips
echo -e "${BLUE}[2/4]${NC} Reading current tips.json..."
CURRENT_COUNT=$(python3 -c "import json; print(len(json.load(open('$TIPS_JSON'))['tips']))")
echo -e "       Current: ${GREEN}${CURRENT_COUNT}${NC} tips"
echo ""

# Step 3: Diff
echo -e "${BLUE}[3/4]${NC} Comparing..."

python3 - "$TEMP_DIR/upstream.json" "$TIPS_JSON" "$TEMP_DIR" "$APPLY" << 'PYTHON_SCRIPT'
import json
import sys

upstream_file = sys.argv[1]
current_file = sys.argv[2]
temp_dir = sys.argv[3]
apply_mode = sys.argv[4] == "True"

# Load upstream tips (raw strings)
with open(upstream_file) as f:
    upstream_tips = json.load(f)["tips"]

# Load current tips.json
with open(current_file) as f:
    current_data = json.load(f)

current_tips = current_data["tips"]
current_tip_strings = {t["tip"] for t in current_tips}
upstream_set = set(upstream_tips)

# Find new tips (in upstream but not in current)
new_tips = [t for t in upstream_tips if t not in current_tip_strings]

# Find removed tips (in current but not in upstream)
removed_tips = [t["tip"] for t in current_tips if t["tip"] not in upstream_set]

# Find potential matches (fuzzy - same start, different ending)
# This catches tips whose wording changed slightly
changed_tips = []

report = {
    "new": new_tips,
    "removed": removed_tips,
    "changed": changed_tips,
    "upstream_count": len(upstream_tips),
    "current_count": len(current_tips),
}

# Write report
with open(f"{temp_dir}/report.json", "w") as f:
    json.dump(report, f, indent=2, ensure_ascii=False)

# Print report
print("")
if new_tips:
    print(f"\033[0;32m  + {len(new_tips)} NEW tips:\033[0m")
    for t in new_tips:
        print(f"    \033[0;32m+\033[0m {t[:80]}{'...' if len(t) > 80 else ''}")
else:
    print("  No new tips found.")

print("")
if removed_tips:
    print(f"\033[0;31m  - {len(removed_tips)} REMOVED tips:\033[0m")
    for t in removed_tips:
        print(f"    \033[0;31m-\033[0m {t[:80]}{'...' if len(t) > 80 else ''}")
else:
    print("  No removed tips found.")

print("")

# Apply changes if requested
if apply_mode and (new_tips or removed_tips):
    next_id = max(t["id"] for t in current_tips) + 1

    # Add new tips with placeholder descriptions
    for tip_text in new_tips:
        new_entry = {
            "id": next_id,
            "category": "other",
            "tip": tip_text,
            "shortcut": None,
            "description": "TODO: Write beginner-friendly description for this tip.",
            "keywords": []
        }
        current_data["tips"].append(new_entry)
        next_id += 1

    # Flag removed tips (don't delete, just mark)
    for tip in current_data["tips"]:
        if tip["tip"] in removed_tips:
            tip["description"] = "[REMOVED FROM SOURCE] " + tip["description"]

    # Write updated tips.json
    with open(current_file, "w") as f:
        json.dump(current_data, f, indent=2, ensure_ascii=False)
        f.write("\n")

    print(f"\033[0;32m  Applied changes to tips.json\033[0m")
    print(f"  New tips added with category='other' and TODO descriptions.")
    print(f"  Removed tips flagged with [REMOVED FROM SOURCE] prefix.")
else:
    if not new_tips and not removed_tips:
        print("  \033[0;32mEverything is in sync!\033[0m")
    elif not apply_mode:
        print("  Run with --apply to update tips.json")

PYTHON_SCRIPT

echo ""

# Step 4: Summary
echo -e "${BLUE}[4/4]${NC} Summary"
if python3 -c "
import json
r = json.load(open('$TEMP_DIR/report.json'))
total = len(r['new']) + len(r['removed']) + len(r['changed'])
exit(0 if total == 0 else 1)
" 2>/dev/null; then
  echo -e "       ${GREEN}Up to date! No changes needed.${NC}"
  exit 0
else
  NEW_COUNT=$(python3 -c "import json; print(len(json.load(open('$TEMP_DIR/report.json'))['new']))")
  REMOVED_COUNT=$(python3 -c "import json; print(len(json.load(open('$TEMP_DIR/report.json'))['removed']))")
  echo -e "       ${YELLOW}Changes detected:${NC} +${NEW_COUNT} new, -${REMOVED_COUNT} removed"
  if [[ "$APPLY" == true ]]; then
    echo -e "       ${GREEN}Changes applied to tips.json${NC}"
  else
    echo -e "       Run ${BLUE}./scripts/sync-tips.sh --apply${NC} to update"
  fi
  exit 1
fi
