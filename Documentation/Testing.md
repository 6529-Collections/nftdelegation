# Testing NFTDelegation

Run these commands from the root. Use Foundry v1.7.1 and Python 3.12. Forge fetches
Solidity 0.8.19 on first use. Both toolchains target Paris with 200 optimizer runs.
The default suite needs no signer, public network or API key.

## Fast feedback

```sh
forge build
forge test --no-match-test "^invariant"
forge test --match-test "^invariant"
```

Run `forge test` for both groups together. To investigate one failure, pass its name,
for example `forge test --match-test testLockedReplacementRollsBackRevoke -vvvv`.
Save the seed or sequence from a failing campaign and reproduce it before changing
the code. Use `forge test --rerun` to rerun the last failures.

| Layer | Source | What the assertions cover |
| --- | --- | --- |
| Reads and fuzzing | [Records](../test/Records.t.sol) | Empty reads, both indexes, time boundaries, aligned rows, tokens and recency |
| Writes | [Writes](../test/Writes.t.sol) | Replacement, ordered events, zero to five batch entries and atomic rollback |
| Authority | [Authority](../test/Authority.t.sol) | Manager scope, both manager events, locks, reciprocal consolidation |
| Integration | [Integration](../test/Integration.t.sol) | The [compiled example](../examples/MintEligibility.sol) against a simulated collection and the actual registry |
| Stateful invariant | [Handler and model](../test/RegistryInvariant.t.sol) | Independent pair counts and both wallet indexes after each operation |
| Client and replay | [Hardhat](../hardhat/test/NFTD.test.js) | ethers calls, a fresh fixture per scenario and log replay for one vault and purpose |
| Symbolic | [Halmos harness](../symbolic/RegistrySymbolic.t.sol) | Purpose limits, expiry, token scope, locks, replacement and revocation |
| Deployment behavior | [Local reconstruction](../tools/registry_suite.py) | Both historical runtimes with fresh storage |
| Gas | [List sizes](../gas/Scaling.t.sol) | Warm reads for 1, 8, 32 and 64 rows |
| Fork | [Ethereum](../fork/Ethereum.t.sol) | Executable runtime comparison and sample reads from Ethereum mainnet |

