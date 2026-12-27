# Architecture and rules

[DelegationManagementContract](../smart_contracts/DelegationManagement.sol) is a single
registry. It has no owner role, proxy, external NFT calls or asset custody. It records
claims by wallets. Each integrating application chooses what to honor.

## Data model

A **delegator** (vault) grants a **delegate** (hot wallet) a purpose on a collection.
A **manager** can write on the delegator's behalf. The **operator** is the address
that calls the registry (`msg.sender`). If a wallet calls through a contract, the
contract is the operator. In a manager event, `from` identifies the manager and
`delegator` identifies the vault.

| Index | Packed key, in order | Array entry |
| --- | --- | --- |
| `delegatorHashes` | vault, collection, use case | delegate |
| `delegationAddressHashes` | delegate, collection, use case | vault |
| `globalDelegationHashes` | vault, collection, delegate, use case | vault, delegate, registration time, expiry, all-tokens flag, token ID |

The registry hashes the packed key fields using `keccak256(abi.encodePacked(...))`.
Addresses are 20 bytes and use cases are 32 bytes. Each registration appends to all
three arrays. Revocation removes every matching pair entry from both wallet indexes
by swapping and popping, then clears the pair's detail array. Row numbers can change.
The [snapshot](../test/snapshots/registry.txt) records the public ABI and slot layout.

## Events and state

Direct writes emit `RegisterDelegation` and `RevokeDelegation`. A replacement emits
the underlying events and then `UpdateDelegation`. If the outgoing list was empty,
there is no revoke event. A revoke event alone does not establish a previous balance
of rows. Batch calls emit the individual events.

`RegisterDelegationUsingSubDelegation` and `RevokeDelegationUsingSubDelegation`
identify both vault and operator. The registration events report the input token ID
even when all tokens are selected and storage records zero. No event carries expiry.
See [indexing guidance](Integrators.md#wallets-and-indexers).

## Rule and test map

Each row links a behavior to a runnable test. The [documentation check](../tools/check_docs.py)
verifies the referenced names against the test sources.

| Behavior | Executable check |
| --- | --- |
| Missing records return empty arrays, false status or the zero address | `testEmptyReads` |
| Exact reads do not expand collection or action scope | `testExactQueriesDoNotExpandAll` |
| Each row preserves timestamps and normalizes the token field | `testFuzzStoredRow` |
| An active row has expiry strictly after the query time | `testFuzzActiveUsesStrictExpiry` |
| Active lists pack matches and pad with zero addresses | `testExpiryCompactsAndPadsWithoutDeleting` |
| Repeated pairs return aligned details and revoke as a group | `testRepeatedPairRetainsAlignedRowsUntilRevocation` |
| Latest means latest stored registration, even if expired | `testLatestUsesRegistrationTimeEvenAfterExpiry` |
| The first 999 purposes are available and anyone can raise the limit | `testUseCaseBoundsAndPublicCounter` |
| Managers act for the vault within collection scope | `testScopedManagerAndRevocation` |
| The all-collections manager grant applies across collections | `testGlobalManagerUsesVaultAndClearsAllPairRows` |
| Manager authority persists until revoked | `testManagerGrantIsPresenceBasedUntilRevoked` |
| Both direct and manager writes honor recipient locks | `testRecipientLocksApplyToBothWriters` |
| Consolidation requires reciprocal 999 grants with either scope on each side | `testFuzzConsolidationRequiresBothDirections` |
| Replacement orders its events and clears prior rows | `testUpdateEmitsOrderedEventsAndReplacesRows` |
| Failed replacement restores the original state | `testLockedReplacementRollsBackRevoke` |
| Zero through five entries round-trip | `testFuzzBatchRoundTrip` |
| Oversized or failed batches leave no partial writes | `testBatchLimitAndAtomicity` |
| Both wallet lists and pair presence match independent registration counts | `invariantBothIndexesAgreeWithPairCounts` |
| An allowlist follows the current token owner | `testAllowlistWalkthrough` |
| The allowlist requires the specific collection and purpose even for active grants | `testRejectsActiveAllCollectionsGrant`, `testRejectsActiveAllUseCasesGrant` |
| Token and expiry must match on the same row | `testExpiryAndTokenMustMatchOnOneRow` |
| A manager obeys purpose limits and token scope | `testManagerPurposeBoundsAndTokenScope` |
| Revocation removes only the chosen pair, including with a single global manager grant | `testManagerRevocationLeavesOtherPairs`, `testGlobalManagerCanRevokeForSingleVault` |
| Direct and managed revocations emit no logs for an empty outgoing list | `testEmptyListRevocationsEmitNoLogs` |
| Two distinct registrations at the same time select the last row in each example | `testEqualRegistrationTimesPreferLastDistinctRow` |
| Three list reads stay within measured budgets | `testReadCostsByListSize` |
| Lock combinations determine grant acceptance and storage | `check_recipientLocks` |
| Replacement preserves scope and expiry, and revocation clears a pair for one purpose | `check_replacement`, `check_revokePair` |
| The initial range, expiry and token predicates hold for symbolic inputs | `check_useCaseRange`, `check_expiry`, `check_tokenScope` |
| Ethereum executable bytes and sample getters agree with the build | `testEthereumRuntimeAndReads` |

See [testing](Testing.md) for the runners, the Hardhat log replay scenario and the
limits of these checks.
