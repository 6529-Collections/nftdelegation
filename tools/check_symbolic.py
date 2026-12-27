"""Reject missing Halmos checks, path cutoffs and vacuous successes."""
import json
import os
from pathlib import Path
import subprocess
import tempfile

from check_deployments import ROOT, require

# Halmos 0.3.3 reports [total, successful, blocked]. These minima cover both
# outcomes of conditional checks and each first lock that can refuse a grant.
MIN_SUCCESS = {
    "check_useCaseRange": 3, "check_expiry": 2, "check_tokenScope": 3,
    "check_recipientLocks": 5, "check_replacement": 2, "check_revokePair": 2,
}


def check(report):
    require(report["exitcode"] == 0, "Symbolic verification failed")
    rows = [row for suite in report["test_results"].values() for row in suite]
    require(len(rows) == len(MIN_SUCCESS)
            and {row["name"].split("(")[0] for row in rows} == set(MIN_SUCCESS),
            "Review symbolic test inventory")
    for row in rows:
        name = row["name"].split("(")[0]
        total, passed, blocked = row["num_paths"]
        require(row["exitcode"] == 0 and row["num_models"] == 0 and row["num_bounded_loops"] == 0
                and blocked == 0 and total >= passed >= MIN_SUCCESS[name], f"Incomplete check: {name}")
        print(f"{name}: {passed} successful paths of {total}")


if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as temp:
        output = Path(temp) / "results.json"
        subprocess.run(["halmos", "--no-status", "--contract", "RegistrySymbolic",
                        "--forge-build-out", "out-symbolic", "--solver", "z3", "--json-output", str(output)],
                       cwd=ROOT, env=dict(os.environ, FOUNDRY_PROFILE="symbolic"), check=True)
        check(json.loads(output.read_bytes()))
