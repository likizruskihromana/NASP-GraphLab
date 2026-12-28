from pathlib import Path
from datetime import datetime, timezone
import csv, json, argparse
from backend.data import generate
from backend.analysis import benchmark, analyze

ROOT = Path(__file__).resolve().parent


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--repeats", type=int, default=3, choices=range(1, 6))
    parser.add_argument("--seed", type=int, default=42)
    parser.add_argument(
        "--mode", choices=["current", "scale", "popularity", "all"], default="all"
    )
    args = parser.parse_args()
    config = dict(
        scenario="random",
        ips=36,
        accounts=120,
        events=900,
        groups=3,
        groupSize=5,
        overlap=1,
        popularity=0.1,
        background=0.1,
        duration=240,
        seed=args.seed,
    )
    d = generate(config)
    modes = ["current", "scale", "popularity"] if args.mode == "all" else [args.mode]
    runs = {}
    for mode in modes:
        print(f"Mjerenje: {mode}", flush=True)
        runs[mode] = benchmark(
            d["events"],
            d["truth"],
            threshold=0.4,
            repeats=args.repeats,
            seed=args.seed,
            scale=mode == "scale",
            popularity=mode == "popularity",
            maxSeconds=120,
        )
    output = dict(
        createdAt=datetime.now(timezone.utc).isoformat(),
        generator=config,
        config=dict(threshold=0.4, minCommon=2, k=2, minGroup=3, windowSeconds=300),
        runs=runs,
    )
    dest = ROOT / "results"
    dest.mkdir(exist_ok=True)
    suffix = datetime.now().strftime("%Y%m%d-%H%M%S")
    json_path = dest / f"benchmark-{suffix}.json"
    json_path.write_text(
        json.dumps(output, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    rows = [dict(mode=m, **r) for m, b in runs.items() for r in b["results"]]
    if rows:
        with (dest / f"benchmark-{suffix}.csv").open(
            "w", newline="", encoding="utf-8-sig"
        ) as f:
            writer = csv.DictWriter(f, fieldnames=list(rows[0]))
            writer.writeheader()
            writer.writerows(rows)
    print(
        f"Snimljeno {len(rows)} mjerenih konfiguracija u {json_path.name}", flush=True
    )
    if any(not r["equivalent"] for r in rows):
        raise SystemExit("Neekvivalentan rezultat!")


if __name__ == "__main__":
    main()
