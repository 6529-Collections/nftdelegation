# Validation record

## 27 December 2026

The [registry source at c69c27f](https://github.com/6529-Collections/nftdelegation/blob/c69c27fb20c53b43c03dfbee90404805714c249e/smart_contracts/DelegationManagement.sol)
and its Hardhat copy are unchanged. The tests below exercise version 5.20.15
on fresh local chains. See [testing](Testing.md) for the commands and scope.
The [previous run](#26-december-2026) includes the historical RPC checks.

| Local check | Result |
| --- | --- |
| Foundry 1.7.1 and Solidity 0.8.19 | 26 ordinary and fuzz cases and one invariant passed with seed `0x6529` |
| Deep profile, same seed | Four fuzz tests at 10,000 inputs each. The invariant completed 2,000 sequences and 512,000 calls without a revert. |
| [Historical builds](Deployments.md) | The 26 ordinary cases passed on each of the two reconstructed 0.8.18 runtimes. The seven recorded deployment fingerprints matched. |
| Hardhat and Node.js 22.12.0 | 119 passing cases, including 150 calls at seed 6529. The independent JavaScript model also matched all 1,000 calls at seed 1. |
| Coverage without the invariant | Registry 559/560 lines, 34/34 functions and 114/114 branches. Example 12/12 lines, 2/2 functions and 2/2 branches. |
| Mutation testing | All five focused edits and 80 of 97 systematic edits detected |
| [Symbolic checks](#symbolic-paths) | Six passed with Halmos 0.3.3 and Z3 |

These runs used local storage. No remote state was needed. The Ethereum and
Sepolia runtimes share one fingerprint. The other five networks share the
second. The two builds differ only in compiler metadata.

### List costs

The [gas test](../gas/Scaling.t.sol) registers distinct delegates for one
vault, collection and purpose. It measures three warm reads in order within
the same transaction. Each measurement includes the external call and decoding.
The list limit is 3,000 plus 540 gas per row. The final column gives the
limit for each of the other two reads.

| Rows | List | Active | Latest | Active or latest limit |
| ---: | ---: | ---: | ---: | ---: |
| 1 | 2,649 | 6,967 | 6,192 | 8,500 |
| 8 | 5,670 | 39,372 | 35,950 | 48,000 |
| 32 | 16,068 | 212,746 | 200,193 | 260,000 |
| 64 | 30,025 | 593,992 | 569,034 | 720,000 |

These budgets apply to the local optimized Paris build. Cold reads, repeated
pairs, longer lists and different gas schedules can give different costs.

### Decision tests

The [baseline](../test/snapshots/predicates.json) lists all 97 distinct edits.
The first run caught 77. New tests for empty list revocations and a global
manager acting for one vault caught three more. The final score was 82.5%.

All 17 surviving changes replaced `> 0` with `>= 0`. Eleven guard loops or
lookups in manager checks, revocations, token reads and status queries. Six
guard lookups by pairs drawn from existing indexes. The tested sequences
showed no difference in the asserted results. All remain in the denominator.
Their equivalence remains unproven.

### Symbolic paths

Each [check](../symbolic/RegistrySymbolic.t.sol) starts with a fresh registry.
These counts give successful paths over total paths. No path was blocked
and no loop reached its bound.

| Property | Paths | Inputs and scope |
| --- | ---: | --- |
| Purpose range | 3/3 | Initial counter, below, within and above the accepted range |
| Expiry | 2/2 | One record with an arbitrary expiry and query date |
| Token scope | 3/4 | All tokens or one ID, query with an arbitrary ID |
| Recipient locks | 5/9 | Four Boolean lock settings, one grant to the caller and its stored status |
| Replacement | 2/3 | One old grant, new token scope, ID and expiry |
| Revocation | 2/3 | Two grants to one recipient, with another purpose retained |

Only successful paths count toward the [required minimums](../tools/check_symbolic.py).
Each check uses fixed wallets and a bounded number of calls.
These checks do not prove behavior for arbitrary initial state or call sequences.

## 26 December 2026

The local tests on 26 December 2026 used the unchanged registry source from
[06db2ac](https://github.com/6529-Collections/nftdelegation/commit/06db2ac1825962b22dc0dc940ebd6bc1e84196ab).
The source header identifies version 5.20.15. See [testing](Testing.md) for
reproduction commands, test scope and limitations.

| Check | Observed result |
| --- | --- |
| Foundry v1.7.1, Solidity 0.8.19 | 21 ordinary and fuzz tests plus one stateful invariant passed |
| Default invariant | 256 sequences, 32,768 calls, zero reverts |
| Deep profile | Four fuzz tests at 10,000 runs each. The invariant passed 2,000 sequences with 512,000 calls and zero reverts |
| Hardhat, Node.js 22.12.0 | Six independent scenarios passed, including log replay |
| Registry coverage, excluding invariant | 559/560 lines, 674/675 statements, 114/114 branches, 34/34 functions |
| Allowlist example coverage | 12/12 lines, 17/17 statements, 2/2 branches, 2/2 functions |
| Mutation check | All five changes detected by their designated tests |
| Halmos 0.3.3 with Z3 | Three symbolic checks passed, with two expiry paths, four token paths and three use case paths |
| Compatibility | Both source copies, interface methods, ABI signatures and storage layout matched |
| Historical verification | All seven 5.20.15 creation transactions, runtime fingerprints and pinned counter reads passed. BNB Smart Chain used separate receipt and state providers |
| Ethereum fork | Executable runtime and getter checks passed at the recorded [Ethereum address](Deployments.md#version-52015) |

The uncovered registry line was the explicit zero initialization of `count` in
`revokeDelegationAddressUsingSubdelegation`. The manager revocation tests execute
the surrounding code. The registry's original NatSpec tags produce compiler warnings.
Foundry also warns when probing optional invariant configuration methods. Its handler
report showed calls to register, replace and remove.

The fork test used Ethereum block 26,710,889 (latest at the time of the check). The comparison excludes the final
53 bytes of each runtime, which contain compiler metadata and its length.
That test covered Ethereum alone. The separate [historical build check](Deployments.md)
compares the creation inputs, runtime code and pinned counter reads for all seven
5.20.15 deployments. These are local results. GitHub Actions runs separately.
