"""Confirm that selected, compiling changes to registry behavior break the named tests."""
from pathlib import Path
import shutil
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parents[1]
# Each fragment must be unique, so a source change requires review of the experiment.
CASES = [
    ("useCaseCounter = 999;", "useCaseCounter = 998;", "testUseCaseBoundsAndPublicCounter"),
    ("allActive[count3] = allDelegationAddresses[y];", "allActive[y] = allDelegationAddresses[y];",
     "testExpiryCompactsAndPadsWithoutDeleting"),
    ("recentDelegationAddress = allDelegationAddresses[i];", "recentDelegationAddress = allDelegationAddresses[0];",
     "testLatestUsesRegistrationTimeEvenAfterExpiry"),
    ("emit UpdateDelegation(msg.sender", "emit UpdateDelegation(address(0)",
     "testUpdateEmitsOrderedEventsAndReplacesRows"),
    ("globalDelegationHashes[hash][i].allTokens == false", "globalDelegationHashes[hash][i].allTokens == true",
     "testRepeatedPairRetainsAlignedRowsUntilRevocation"),
]


def run(directory, pattern):
    return subprocess.run(
        ["forge", "test", "--match-test", pattern, "--color", "never"],
        cwd=directory, capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=120,
    )


def main():
    with tempfile.TemporaryDirectory() as temp:
        work = Path(temp)
        shutil.copy(ROOT / "foundry.toml", work)
        for folder in ("smart_contracts", "test", "examples"):
            shutil.copytree(ROOT / folder, work / folder)
        source = work / "smart_contracts/DelegationManagement.sol"
        original = source.read_text(encoding="utf-8")
        baseline = run(work, "^test")
        baseline.check_returncode()
        for before, after, test in CASES:
            if original.count(before) != 1 or f"[PASS] {test}(" not in baseline.stdout:
                raise SystemExit(f"Review mutation or baseline for {test}")
            source.write_text(original.replace(before, after), encoding="utf-8")
            result = run(work, "^" + test + r"\(\)$")
            if result.returncode != 1 or not any(
                "[FAIL" in line and test + "(" in line for line in result.stdout.splitlines()
            ):
                raise SystemExit(f"Expected a failing test for {test}\n{result.stdout}\n{result.stderr}")
            print(f"Detected by {test}")


if __name__ == "__main__":
    main()
