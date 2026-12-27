"""Enforce Foundry LCOV floors on the registry and executable example only."""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

# Pin both the denominator and percentage floor for each line, function and branch metric.
FLOORS = {
    "smart_contracts/DelegationManagement.sol": ((560, 99), (34, 100), (114, 100)),
    "examples/MintEligibility.sol": ((12, 100), (2, 100), (2, 100)),
}


def check(report):
    remaining = set(FLOORS)
    for record in report.split("end_of_record"):
        fields = dict(line.split(":", 1) for line in record.splitlines() if ":" in line)
        path = fields.get("SF", "").replace("\\", "/")
        if path not in FLOORS:
            continue
        if path not in remaining:
            raise SystemExit(f"Duplicate coverage for {path}")
        for key, (expected, floor) in zip(("L", "FN", "BR"), FLOORS[path]):
            hits = int(fields[key + "H"])
            total = int(fields[key + "F"])
            if total != expected:
                raise SystemExit(f"{path} {key}: expected {expected} sites, got {total}")
            if not 0 < hits <= total or 100 * hits < floor * total:
                raise SystemExit(f"{path} {key}: {hits}/{total}, expected at least {floor}%")
        remaining.remove(path)
    if remaining:
        raise SystemExit(f"Missing coverage for {sorted(remaining)}")


if __name__ == "__main__":
    check((ROOT / "lcov.info").read_text(encoding="utf-8"))
    print("Coverage floors passed.")
