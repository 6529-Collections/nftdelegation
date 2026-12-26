"""Check the compiled registry, its public interfaces and the Hardhat source mirror."""
import argparse
import difflib
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SNAPSHOT = ROOT / "test/snapshots/registry.txt"


def artifact(source, name):
    path = ROOT / "out" / f"{source}.sol" / f"{name}.json"
    if not path.is_file():
        raise SystemExit(f"Missing {name} artifact. Run forge build first.")
    return json.loads(path.read_text(encoding="utf-8"))


def signature(item):
    def arg(a):
        return a["type"] + (" indexed" if a.get("indexed") else "")

    inputs = ",".join(map(arg, item["inputs"]))
    if item["type"] == "event":
        return f"event {item['name']}({inputs})" + (" anonymous" if item["anonymous"] else "")
    outputs = ",".join(map(arg, item.get("outputs", [])))
    return f"{item.get('name', item['type'])}({inputs}) {item['stateMutability']} -> ({outputs})"


def snapshot(contract):
    layout = contract["storageLayout"]
    types = layout["types"]
    lines = ["# ABI", *sorted(map(signature, contract["abi"])), "", "# Storage (slot:offset)"]

    def fields(items):
        for field in items:
            label = types[field["type"]]["label"]
            yield f"{field['slot']}:{field['offset']} {field['label']} {label}"

    lines.extend(fields(layout["storage"]))
    for info in sorted(types.values(), key=lambda t: t["label"]):
        if "members" in info:
            lines.extend(["", "# " + info["label"], *fields(info["members"])])
    return "\n".join(lines) + "\n"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--write", action="store_true", help="Replace the reviewed snapshot")
    args = parser.parse_args()
    source = (ROOT / "smart_contracts/DelegationManagement.sol").read_text(encoding="utf-8")
    mirror = (ROOT / "hardhat/smart-contracts/NFTdelegation.sol").read_text(encoding="utf-8")
    if mirror != source:
        raise SystemExit("Hardhat and Foundry registry sources differ")
    contract = artifact("DelegationManagement", "DelegationManagementContract")
    abi = set(map(signature, contract["abi"]))
    for name in ("INFTDelegationRead", "INFTDelegationWrite"):
        methods = set(map(signature, artifact(name, name)["abi"]))
        if not methods or methods - abi:
            raise SystemExit(f"{name} differs from registry: {sorted(methods - abi)}")
    actual = snapshot(contract)
    if args.write:
        SNAPSHOT.parent.mkdir(parents=True, exist_ok=True)
        SNAPSHOT.write_text(actual, encoding="utf-8", newline="\n")
    expected = SNAPSHOT.read_text(encoding="utf-8")
    if expected != actual:
        raise SystemExit("\n".join(difflib.unified_diff(
            expected.splitlines(), actual.splitlines(), "snapshot", "build", lineterm=""
        )))
    print("Registry mirror, interfaces, ABI and storage layout agree.")


if __name__ == "__main__":
    main()
