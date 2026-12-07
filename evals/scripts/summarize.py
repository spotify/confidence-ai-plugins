#!/usr/bin/env python3
"""Read `braintrust eval --jsonl` output: print a per-skill markdown table, or
with --gate fail when any scorer is below its threshold."""
import json
import re
import sys

THRESHOLD = 90
# LLM-judged, higher run-to-run wobble.
THRESHOLDS = {"Tone": 85}


def summaries(text: str):
    for line in text.splitlines():
        line = line.strip()
        if not line.startswith("{"):
            continue
        try:
            obj = json.loads(line)
        except json.JSONDecodeError:
            continue
        if isinstance(obj.get("scores"), dict):
            yield obj


def skill_name(summary: dict) -> str:
    name = summary.get("experimentName", "")
    m = re.search(r"experimentName=([^\]]+)", name)
    name = m.group(1) if m else name
    return re.sub(r"(?:-full-skill)?(?:-v\d+)?$", "", name)


def gate(rows) -> int:
    fail = 0
    for skill, scores in rows:
        for scorer, s in scores.items():
            pct = s["score"] * 100
            limit = THRESHOLDS.get(scorer, THRESHOLD)
            if pct < limit:
                print(f"::error::{skill}: {scorer} is below {limit}% (got {pct:.1f}%)")
                fail = 1
            if s.get("regressions"):
                # Informational: judge scores wobble run-to-run; the threshold is the gate.
                print(f"::warning::{skill}: {scorer} has {s['regressions']} regressions vs previous experiment")
    return fail


def table(rows) -> None:
    scorers = list(dict.fromkeys(name for _, scores in rows for name in scores))
    print("| Skill | " + " | ".join(scorers) + " |")
    print("|" + "---|" * (len(scorers) + 1))
    for skill, scores in rows:
        cells = []
        for name in scorers:
            s = scores.get(name)
            if s is None:
                cells.append("—")
                continue
            cell = f"{s['score'] * 100:.0f}%"
            diff = (s.get("diff") or 0) * 100
            if abs(diff) >= 1:
                cell += f" {'↑' if diff > 0 else '↓'}{abs(diff):.0f}"
            cells.append(cell)
        print(f"| {skill} | " + " | ".join(cells) + " |")


def main() -> None:
    args = sys.argv[1:]
    check = "--gate" in args
    args = [a for a in args if a != "--gate"]
    text = open(args[0]).read() if args else sys.stdin.read()

    rows = [(skill_name(s), s["scores"]) for s in summaries(text)]
    if not rows:
        print("No eval summaries found in output.")
        sys.exit(1 if check else 0)

    if check:
        sys.exit(gate(rows))

    table(rows)
    urls = [s["experimentUrl"] for s in summaries(text) if s.get("experimentUrl")]
    urls = urls or re.findall(r"https://www\.braintrust\.dev\S+", text)
    if urls:
        print()
        print(f"[View details]({urls[-1]})")


if __name__ == "__main__":
    main()
