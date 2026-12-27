"""Run the registry's ordinary Forge cases in disposable workspaces."""
import json
from pathlib import Path
import re
import shutil
import subprocess
import tempfile

from check_deployments import ARTIFACT, ROOT, RECORD, expected_bytes, require


def prepare(folder):
    shutil.copy(ROOT / "foundry.toml", folder)
    for name in ("smart_contracts", "test", "examples"):
        shutil.copytree(ROOT / name, folder / name)


def run(folder):
    result = subprocess.run(
        ["forge", "test", "--json", "--match-test", "^test", "--fuzz-runs", "256", "--fuzz-seed", "0x6529"],
        cwd=folder, capture_output=True, timeout=180,
    )
    if result.returncode not in (0, 1) or not result.stdout.startswith(b"{"):
        raise RuntimeError(result.stderr.decode(errors="replace")[-1000:])
    suites = json.loads(result.stdout)
    cases = {}
    for suite, report in suites.items():
        for signature, case in report["test_results"].items():
            name = signature.split("(")[0]
            require(name.startswith("test") and name not in cases, f"Unexpected test in {suite}: {signature}")
            require(case["status"] in ("Success", "Failure"), f"Incomplete execution of {name}")
            cases[name] = case
    failed = {name: case["reason"] for name, case in cases.items() if case["status"] == "Failure"}
    require(cases and result.returncode == int(bool(failed)), "Inconsistent Forge results")
    return sorted(cases), failed


def baseline(folder):
    cases, failures = run(folder)
    declared = sorted(name for path in (folder / "test").glob("*.t.sol")
                      for name in re.findall(r"function\s+(test\w+)\(", path.read_text(encoding="utf-8")))
    require(declared == cases, "Baseline does not match the declared tests")
    require(not failures, f"Baseline failed: {failures}")
    return cases


def exercise():
    artifact = json.loads((ROOT / "cache/deployment" / ARTIFACT).read_bytes())
    builds = {}
    for row in json.loads(RECORD.read_bytes()):
        creation, _ = expected_bytes(artifact, row)
        builds[row["runtimeSha256"]] = creation
    require(len(builds) == 2, "Review the two recorded runtimes")
    with tempfile.TemporaryDirectory() as directory:
        folder = Path(directory)
        prepare(folder)
        expected = baseline(folder)
        fixture = folder / "test/RegistryTest.sol"
        original = fixture.read_text(encoding="utf-8")
        marker = "registry = new Registry();"
        require(original.count(marker) == 1, "Review the registry fixture")
        for digest, creation in builds.items():
            deployment = f"""
            bytes memory init = hex"{creation.hex()}";
            address target;
            assembly {{ target := create(0, add(init, 32), mload(init)) }}
            assert(sha256(target.code) == 0x{digest});
            registry = Registry(target);
            """
            fixture.write_text(original.replace(marker, deployment), encoding="utf-8")
            require(baseline(folder) == expected, "Missing historical tests")
            print(f"Passed {len(expected)} ordinary tests on {digest}")


if __name__ == "__main__":
    exercise()
