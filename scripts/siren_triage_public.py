#!/usr/bin/env python3
"""Turn a private Siren triage read-out into the public, privacy-safe snapshot.

Input (stdin, never committed): {"day": "YYYY-MM-DD", "counts": {...}} read at least
24h after the window ends. Output: src/data/siren-triage-public.json with ranges only,
following re8ch/service-backend contracts/public-evidence-privacy (no names, day
buckets, ranges, cohorts under 5 suppressed).
"""
import datetime, json, sys

EDGES = [5, 10, 25, 50, 100, 500, 1000, 5000, 10000, 50000]
KEYS = ("restarts", "looping", "flappy_nodes", "nodes", "targets_down", "targets",
        "firing_rules", "always_on")


def band(n):
    n = int(n)
    if n < EDGES[0]:
        return "<5"
    for lo, hi in zip(EDGES, EDGES[1:]):
        if n < hi:
            return f"{lo}-{hi - 1}"
    return f"≥{EDGES[-1]}"


def share(part, whole):
    if int(part) < EDGES[0] or not int(whole):
        return "suppressed"
    lo = min(int(10 * int(part) / int(whole)) * 10, 90)
    return f"{lo}-{lo + 10}%"


def main():
    raw = json.load(sys.stdin)
    day = datetime.date.fromisoformat(raw["day"])
    if (datetime.date.today() - day).days < 1:
        sys.exit("window must end at least 24h ago")
    c = {k: int(raw["counts"][k]) for k in KEYS}
    out = {
        "note": "Privacy-safe ranges; see re8ch/service-backend contracts/public-evidence-privacy.",
        "day": day.isoformat(),
        "bands": {k: band(c[k]) for k in KEYS},
        "shares": {
            "targets_down": share(c["targets_down"], c["targets"]),
            "always_on": share(c["always_on"], c["firing_rules"]),
        },
        "fullVersion": "https://ops-lens.tools.re8ch.com/siren",
    }
    json.dump(out, sys.stdout, ensure_ascii=False, indent=2)
    print()


if __name__ == "__main__":
    main()
