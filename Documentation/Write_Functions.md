# Writing to the registry

Use [INFTDelegationWrite](../smart_contracts/INFTDelegationWrite.sol) for exact Solidity
declarations. Below, `C` means the collection address, `D` the delegate address and `U` the
[use case](Use_Cases.md). All numbers, including use cases and token IDs, are `uint256`.
`expiry` is an absolute Unix timestamp in seconds. `all` and `locked` are booleans.

## Direct writes

<a id="registerDelegationAddress"></a>

### How to register a delegation address

The vault calls `registerDelegationAddress(C, D, expiry, U, all, tokenId)`.
Use `true, 0` for all tokens or `false, tokenId` for a specific token, including token zero.
For all collections use `0x8888888888888888888888888888888888888888`.
Each call appends a row. The recipient's locks apply. A successful call says nothing
about current NFT ownership or whether the timestamp lies in the future.

<a id="revokeDelegationAddress"></a>

### Revoke

The vault calls `revokeDelegationAddress(C, D, U)` to remove **every** row for this
pair and scope, including repeated registrations and different tokens. There is no
single-token revoke. Re-register the grants you want to keep.

<a id="updateDelegationAddress"></a>

### Replace

`updateDelegationAddress(C, oldDelegate, newDelegate, expiry, U, all, tokenId)`
revokes the old pair and registers one row for the new pair. The two steps are atomic.
An absent old pair does not prevent registration. Existing rows for a different new
delegate remain. To change collections or use cases, revoke and register separately.

<a id="batchDelegations"></a>
<a id="batchRevocations"></a>

### Batches

- `batchDelegations(collections, delegates, expiries, useCases, allTokens, tokenIds)`
- `batchRevocations(collections, delegates, useCases)`

Pass equally sized arrays of up to five entries. Each index describes one direct call.
The collection array controls the loop. An empty array does nothing, shorter companion
arrays cause an out-of-bounds revert and extra companion values are ignored.
If any entry reverts, the entire batch rolls back.

## Delegation management

<a id="registerDelegationAddressUsingSubDelegation"></a>

### How to register a delegation address using an address with sub-delegation rights

1. The vault registers the manager as `D` with use case 998 for the intended collection
   or all collections. Grant this role only to a wallet trusted to manage other grants.
2. The manager calls
   `registerDelegationAddressUsingSubDelegation(vault, C, D, expiry, U, all, tokenId)`.
   The resulting row belongs to the vault. The same locks and use case bounds apply.

<a id="revokeDelegationAddressUsingSubdelegation"></a>

The manager can call `revokeDelegationAddressUsingSubdelegation(vault, C, D, U)`.
Note the lowercase **d** in `Subdelegation` for revocation.

Manager authority depends on a 998 record being present. The registry does not enforce
its expiry or token scope for these writes. To end authority, revoke the applicable
998 entries, including any all-collections grant. Review grants already made separately.
Revoking the manager leaves those grants in place.

## Consolidation

For use case 999, wallet A registers B and B registers A. Each wallet can name
the specific collection or all collections. Removing one direction ends the link unless another
matching grant covers it. See [consolidation reads](Retrieve_Functions.md#checkConsolidationStatus).

## Incoming locks

The prospective recipient sets its own locks. Pass `false` to unset the same lock.
Locks affect future registrations and leave existing records in place.

<a id="setGlobalLock"></a>
<a id="setCollectionLock"></a>
<a id="setCollectionUsecaseLock"></a>

| Call | Scope |
| --- | --- |
| `setGlobalLock(locked)` | All incoming registrations |
| `setCollectionLock(C, locked)` | The named collection. Using the all-collections address sets the global lock |
| `setCollectionUsecaseLock(C, U, locked)` | The specified use case for C. With the all-collections address, the use case across collections. With use case 1, delegates to the collection lock |

## Use case counter

`updateUseCaseCounter()` increments the public upper bound by one. Anyone can call
it. Read `useCaseCounter()` on the registry to see the current value.

See the [read reference](Retrieve_Functions.md) and [event model](Architecture.md).
