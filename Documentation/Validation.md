# Validation record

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
