# Integrating NFTDelegation

An application chooses which rights a row conveys. 6529 now reads its own delegation and
consolidation state from 6529chain. This guide is for independent users of NFTDelegation.

## Example policy for a mint

The [working Solidity example](../examples/MintEligibility.sol) accepts an explicit
minting grant (2) for one ERC-721 collection. Its [integration tests](../test/Integration.t.sol)
deploy the registry, set a token owner, delegate token 7, change the owner, replace the
delegate and revoke. Run them from the repository root.

```sh
forge test --match-contract IntegrationTest -vvvv
```

1. Bind the registry and token collection to the intended network. Use the connected caller
   as the delegate. For an off-chain service, authenticate the wallet first.
2. Read `ownerOf(tokenId)` from the collection. Use the current owner as the vault.
   A transfer changes whose grants matter. An unknown token may make the collection revert.
3. Read `retrieveDelegationAddressesTokensIDsandExpiredDates(vault, collection, 2)`.
   At the same index require the expected delegate, expiry strictly after the block time,
   and either the all-tokens flag or the requested token ID.
4. Decide who receives the mint and how to track claims. For example, a once-per-token
   mint can record the collection and token ID as claimed before minting to the vault.
   The example only evaluates eligibility. It never mints, consumes a claim or transfers assets.

**Why one row matters.** Suppose the same wallet has an expired grant for token 7
and a current grant for token 8. A token lookup for 7 and an active-wallet lookup can
both return true. Only token 8 qualifies. The test `testExpiryAndTokenMustMatchOnOneRow`
exercises that exact case.

## Broader policies

The example accepts only an exact collection and action. To accept wider grants, decide
which additional pairs of collection and [use case](Use_Cases.md) qualify. Query each
pair independently. For example, accepting any collection for minting adds the
all-collections address with use case 2. A global grant for 1 is a separate policy choice.
Keep 998 and 999 separate from ordinary actions.

Use the [read interface](../smart_contracts/INFTDelegationRead.sol) for application queries
and the [write interface](../smart_contracts/INFTDelegationWrite.sol) for transactions.
A contract that calls a direct write becomes the delegator. To record a wallet's own grant,
have that wallet call the registry directly.

## Wallets and indexers

- Show the chain, registry, vault, delegate, collection, action, expiry in UTC and token
  scope before signing. A lock controls new incoming grants. Use revocation to remove existing ones.
- Query at one block for a consistent view. Treat failed reads as unknown. Refresh before
  acting and invalidate cached results after writes, expiry, transfers or a chain reorganization.
- Repeated registrations are distinct rows. Count by the full pair key and clear the key
  on revocation. For manager events use `delegator` as the vault and `from` as the operator.
  The update event summarizes the preceding revoke and registration. Do not add a second row.
- Registration logs omit expiry. Read the [detailed rows](Retrieve_Functions.md) for the
  current policy decision. Locks and counter changes have no dedicated events.
- List reads can be expensive for large histories. The detailed and active getters compare
  pairs in nested loops. Measure costs for your workload before calling them inside a transaction.

See the [architecture and rule map](Architecture.md) for the state model and test coverage.
