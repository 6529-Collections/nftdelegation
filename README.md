# NFTDelegation

**Registry 5.20.15** was deployed on Ethereum mainnet (chain ID 1) on 24 April 2023 at
[0x2202cb9c00487e7e8ef21e6d8e914b32e709f43d](https://etherscan.io/address/0x2202cb9c00487e7e8ef21e6d8e914b32e709f43d#code).
The [deployment record](Documentation/Deployments.md) covers Ethereum at
[block 26,713,879](https://etherscan.io/block/26713879) on 26 December 2026,
five other mainnets and Sepolia.

**6529 now uses 6529chain as its source of truth for delegation and consolidation.**
NFTDelegation remains available for independent use. Writes to this registry do
not update a wallet's delegation, consolidation or TDH on 6529.

A vault records a delegate, collection, use case, token scope and expiry time.
Registration neither transfers an NFT nor grants token approval. For an allowlisted
mint, check current ownership and require the delegate, token and expiry to match
on one row. Manager authority and consolidation depend on the presence of records
even after expiry. Revoke those records to remove them.

## Start here

| Goal | Guide |
| --- | --- |
| Verify the deployed registry | [Source](smart_contracts/DelegationManagement.sol), [creation transactions and compiler settings](Documentation/Deployments.md), [pinned reads](Documentation/deployments.json) |
| Understand permissions | [Architecture and rules](Documentation/Architecture.md), [use cases](Documentation/Use_Cases.md), [writes](Documentation/Write_Functions.md) |
| Integrate an app | [Read reference](Documentation/Retrieve_Functions.md), [integrator guide](Documentation/Integrators.md), [compiled example](examples/MintEligibility.sol), [ABI and storage](test/snapshots/registry.txt) |
| Reproduce the checks | [Sample cases](Documentation/Sample_Test_Cases.md), [testing and limitations](Documentation/Testing.md), [27 December validation record](Documentation/Validation.md) |
| Report a problem or contribute | [Reporting](CONTRIBUTING.md#issues) and [pull requests](CONTRIBUTING.md#pull-requests) |

## Quickstart

From the repository root, use [Foundry](https://getfoundry.sh/) v1.7.1.
Forge downloads Solidity 0.8.19 on the first build. The default tests run locally
without a wallet, RPC endpoint or API key.

```sh
forge build
forge test --match-test testAllowlistWalkthrough -vvv
forge test
```

The [testing guide](Documentation/Testing.md) covers the separate Hardhat suite,
deeper campaigns, coverage and the optional Ethereum fork.

## License

[MIT](LICENSE). The registry has no external Solidity dependencies.
