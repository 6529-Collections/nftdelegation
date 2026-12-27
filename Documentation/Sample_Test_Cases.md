# Try NFTDelegation locally

## First run

Install Foundry v1.7.1. Clone the repository and run an end-to-end example on an
in-memory EVM. No public RPC, wallet, funds or external Solidity libraries are needed.

```sh
git clone https://github.com/6529-Collections/nftdelegation.git
cd nftdelegation
forge build
forge test --match-test testAllowlistWalkthrough -vvvv
```

Expect one passing test. In the trace, follow the first registration for token 7.
The delegate qualifies for 7 and fails for 8. Moving 7 away from the vault removes
eligibility. After the token returns, the vault switches to a new delegate for all
tokens and then revokes. Inspect [the test](../test/Integration.t.sol) alongside
[the example](../examples/MintEligibility.sol).

## Try the calls yourself

In a local Solidity VM such as Remix VM, compile
[DelegationManagement.sol](../smart_contracts/DelegationManagement.sol) with
Solidity 0.8.19 and the optimizer at 200 runs. Deploy `DelegationManagementContract`
in the VM. Pick three local accounts A, B and M. Use `C` for a sample collection
address and `E` for a timestamp in seconds later than the VM's current time.
Substitute actual addresses and numbers in the calls below. Start each numbered
case with a fresh registry, including the setup in its row.

### Register a delegation

| Case | Call from A | Expected result |
| --- | --- | --- |
| 1 | `registerDelegationAddress(C, B, E, 1, true, 0)` | `retrieveDelegationAddresses(A, C, 1)` returns [B]. Querying 2 returns an empty list |
| 2 | `registerDelegationAddress(C, B, E, 3, false, 42)` | `retrieveTokenStatus(A, C, B, 3, 42)` is true and token 43 is false |
| 3 | Repeat case 2 with 50 in place of 3 | 50 is reserved but accepted. Try 0 and 1000 on a fresh deployment to see the lower and upper bound reverts |
| 4 | `registerDelegationAddress(C, M, E, 998, true, 0)` | `retrieveSubDelegationStatus(A, C, M)` is true |
| 5 | `registerDelegationAddress(C, B, E, 999, true, 0)` | `checkConsolidationStatus(A, B, C)` is still false |

### Revoke a delegation

6. Set up case 2. A calls `revokeDelegationAddress(C, B, 3)`. The token check now returns false.

### Update a delegation

7. Set up case 1. A calls `updateDelegationAddress(C, B, M, E, 1, true, 0)`.
   The outgoing list now contains only M.

### Register a delegation with sub-delegation rights

8. Set up case 4. M calls `registerDelegationAddressUsingSubDelegation(A, C, B, E, 2, true, 0)`.
   Check `retrieveDelegators(B, C, 2)`. It returns A.

### Revoke a delegation with sub-delegation rights

9. Set up cases 1 and 4. M calls `revokeDelegationAddressUsingSubdelegation(A, C, B, 1)`.
   The outgoing list for A and use case 1 becomes empty.

### Check consolidation status

10. Set up case 5. B calls `registerDelegationAddress(C, A, E, 999, true, 0)`.
    The consolidation check now returns true in both directions.

### Retrieve delegators

11. A and M each call `registerDelegationAddress(C, B, E, 4, true, 0)` in that order.
    `retrieveDelegators(B, C, 4)` returns [A, M].
12. Repeat case 11 with expiry `E + 1` for M. `retrieveActiveDelegators(B, C, E, 4)`
    returns M followed by the zero address. The ordinary list still contains A and M.

### Using locks

For each of these cases, have B set the lock and A attempt case 2. Expect the write
to revert. Repeat the lock call with `false` and verify that the write succeeds.

13. `setGlobalLock(true)` applies to every collection.
14. `setCollectionLock(C, true)` leaves another collection available.
15. `setCollectionUsecaseLock(C, 3, true)` leaves use case 2 available on C.

See [the test map](Architecture.md) for automated coverage and [the testing guide](Testing.md)
for additional commands.