The [rule map](Architecture.md#rule-and-test-map) names each Solidity check.
The [last validation record](Validation.md) gives results for a particular run.

## Hardhat

Use Node.js 22 with npm. From the root, run the following in a separate shell.

```sh
cd hardhat
npm ci
npm test
```

Hardhat compiles [its own copy](../hardhat/smart-contracts/NFTdelegation.sol).
The [contract check](../tools/check_contract.py) compares that source with
[the registry](../smart_contracts/DelegationManagement.sol) after normalizing line endings.
Each scenario starts from a clean fixture. The replay test checks event order and
reconstructs remaining pair counts. Expiry requires contract reads.

The [read](../hardhat/test/RegistryRead.test.js) and
[write](../hardhat/test/RegistryWrite.test.js) cases cover expiry, token scope,
manager authority, events and batch rollback. The [lock cases](../hardhat/test/RegistryLocks.test.js)
check the three public mapping getters against the status functions.

The [randomized test](../hardhat/test/RegistryModel.test.js) compares the
registry with a [list and lock model](../hardhat/scripts/registryModel.js).
After each call it compares acceptance, ordered events and the answers from
`retrieve*`, `checkConsolidationStatus` and `useCaseCounter` for two samples.
It also checks a fixed set of wallet, collection and use case combinations
after the last call.

The default run prints its seed and makes 150 calls. To repeat a failure,
use the reported seed and step count. Both must be positive integers.
For a longer run from `hardhat`, try the following command.

```sh
FUZZ_SEED=1 FUZZ_STEPS=1000 npx hardhat test test/RegistryModel.test.js
```

In PowerShell, set `$env:FUZZ_SEED = "1"` and `$env:FUZZ_STEPS = "1000"`
before running `npx hardhat test test/RegistryModel.test.js`. Run
`Remove-Item Env:FUZZ_SEED, Env:FUZZ_STEPS` afterwards.

## CI checks

[Registry checks](../.github/workflows/ci.yml) runs on pull requests and pushes
to main. It runs Hardhat separately and uses these checks alongside `forge test`.

```sh
python tools/check_docs.py
python -m unittest discover -s tools
python tools/predicates.py inventory
forge fmt --check test examples fork symbolic gas
forge build
python tools/check_contract.py
forge build smart_contracts/DelegationManagement.sol --use 0.8.18 --out cache/deployment --cache-path cache/solc-018
python tools/check_deployments.py
python tools/registry_suite.py
FOUNDRY_PROFILE=gas forge test -vvvv
forge coverage --no-match-test "^invariant" --report lcov --report summary
python tools/check_coverage.py
python tools/mutation.py
```

- [Documentation](../tools/check_docs.py) checks relative Markdown links and
  anchors and compares the test map with all Solidity test function names.
- [Contract compatibility](../tools/check_contract.py) checks the source mirror,
  interface methods and [ABI and storage snapshot](../test/snapshots/registry.txt).
  Only after reviewing an intended change, rebuild and run `python tools/check_contract.py --write`.
  Review and commit the snapshot diff alongside the change.
- [Deployment verification](Deployments.md#reproduce-the-checks) checks the 0.8.18
  build against the seven recorded fingerprints. The [local suite](../tools/registry_suite.py)
  reconstructs each distinct creation input with its recorded metadata digest.
  It deploys each in a temporary Foundry project, checks the runtime hash and
  repeats the ordinary tests from the 0.8.19 baseline. Each case starts with
  fresh state. The suite excludes the invariant. Live checks run separately by chain.
- [List costs](../gas/Scaling.t.sol) measure three warm reads after grants to
  distinct delegates. See the [results](Validation.md#list-costs) for the budgets.
- [Coverage](../tools/check_coverage.py) requires at least 99% of registry lines and
  100% of its functions and branches. The example requires 100% of all three.
  The checker pins the number of sites for each metric. Run the check immediately
  after generating LCOV. Invariants run separately.
- [Mutation](../tools/mutation.py) uses a temporary copy and a passing baseline.
  It changes one behavior at a time and requires a named test failure. A compiler
  error or a missing test fails the experiment.

## Extended checks

Only manual workflow runs add the deep profile, Halmos and the
[97 edits](#decision-tests). The default profile
uses 256 inputs per fuzz test and 256 sequences of 128 calls. Deep uses 10,000 inputs
and 2,000 sequences of 256 calls. Unexpected handler reverts fail either profile.

```sh
FOUNDRY_PROFILE=deep forge test
```

Use a separate Python environment with Halmos 0.3.3 for the symbolic checks.

```sh
python -m pip install halmos==0.3.3
python tools/check_symbolic.py
```

The [runner](../tools/check_symbolic.py) sets the symbolic profile. It checks
all six names, requires successful paths for each and rejects blocked paths,
loop cutoffs and counterexamples. A reverting path alone cannot pass a check.
See the [validation record](Validation.md#symbolic-paths) for the counts.

On PowerShell, set `$env:FOUNDRY_PROFILE = "deep"` or `"gas"` before running
the corresponding command without the profile prefix. Run
`Remove-Item Env:FOUNDRY_PROFILE` afterwards to return to the default suite.

## Decision tests

Run `python tools/predicates.py run` with the default profile.
The [runner](../tools/predicates.py) changes one comparison or logical operator
at a time in the registry. It covers single-line `if`, `else if`, `require` and
`return` statements. It skips loop headers, assignments and comments.
Each edit reverses an equality test, includes or excludes a boundary,
or switches between AND and OR.

Each temporary project runs the ordinary suite with 256 fuzz inputs per test
and seed `0x6529`. A passing baseline must cover every declared ordinary case.
Each edit must run the same tests. Compilation errors, missing tests, timeouts
and unclassified failures stop the run. An assertion, EVM revert, panic or
mismatch with an expected event or revert counts as a detection.
The score divides detected edits by distinct changed executables after
removing compiler metadata. Every previously detected edit must still fail a test.

The [record](../test/snapshots/predicates.json) pins the source digest after
line ending normalization, the location of each edit, the original cases,
one witness per detection, exclusions and survivors. Pull requests check the
inventory and [controls](../tools/test_evidence.py). To update the baseline
after reviewing the differences, use `python tools/predicates.py record`
and explain the changes in the pull request.

## Optional Ethereum fork

Use an Ethereum read endpoint. The fork test reads deployed code and calls getters.
It requires no private key and broadcasts no transactions. It runs separately from CI.

```sh
FOUNDRY_PROFILE=mainnet forge test --fork-url "$ETH_RPC_URL" -vv
```

On PowerShell, set `$env:FOUNDRY_PROFILE = "mainnet"` and use
`forge test --fork-url $env:ETH_RPC_URL -vv`. To reproduce an earlier block, add
`--fork-block-number` followed by the block number with an archive-capable provider.
The test compares both runtimes before the Solidity metadata trailer. It does not
establish identical compiler metadata, deployment inputs or state on other chains.

## What is not tested

The Foundry model covers direct writes for two vaults, two delegates, one collection and
one action. It does not model all cross-products of locks, manager calls and batches.
The Hardhat model samples those interactions across four wallets. It compares
list contents without assuming order and allows ties for the latest delegation.
Halmos checks bounded scenarios. The five focused edits and 97 decisions
cover selected changes. The suite does not establish gas bounds for arbitrary lists, authenticate wallet owners,
simulate reorgs, test a production mint or verify 6529chain behavior.
These checks do not constitute an independent audit.
