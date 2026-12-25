"""Turn the clean CSV files into dashboard/data.js, which index.html loads.

Run this from anywhere after changing a file in data/clean:
    python scripts/build_dashboard_data.py
"""
import csv
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CLEAN = ROOT / "data" / "clean"


def rows(name):
    with open(CLEAN / name, encoding="utf-8-sig", newline="") as f:
        return list(csv.DictReader(f))


def number(text):
    """Blank means 'not reported', so keep it as None and never as 0."""
    return int(float(text)) if text.strip() else None


def main():
    states = {}
    for file, column in (("state_accidents_clean.csv", "accidents"),
                         ("state_killed_clean.csv", "killed")):
        for r in rows(file):
            entry = states.setdefault(r["state_ut"], {"accidents": {}, "killed": {}})
            entry[column][r["year"]] = number(r[column])

    times = [{"slot": r["time_slot"], "year": int(r["year"]),
              "accidents": number(r["accidents"]), "period": r["period"]}
             for r in rows("time_of_day_clean.csv")]

    cities = [{k: (v if k == "city" else number(v))
               for k, v in r.items() if k != "fatality_rate_2023"}
              for r in rows("city_clean.csv")]

    years = sorted({int(y) for s in states.values() for y in s["accidents"]})
    for y in years:
        by_state = sum(s["accidents"][str(y)] or 0 for s in states.values())
        by_time = sum(t["accidents"] for t in times if t["year"] == y)
        killed = sum(s["killed"][str(y)] or 0 for s in states.values())
        flag = "" if by_state == by_time else "  <- state and time totals differ"
        print(f"{y}: {by_state:,} accidents, {killed:,} deaths, {by_time:,} by time{flag}")

    data = {"years": years, "states": states, "times": times, "cities": cities}
    out = ROOT / "dashboard" / "data.js"
    out.parent.mkdir(exist_ok=True)
    out.write_text("// Made by scripts/build_dashboard_data.py. Do not edit by hand.\n"
                   "const DATA = " + json.dumps(data, ensure_ascii=False, indent=0) + ";\n",
                   encoding="utf-8")
    print(f"Wrote {out.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
