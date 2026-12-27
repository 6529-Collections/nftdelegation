"""Compare the historical registry build with the record and, optionally, one chain."""
import argparse
import hashlib
import json
import os
from datetime import datetime, timezone
from functools import partial
from pathlib import Path
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[1]
RECORD = ROOT / "Documentation/deployments.json"
ARTIFACT = "DelegationManagement.sol/DelegationManagementContract.json"
EXPLORERS = {
    1: "etherscan.io",
    56: "bscscan.com",
    137: "polygonscan.com",
    8217: "kaiascan.io",
    42161: "arbiscan.io",
    43114: "snowtrace.io",
    11155111: "sepolia.etherscan.io",
}


def require(condition, message):
    if not condition:
        raise SystemExit(message)


def read_rpc(method, *params, endpoint="RPC_URL"):
    body = json.dumps(dict(jsonrpc="2.0", id=1, method=method, params=params)).encode()
    try:
        headers = {"Content-Type": "application/json", "User-Agent": "NFTDelegation-verifier/1"}
        req = Request(os.environ[endpoint], body, headers)
        with urlopen(req, timeout=30) as response:
            reply = json.load(response)
    except (KeyError, ValueError, OSError):
        raise SystemExit(f"{method} failed. Check {endpoint} and provider availability.") from None
    require(reply.get("result") is not None, f"{method} unavailable. Check chain and archive support.")
    return reply["result"]


def block_at(number, rpc):
    block = rpc("eth_getBlockByNumber", hex(number), False)
    require(int(block["number"], 16) == number, "Unexpected block height")
    timestamp = datetime.fromtimestamp(int(block["timestamp"], 16), timezone.utc)
    return dict(number=number, hash=block["hash"], utc=timestamp.strftime("%Y-%m-%dT%H:%M:%SZ"))


def verify_chain(row, creation, runtime, selector):
    require(int(read_rpc("eth_chainId"), 16) == row["chainId"], "Wrong RPC network")
    history = read_rpc
    if os.environ.get("DEPLOYMENT_RPC_URL"):
        history = partial(read_rpc, endpoint="DEPLOYMENT_RPC_URL")
        require(int(history("eth_chainId"), 16) == row["chainId"], "Wrong deployment network")
    tx_hash = row["transaction"]
    tx = history("eth_getTransactionByHash", tx_hash)
    receipt = history("eth_getTransactionReceipt", tx_hash)
    require(tx["hash"] == receipt["transactionHash"] == tx_hash, "Wrong transaction")
    require(tx["to"] is None and int(receipt["status"], 16) == 1, "Expected successful creation")
    require(tx["from"].lower() == row["deployer"], "Wrong deployer")
    require(receipt["contractAddress"].lower() == row["address"], "Wrong registry address")
    created = block_at(row["created"]["number"], history)
    require(created == row["created"] and tx["blockHash"] == receipt["blockHash"] == created["hash"],
            "Creation block mismatch")
    require(bytes.fromhex(tx["input"][2:]) == creation, "Creation input mismatch")

    observed = row["observed"]
    height = observed["number"]
    block = block_at(height, read_rpc)
    require(block["hash"] == observed["hash"], "Observation block mismatch")
    code = read_rpc("eth_getCode", row["address"], hex(height))
    require(bytes.fromhex(code[2:]) == runtime, "Deployed runtime mismatch")
    value = read_rpc("eth_call", {"to": row["address"], "data": "0x" + selector}, hex(height))
    require(len(value) == 66, "Invalid useCaseCounter response")
    require(dict(block, useCaseCounter=int(value, 16)) == observed, "Observation mismatch")
    print(f"{row['network']} creation, runtime and counter verified at block {height}.")


def expected_bytes(artifact, row):
    # Only the 32-byte IPFS digest inside solc's CBOR metadata varies.
    runtime = bytes.fromhex(artifact["deployedBytecode"]["object"][2:])
    creation = bytes.fromhex(artifact["bytecode"]["object"][2:])
    require(creation.endswith(runtime), "Unexpected constructor layout")
    require(runtime[-54:-43] == bytes.fromhex("fea2646970667358221220")
            and runtime[-11:] == bytes.fromhex("64736f6c63430008120033"), "Unexpected solc trailer")
    digest = bytes.fromhex(row["metadataDigest"])
    require(len(digest) == 32, "Expected a 32-byte IPFS digest")
    deployed = runtime[:-43] + digest + runtime[-11:]
    require(hashlib.sha256(deployed).hexdigest() == row["runtimeSha256"],
            f"{row['network']} runtime fingerprint mismatch")
    return creation[:-len(runtime)] + deployed, deployed


def table_row(row):
    chain = row["chainId"]
    created = row["created"]
    observed = row["observed"]
    link = f"https://{EXPLORERS[chain]}/tx/{row['transaction']}"
    return (f"| {row['network']} ({chain}) | {created['utc'][:10]} | [{created['number']:,}]({link}) "
            f"| {observed['number']:,} | {observed['useCaseCounter']} |")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--chain", type=int, choices=EXPLORERS, help="Verify using RPC_URL")
    args = parser.parse_args()
    rows = json.loads(RECORD.read_text(encoding="utf-8"))
    require(sorted(r["chainId"] for r in rows) == sorted(EXPLORERS), "Missing or duplicate network")
    guide = (ROOT / "Documentation/Deployments.md").read_text(encoding="utf-8")
    build = ROOT / "cache/deployment" / ARTIFACT
    require(build.exists(), "Build the 0.8.18 artifact first. See Documentation/Deployments.md")
    artifact = json.loads(build.read_text(encoding="utf-8"))
    require(artifact["metadata"]["compiler"]["version"] == "0.8.18+commit.87f61d96", "Wrong compiler")
    for row in rows:
        creation, runtime = expected_bytes(artifact, row)
        if row["chainId"] == 1:
            readme = (ROOT / "README.md").read_text(encoding="utf-8")
            for fact in (row["address"], f"{row['observed']['number']:,}", f"/block/{row['observed']['number']}"):
                require(fact in readme, f"Ethereum record missing from README: {fact}")
        require(table_row(row) in guide and row["address"] in guide and row["deployer"] in guide,
                f"Review the deployment table for {row['network']}")
        if row["chainId"] == args.chain:
            verify_chain(row, creation, runtime, artifact["methodIdentifiers"]["useCaseCounter()"])
    print(f"Checked {len(rows)} recorded runtime fingerprints and deployment table rows.")


if __name__ == "__main__":
    main()
