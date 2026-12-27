"""Measure how often the ordinary suite notices edits to registry decisions."""
import argparse
from concurrent.futures import ThreadPoolExecutor
import hashlib
import json
from pathlib import Path
import re
import tempfile

from check_deployments import ARTIFACT, ROOT, require
from registry_suite import baseline, prepare, run

SOURCE = Path("smart_contracts/DelegationManagement.sol")
RECORD = ROOT / "test/snapshots/predicates.json"
REPLACE = {"==": "!=", "!=": "==", ">": ">=", "<": "<=", "<=": "<", ">=": ">", "&&": "||", "||": "&&"}
OPERATORS = re.compile("|".join(map(re.escape, sorted(REPLACE, key=len, reverse=True))))


def inventory(source):
    # The pinned source has one decision per line. Skip loop controls.
    for number, line in enumerate(source.splitlines(keepends=True), 1):
        if not re.match(r"\s*(?:if\s*\(|}\s*else if\s*\(|require\s*\(|return\s)", line):
            continue
        for match in OPERATORS.finditer(line.split("//")[0]):
            op = match.group()
            key = f"{number}:{match.start() + 1} {op} to {REPLACE[op]}"
            lines = source.splitlines(keepends=True)
            lines[number - 1] = line[:match.start()] + REPLACE[op] + line[match.end():]
            yield key, "".join(lines)


def fingerprint(folder):
    data = json.loads((folder / "out" / ARTIFACT).read_bytes())
    runtime = bytes.fromhex(data["deployedBytecode"]["object"][2:])
    require(runtime[-54:-43] == bytes.fromhex("fea2646970667358221220")
            and runtime[-11:] == bytes.fromhex("64736f6c63430008130033"), "Unexpected metadata")
    return hashlib.sha256(runtime[:-53]).hexdigest()


EXPECTED_FAILURES = (
    "panic: ", "EvmError: Revert", "next call did not revert as expected",
    "call reverted as expected, but without data", "Error != expected error", "log != expected log",
)


def detections(actual, failed, expected):
    require(actual == expected, "Missing or unexpected tests")
    for test, reason in failed.items():
        require(test in actual and reason and reason.startswith(EXPECTED_FAILURES),
                f"Unclassified failure in {test}: {reason}")
    return sorted(failed)


def trial(item, expected):
    key, edited = item
    with tempfile.TemporaryDirectory() as temp:
        folder = Path(temp)
        prepare(folder)
        (folder / SOURCE).write_text(edited, encoding="utf-8", newline="\n")
        actual, failed = run(folder)
        failures = detections(actual, failed, expected)
        print(key, failures[0] if failures else "survived", flush=True)
        return key, fingerprint(folder), failures


def score(results, original):
    seen = {original: "original"}
    detected = {}
    survivors = []
    excluded = {}
    for key, digest, failures in results:
        if digest in seen:
            excluded[key] = seen[digest]
            continue
        seen[digest] = key
        if failures:
            detected[key] = failures[0]
        else:
            survivors.append(key)
    require(detected, "No detections")
    print(f"{len(detected)} detected of {len(detected) + len(survivors)} distinct edits, "
          f"{len(excluded)} excluded, {len(survivors)} survived.")
    return dict(detected=detected, survivors=survivors, excluded=excluded)


def check_inventory(source, edits, record):
    require(hashlib.sha256(source.encode()).hexdigest() == record["sourceSha256"], "Source drift")
    keys = [key for key, _ in edits]
    require(record["cases"] and set(record["detected"].values()) <= set(record["cases"]),
            "Review mutation witnesses")
    recorded = list(record["detected"]) + record["survivors"] + list(record["excluded"])
    require(keys and record["detected"] and sorted(keys) == sorted(recorded), "Edit inventory drift")
    print(f"Checked {len(keys)} edits.")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("mode", choices=("inventory", "run", "record"))
    parser.add_argument("--jobs", type=int, choices=range(1, 9), default=2)
    args = parser.parse_args()
    source = (ROOT / SOURCE).read_text(encoding="utf-8")
    edits = list(inventory(source))
    if args.mode != "record":
        record = json.loads(RECORD.read_bytes())
        check_inventory(source, edits, record)
        if args.mode == "inventory":
            names = {name for path in (ROOT / "test").glob("*.t.sol")
                     for name in re.findall(r"function\s+(test\w+)\(", path.read_text(encoding="utf-8"))}
            require(set(record["cases"]) <= names, "Missing baseline cases")
            return
    with tempfile.TemporaryDirectory() as temp:
        folder = Path(temp)
        prepare(folder)
        expected = baseline(folder)
        original = fingerprint(folder)
    with ThreadPoolExecutor(max_workers=args.jobs) as pool:
        results = list(pool.map(lambda item: trial(item, expected), edits))
    report = score(results, original)
    if args.mode == "record":
        report.update(sourceSha256=hashlib.sha256(source.encode()).hexdigest(), cases=expected)
        RECORD.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8", newline="\n")
    else:
        require(set(record["cases"]) <= set(expected), "Missing baseline cases")
        require(record["excluded"] == report["excluded"], "Review changed exclusions")
        lost = set(record["detected"]) - set(report["detected"])
        require(not lost, f"Lost detections: {sorted(lost)}")


if __name__ == "__main__":
    main()
