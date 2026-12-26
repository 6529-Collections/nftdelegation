# NFTDelegation

NFTDelegation is an on-chain registry for delegating NFT-related actions to another wallet.
A collector can keep a token in a vault and let a second wallet claim an allowlisted mint.
The minting app decides which records it accepts. A registration transfers no NFT and grants
no token approval.

**6529 now uses 6529chain as its source of truth for delegation and consolidation.**
The NFTDelegation contract remains available to anyone who wants to use it independently.
Changes here do not update a wallet's delegation, consolidation or TDH on 6529.

## How it works

1. The vault registers a delegate, collection, expiry time, use case and token scope.
2. The app checks current ownership on the token contract. It looks for one registry row
   matching the caller, action, token and time.
3. The vault can replace the delegate or revoke the pair. Revocation removes **all** rows
   for that vault, collection, delegate and use case.

A record can still exist after expiry. The [integration guide](Documentation/Integrators.md)
shows how to read it. Two special use cases have their own rules. A manager (998) can
write records for a vault. Consolidation (999) requires records in both directions.

## Start here

| Goal | Guide |
| --- | --- |
| Try a delegation locally | [Quickstart and sample cases](Documentation/Sample_Test_Cases.md) |
| Integrate an app | [Integrator guide](Documentation/Integrators.md) and [compiled allowlist example](examples/MintEligibility.sol) |
| Choose an action | [Use cases](Documentation/Use_Cases.md) |
| Call the contract | [Writes](Documentation/Write_Functions.md), [reads](Documentation/Retrieve_Functions.md), [ABI and storage](test/snapshots/registry.txt) |
| Review behavior and limitations | [Architecture and rules](Documentation/Architecture.md) |
| Check the evidence | [Testing guide](Documentation/Testing.md) and [validation record](Documentation/Validation.md) |
| Contribute | [Contributing](CONTRIBUTING.md) |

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

## Deployments

These are the addresses recorded in this repository. Each network has independent state.
The [validation record](Documentation/Validation.md) identifies the deployment checked
against the [registry source](smart_contracts/DelegationManagement.sol). Confirm the
chain and code before using any address.

### Mainnet Deployments

Network  | Deployer | Contract Address
------------- | ------------- | -------------
Ethereum  | 0x707e25f...C74bc6eE8F | [0x2202cb9c00487e7e8ef21e6d8e914b32e709f43d](https://etherscan.io/address/0x2202cb9c00487e7e8ef21e6d8e914b32e709f43d)
Polygon  | 0x707e25f...C74bc6eE8F | [0x2202cb9c00487e7e8ef21e6d8e914b32e709f43d](https://polygonscan.com/address/0x2202cb9c00487e7e8ef21e6d8e914b32e709f43d)
Binance SC  | 0x707e25f...C74bc6eE8F | [0x2202cb9c00487e7e8ef21e6d8e914b32e709f43d](https://bscscan.com/address/0x2202cb9c00487e7e8ef21e6d8e914b32e709f43d)
Avalanche  | 0x707e25f...C74bc6eE8F | [0x2202cb9c00487e7e8ef21e6d8e914b32e709f43d](https://snowtrace.io/address/0x2202cb9c00487e7e8ef21e6d8e914b32e709f43d)
Klaytn  | 0x707e25f...C74bc6eE8F | [0x2202cb9c00487e7e8ef21e6d8e914b32e709f43d](https://scope.klaytn.com/account/0x2202cb9c00487e7e8ef21e6d8e914b32e709f43d?tabId=internalTx)
Arbitrum  | 0x707e25f...C74bc6eE8F | [0x2202cb9c00487e7e8ef21e6d8e914b32e709f43d](https://arbiscan.io/address/0x2202cb9c00487e7e8ef21e6d8e914b32e709f43d)

### Testnet Deployments

Network  | Deployer | Contract Address
------------- | ------------- | -------------
Sepolia  | 0xAcf42B8...DE9953c2a0 | [0x8f86c644f845A077999939C69Bc787662377d915](https://sepolia.etherscan.io/address/0x8f86c644f845A077999939C69Bc787662377d915)

## License

[MIT](LICENSE). The registry has no external Solidity dependencies.
