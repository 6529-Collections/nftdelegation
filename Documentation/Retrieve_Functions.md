# Reading the registry

Use [INFTDelegationRead](../smart_contracts/INFTDelegationRead.sol) for common queries.
The [compiled contract](../test/snapshots/registry.txt) also exposes hash helpers, mapping
getters, the counter and a combined lock query.

Below, `V` is the delegator (vault), `D` the delegate, `C` the collection, `U` the
[use case](Use_Cases.md) and `t` a Unix timestamp in seconds. Addresses come first
in the order shown. All numeric arguments are `uint256`.

## Stored records

Ordinary reads use the exact collection and use case supplied. They include expired rows
and exclude revoked rows. To check eligibility, follow the [integrator guide](Integrators.md).

<a id="retrieveDelegationAddresses"></a>
<a id="retrieveDelegators"></a>
<a id="retrieveDelegatorStatusOfDelegation"></a>
<a id="retrieveDelegationAddressStatusOfDelegation"></a>
<a id="retrieveGlobalStatusOfDelegation"></a>
<a id="retrieveTokenStatus"></a>

| Query | Result |
| --- | --- |
| `retrieveDelegationAddresses(V, C, U)` | Outgoing delegates, one entry per registration |
| `retrieveDelegators(D, C, U)` | Incoming vaults, one entry per registration |
| `retrieveDelegatorStatusOfDelegation(V, C, U)` | Whether the outgoing list has entries |
| `retrieveDelegationAddressStatusOfDelegation(D, C, U)` | Whether the incoming list has entries |
| `retrieveGlobalStatusOfDelegation(V, C, D, U)` | Whether this exact pair has any rows |
| `retrieveTokenStatus(V, C, D, U, tokenId)` | Whether an explicit token row matches. All-token grants do not count |

<a id="retrieveDelegationAddressesTokensIDsandExpiredDates"></a>
<a id="retrieveDelegatorsTokensIDsandExpiredDates"></a>

### Detailed rows

`retrieveDelegationAddressesTokensIDsandExpiredDates(V, C, U)` returns delegates.
`retrieveDelegatorsTokensIDsandExpiredDates(D, C, U)` returns vaults.
Both return four parallel arrays in this order.

| Index | Type | Field |
| --- | --- | --- |
| 0 | `address[]` | Counterparty |
| 1 | `uint256[]` | Expiry |
| 2 | `bool[]` | All tokens |
| 3 | `uint256[]` | Token ID, stored as zero for all tokens |

Read the four values at the same row index. Each pair's rows are grouped together.
Ordering can differ from the simple lists. Revocation can reorder survivors.
An empty result contains four empty arrays.

## Activity and recency

<a id="retrieveActiveDelegations"></a>
<a id="retrieveActiveDelegators"></a>
<a id="retrieveStatusOfActiveDelegator"></a>

| Query | Result |
| --- | --- |
| `retrieveActiveDelegations(V, C, t, U)` | Delegates with expiry greater than t |
| `retrieveActiveDelegators(D, C, t, U)` | Vaults with expiry greater than t |
| `retrieveStatusOfActiveDelegator(V, C, D, t, U)` | Whether V appears in that incoming active list |

The active getters keep the original array length, pack matching addresses at the
front and fill the rest with zero addresses. Ignore zero entries and handle duplicates.
A date equal to expiry fails the test. No lower bound on registration time applies.
These getters filter current storage. For historical state query the intended block.

<a id="retrieveMostRecentDelegation"></a>
<a id="retrieveMostRecentDelegator"></a>
<a id="retrieveStatusOfMostRecentDelegation"></a>

| Query | Result |
| --- | --- |
| `retrieveMostRecentDelegation(V, C, U)` | Delegate with the latest registration timestamp |
| `retrieveMostRecentDelegator(D, C, U)` | Vault with the latest registration timestamp |
| `retrieveStatusOfMostRecentDelegation(V, C, D, U)` | Equality between D and the first query's result |

The last row visited wins a timestamp tie. The latest row can have expired.
The address getters return the zero address for an empty list.

## Special relationships

<a id="retrieveSubDelegationStatus"></a>

`retrieveSubDelegationStatus(V, C, D)` checks for a manager entry (998) at C only.
[Manager writes](Write_Functions.md#delegation-management) also consult the all-collections
scope. Query both scopes to display that authority.

<a id="checkConsolidationStatus"></a>

`checkConsolidationStatus(A, B, C)` checks for reciprocal 999 entries. Each direction
can match C or the all-collections address. The check is pairwise and does not follow
a chain of links. Both relationship checks use presence, regardless of expiry.

## Locks and low-level reads

<a id="retrieveGlobalLockStatus"></a>
<a id="retrieveCollectionLockStatus"></a>
<a id="retrieveCollectionUseCaseLockStatus"></a>

| Query | Result |
| --- | --- |
| `retrieveGlobalLockStatus(D)` | Global lock |
| `retrieveCollectionLockStatus(C, D)` | Collection lock, or global lock when C is all collections |
| `retrieveCollectionUseCaseLockStatus(C, D, U)` | Exact scope lock, or collection lock for use case 1 |
| `retrieveCollectionUseCaseLockStatusOneCall(C, D, U)` | Combines specific and all-collections use case locks. For 1 it reads the collection lock |

For a preflight, check the global, collection and combined use case locks.
`OneCall` alone does not combine all three levels.

`retrieveLocalHash(wallet, C, U)` returns the key for `delegatorHashes` (wallet is V)
or `delegationAddressHashes` (wallet is D). `retrieveGlobalHash(V, C, D, U)`
returns the key for `globalDelegationHashes(key, index)`. That getter returns
vault, delegate, registration time, expiry, all-tokens flag and token ID.
Use [the architecture guide](Architecture.md) for indexing details.
