"""Enforce Foundry LCOV floors on the registry and executable example only."""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

# Minimums as percentages for lines, functions and branches.
FLOORS = {
    "smart_contracts/DelegationManagement.sol": (99, 100, 100),
    "examples/MintEligibility.sol": (100, 100, 100),
}


def check(report):
    remaining = set(FLOORS)
    for record in report.split("end_of_record"):
        fields = dict(line.split(":", 1) for line in record.splitlines() if ":" in line)
        path = fields.get("SF", "").replace("\\", "/")
        if path not in FLOORS:
            continue
        for key, floor in zip(("L", "FN", "BR"), FLOORS[path]):
            hits = int(fields[key + "H"])
            total = int(fields[key + "F"])
            if not 0 < hits <= total or 100 * hits < floor * total:
                raise SystemExit(f"{path} {key}: {hits}/{total}, expected at least {floor}%")
        remaining.remove(path)
    if remaining:
        raise SystemExit(f"Missing coverage for {sorted(remaining)}")


if __name__ == "__main__":
    check((ROOT / "lcov.info").read_text(encoding="utf-8"))
    print("Coverage floors passed.")
