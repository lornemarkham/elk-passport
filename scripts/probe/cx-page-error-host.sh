#!/usr/bin/env bash
# Before opening a Passport mission for a customer-journey `cx.page-error`
# ("Page crashed" in headless Chromium), check the host first. Five missions
# (1388, 1391, 1392, 1396, 1404) traced that finding to Metatron's /tmp quota:
# the lodge-quality units run Chromium with TMPDIR unset, its profile and shm
# land in the 15 GB tmpfs, and when the user's quota fills the browser dies
# with a kernel `trap int3 ... chrome-headless-shell`. Passport pages were fine.
#
# Read-only: systemctl show, journalctl -k, df, du and a JSON read. Run it on
# Metatron, where the robot runs.
#
#   scripts/probe/cx-page-error-host.sh [since="-2 days"] [QA-id ...]
#
# `since` is a journalctl --since expression for the window the finding was
# seen in; the QA ids (with or without the QA- prefix) are looked up in the
# robot's findings store.
set -u

since="${1:--2 days}"
shift || true
units=(lodge-quality@customer-journey.service lodge-quality@gohaveaday-live.service lodge-quality-cycle.service)
store="$HOME/.local/share/lodge-quality/customer-journey/findings.json"

echo "== TMPDIR in the robot's units (want TMPDIR=\$HOME/lodge-tmp) =="
unset_units=0
for u in "${units[@]}"; do
  env_line=$(systemctl --user show "$u" -p Environment 2>/dev/null)
  if [[ "$env_line" == *TMPDIR=* ]]; then
    echo "  $u: ${env_line#Environment=}"
  else
    echo "  $u: TMPDIR unset"
    unset_units=$((unset_units + 1))
  fi
done

echo "== /tmp =="
df -h /tmp | tail -1 | awk '{print "  tmpfs " $2 " size, " $3 " used, " $4 " free (" $5 ")"}'
owned=$(find /tmp -maxdepth 1 -user "$USER" -print0 2>/dev/null | du -sch --files0-from=- 2>/dev/null | tail -1 | cut -f1)
echo "  owned by $USER: ${owned:-unknown} (usrquota is on; the quota, not the size, is the limit)"

echo "== headless Chromium kernel traps since '$since' =="
traps=$(journalctl -k --since "$since" --no-pager 2>/dev/null | grep -c "trap int3.*chrome-headless-shell")
echo "  count: $traps"
journalctl -k --since "$since" --no-pager 2>/dev/null | grep "trap int3.*chrome-headless-shell" | tail -1 | sed 's/^/  last: /'

if [ "$#" -gt 0 ] && [ -f "$store" ]; then
  echo "== findings =="
  python3 -I - "$store" "$@" <<'PY'
import json, sys
store, ids = sys.argv[1], [i.removeprefix("QA-") for i in sys.argv[2:]]
data = json.load(open(store))
items = data if isinstance(data, list) else data.get("findings", list(data.values()))
seen = set()
for it in items:
    if isinstance(it, dict) and it.get("id") in ids:
        seen.add(it["id"])
        print(f"  {it['id']}: {it.get('kind')} {it.get('status')} last_seen={it.get('last_seen')} seen={it.get('seen_count')} first={it.get('first_seen')}")
for i in ids:
    if i not in seen:
        print(f"  {i}: not in {store}")
PY
fi

echo "== reading =="
if [ "$traps" -gt 0 ] && [ "$unset_units" -gt 0 ]; then
  echo "  Chromium died on the host inside the window and the units still lack TMPDIR."
  echo "  That is the /tmp-quota crash, not a Passport defect. Hand it to the lodge workspace"
  echo "  (owner of lodge-quality): ~/scratch/m1404/lodge-tmpdir-handoff.md has the two drop-ins."
elif [ "$traps" -gt 0 ]; then
  echo "  Chromium died on the host inside the window although TMPDIR is set: a new host"
  echo "  cause. Look at the run's evidence before opening a Passport mission."
else
  echo "  No Chromium trap on the host in the window. If the finding is still open, it may"
  echo "  be a real page error: reproduce it against production before deciding."
fi
