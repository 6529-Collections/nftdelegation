# Use cases

A use case is a `uint256` agreed between the wallet and the application.
The registry accepts numbers from 1 through `useCaseCounter()`, including reserved numbers.
The names and ranges below are conventions. A new deployment starts at 999.

## Active (Canonical) Use Cases

| ID | Use Case |
| --- | --- |
| 1 | All |
| 2 | Minting / Allowlist |
| 3 | Airdrops |
| 4 | Voting / Governance |
| 5 | Avatar Display |
| 6 | Social Media |
| 7 | Physical Events Access |
| 8 | Virtual Events Access |
| 9 | Club Access |
| 10 | Metaverse Access |
| 11 | Metaverse Land |
| 12 | Gameplay |
| 13 | IP Licensing |
| 14 | NFT rentals |
| 15 | View Access |
| 16 | Manage Access |
| 17 | Mint To Address |
| 18 | Team |
| 19 | Artists |
| 20 to 949 | Reserved by NFTDelegation.com for future active (canonical) use cases |

## Special Use Cases

| ID | Use Case |
| --- | --- |
| 950 to 997 | Reserved for Future Special Use Cases |
| 998 | Delegation Management (Sub-delegation) |
| 999 | Consolidation |

Note: Special Use Cases are not captured by Use Case #1 ("All").

## Application Specific Use Cases

| ID | Use Case |
| --- | --- |
| 1000+ | Application-specific use cases |

## Choosing a scope

For a mint, use 2. If the application also accepts 1, query that separately.
An entry for 1 does not create rows for 2 through 19 or confer manager or consolidation
rights. The same distinction applies to a specific collection and the all-collections
address `0x8888888888888888888888888888888888888888`.

For an application-specific action, check the counter on the intended chain.
Anyone can call `updateUseCaseCounter()` to increment it by one. The call records
no owner, label or reservation. Coordinate the number and its meaning with the wallets
and apps that read it. Publish the network, registry, collection and accepted IDs.

See [writes](Write_Functions.md) for registration and [reads](Retrieve_Functions.md) for lookup.
