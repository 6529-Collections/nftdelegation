# Reading a delegation from Solidity

Import [INFTDelegationRead](../INFTDelegationRead.sol) and bind it to the registry
on the intended chain. Given a vault, a collection and a caller, the following
queries answer different questions.

```solidity
address[] memory vaults = registry.retrieveDelegators(msg.sender, collection, 2);
bool recorded = registry.retrieveGlobalStatusOfDelegation(vault, collection, msg.sender, 2);
bool active = registry.retrieveStatusOfActiveDelegator(vault, collection, msg.sender, block.timestamp, 2);
```

The first two include expired entries. The third asks whether the vault has any
unexpired row for this caller, regardless of token. Use the [compiled example](../../examples/MintEligibility.sol)
for token-specific decisions and the [read reference](../../Documentation/Retrieve_Functions.md)
for the full query semantics.
