# ERC-721 mint eligibility

The [compiled Solidity example](../../examples/MintEligibility.sol) checks a current
owner's delegation using the [read interface](../INFTDelegationRead.sol). Its
[walkthrough](../../Documentation/Integrators.md) explains how to use the result.

```sh
forge test --match-contract IntegrationTest -vvvv
```

For an allowlist, configure the collection that makes a wallet eligible. Pass the
qualifying token ID and `msg.sender` to `eligible`. Choose the mint recipient and
claim limit independently. A vault mint can send the new token to the owner. Sending
it to the caller or a third party requires an explicit recipient policy.
Enumeration alone does not check expiry or token scope.
