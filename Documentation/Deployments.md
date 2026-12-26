# NFTDelegation deployment record

The [5.20.15 registry](../smart_contracts/DelegationManagement.sol) reached Sepolia
on 21 April 2023 and Ethereum three days later. The same deployer used the Ethereum
address on five other networks on 12 May. Each network has separate state. This
registry issues no tokens. A delegation, lock or consolidation affects only the
registry on the chain where the wallet submitted it.

**6529 uses 6529chain for delegation and consolidation.** Independent applications
can still use these contracts. Start with the [guide for integrators](Integrators.md).

## Version 5.20.15

- The six mainnets share [0x2202cb9c00487e7e8ef21e6d8e914b32e709f43d](https://etherscan.io/address/0x2202cb9c00487e7e8ef21e6d8e914b32e709f43d#code).
  The deployer was `0x707e25f10e3ccac99cf8261495eedac74bc6ee8f`.
- Sepolia uses [0x8f86c644f845a077999939c69bc787662377d915](https://sepolia.etherscan.io/address/0x8f86c644f845a077999939c69bc787662377d915#code).
  The deployer was `0xacf42b85ecb77d9332584119fd78a3de9953c2a0`.

Creation blocks link to the deployment transactions. The code and `useCaseCounter()`
reads are pinned to **26 December 2026 UTC**. The counter gives the highest available
use case ID. It says nothing about the number of delegations or users.

| Network (chain ID) | Created UTC | Creation block | Read block | Counter |
| --- | --- | ---: | ---: | ---: |
| Sepolia (11155111) | 2023-04-21 | [3,332,237](https://sepolia.etherscan.io/tx/0x39228cb5420dc697556cde665217b2fe721aee53874e15482951164f21f707cf) | 12,415,760 | 999 |
| Ethereum (1) | 2023-04-24 | [17,114,433](https://etherscan.io/tx/0x5c5e8d06ed3de487a2f4c1b994b00e099a4c4ce1efb0521856dc571a66953f75) | 26,713,879 | 999 |
| Avalanche C-Chain (43114) | 2023-05-12 | [29,918,014](https://snowtrace.io/tx/0xd3b3318eb08cb03cbac1d42132c6bf008c3fca94507f539e1af629391ff86251) | 104,132,382 | 999 |
| BNB Smart Chain (56) | 2023-05-12 | [28,142,591](https://bscscan.com/tx/0x04cffa97b42923b4cff018021882143179a150967d7c20142da529a7643898e1) | 141,584,995 | 999 |
| Polygon PoS (137) | 2023-05-12 | [42,609,947](https://polygonscan.com/tx/0x5f7b5389bfad72bfa0ae1cc8168488710bfb5ab05bb749aa8ded386eac090cc3) | 99,717,073 | 999 |
| Klaytn (now Kaia) (8217) | 2023-05-12 | [121,948,172](https://kaiascan.io/tx/0x94504e06d2780e16572a6635f31e463e81025859076b151028f65009855f0abb) | 236,072,309 | 999 |
| Arbitrum One (42161) | 2023-05-12 | [89,903,849](https://arbiscan.io/tx/0x26ae92be360ed80cd8563584b4e19c4fcd5ff5fc9180b63ec11505d56fe2dc24) | 536,842,229 | 999 |

The [machine-readable record](deployments.json) includes transaction hashes, both
block hashes and timestamps, the counter and the full runtime SHA-256 per network.

At Ethereum block 26,713,879, `useCaseCounter()` returned `999`. To repeat the
read with Foundry, set `ETH_RPC_URL` to an Ethereum archive endpoint. The [read guide](Retrieve_Functions.md)
explains how to check a particular wallet and how expiry affects the result.

```sh
cast call 0x2202cb9c00487e7e8ef21e6d8e914b32e709f43d "useCaseCounter()(uint256)" --block 26713879
```

## What matches

The version is the source header's label. The contract has no version getter.
The [Ethereum compiler record on Sourcify](https://sourcify.dev/server/v2/contract/1/0x2202cb9c00487e7e8ef21e6d8e914b32e709f43d?fields=deployment,compilation,metadata)
identifies Solidity `0.8.18+commit.87f61d96`, Paris, optimization enabled with 200
runs and IPFS metadata. Its source under `DelegationManagementContract.sol` agrees
with the [repository source](../smart_contracts/DelegationManagement.sol) after
normalizing line endings.

The local 0.8.18 build and the seven creation inputs and runtimes agree except
for the 32-byte IPFS digest inside the compiler metadata. Ethereum and Sepolia
share one complete runtime. The other five share a second. We have not recovered
the original metadata build inputs. The [checker](../tools/check_deployments.py)
substitutes only the recorded digest, checks the entire runtime fingerprint
and can compare the resulting bytes with the chain. The comparison does not
prove who controlled the deployer or which applications honor the records.

## Reproduce the checks

Use Foundry v1.7.1 and Python 3.12 from the repository root. This build uses
the historical compiler separately from the 0.8.19 development suite.

```sh
forge build smart_contracts/DelegationManagement.sol --use 0.8.18 --out cache/deployment --cache-path cache/solc-018
python tools/check_deployments.py
```

The default check runs offline after compilation. For an independent read, set
`RPC_URL` in your environment to an Ethereum provider with historical transaction
and state access. Run the following command, or change the endpoint and chain ID
together to check another row.

```sh
python tools/check_deployments.py --chain 1
```

The command checks the chain ID, creation transaction and successful receipt,
deployer, contract address, creation input, both block identities and timestamps,
runtime and counter. It never broadcasts. Some providers prune receipts or
historical state. If the state provider lacks old receipts, set a second
environment variable, `DEPLOYMENT_RPC_URL`, for the creation transaction, receipt
and creation block. Both providers must report the same chain ID. Keep the
original block pinned when reproducing this record.

## Earlier Sepolia versions

The [April 2023 deployment list](https://github.com/6529-Collections/nftdelegation/blob/25bea188e30bc8447abeaf89dab18d94e357f502/README.md)
records Sepolia versions 5.20.11 through 5.20.14. An [earlier revision](https://github.com/6529-Collections/nftdelegation/blob/ee3a305cb9ea56121d271e687d34c6929328cb15/README.md)
lists a second address under 5.20.13. These are repository references only.
The runtime and behavior checks above cover 5.20.15.

| Source label | Historical Sepolia address |
| --- | --- |
| 5.20.11 | [0x6a89aff3b4ea4cf323c32740289c8a1d703abec8](https://sepolia.etherscan.io/address/0x6a89aff3b4ea4cf323c32740289c8a1d703abec8) |
| 5.20.12 | [0xf94423086613c6c1f1d3098D8cAD99427B9FD0E7](https://sepolia.etherscan.io/address/0xf94423086613c6c1f1d3098D8cAD99427B9FD0E7) |
| 5.20.13 | [0x4ccd865ce2efd156a53d5e87ee981b9a7e052a62](https://sepolia.etherscan.io/address/0x4ccd865ce2efd156a53d5e87ee981b9a7e052a62) |
| 5.20.13 | [0x3737385Fe0f3C1025cC13C6a1848b545c868783f](https://sepolia.etherscan.io/address/0x3737385Fe0f3C1025cC13C6a1848b545c868783f) |
| 5.20.14 | [0xA63c180Dd6574bDB2DC8761C9fc45FFA3CD6FeE3](https://sepolia.etherscan.io/address/0xA63c180Dd6574bDB2DC8761C9fc45FFA3CD6FeE3) |
