// SPDX-License-Identifier: MIT
pragma solidity 0.8.19;

import {RegistryTest} from "./RegistryTest.sol";

contract RecordsTest is RegistryTest {
    function testEmptyReads() public view {
        assert(!registry.retrieveDelegatorStatusOfDelegation(VAULT, COLLECTION, 2));
        assert(!registry.retrieveDelegationAddressStatusOfDelegation(HOT, COLLECTION, 2));
        assert(!registry.retrieveTokenStatus(VAULT, COLLECTION, HOT, 2, 0));
        assert(!registry.retrieveStatusOfActiveDelegator(VAULT, COLLECTION, HOT, 100, 2));
        assert(registry.retrieveMostRecentDelegation(VAULT, COLLECTION, 2) == address(0));
        assert(registry.retrieveMostRecentDelegator(HOT, COLLECTION, 2) == address(0));
        assert(registry.retrieveActiveDelegations(VAULT, COLLECTION, 100, 2).length == 0);
        (address[] memory to,,,) = registry.retrieveDelegationAddressesTokensIDsandExpiredDates(VAULT, COLLECTION, 2);
        (address[] memory from,,,) = registry.retrieveDelegatorsTokensIDsandExpiredDates(HOT, COLLECTION, 2);
        assert(to.length == 0 && from.length == 0);
    }

    function testFuzzStoredRow(uint256 token, uint256 expiry, bool allTokens, uint16 seed) public {
        uint256 purpose = 1 + uint256(seed) % 999;
        vm.prank(VAULT);
        registry.registerDelegationAddress(COLLECTION, HOT, expiry, purpose, allTokens, token);
        {
            bytes32 key = registry.retrieveGlobalHash(VAULT, COLLECTION, HOT, purpose);
            assert(key == keccak256(abi.encodePacked(VAULT, COLLECTION, HOT, purpose)));
            (address from, address to, uint256 start, uint256 end, bool all, uint256 id) =
                registry.globalDelegationHashes(key, 0);
            assert(from == VAULT && to == HOT && start == 100 && end == expiry);
            assert(all == allTokens && id == (allTokens ? 0 : token));
        }
        assert(registry.retrieveTokenStatus(VAULT, COLLECTION, HOT, purpose, token) == !allTokens);
        assert(!registry.retrieveTokenStatus(VAULT, COLLECTION, HOT, purpose, token ^ 1));
        assert(registry.delegatorHashes(registry.retrieveLocalHash(VAULT, COLLECTION, purpose), 0) == HOT);
        assert(registry.delegationAddressHashes(registry.retrieveLocalHash(HOT, COLLECTION, purpose), 0) == VAULT);
    }

    function testFuzzActiveUsesStrictExpiry(uint256 expiry, uint256 date) public {
        vm.prank(VAULT);
        registry.registerDelegationAddress(COLLECTION, HOT, expiry, 2, true, 0);
        assert(registry.retrieveStatusOfActiveDelegator(VAULT, COLLECTION, HOT, date, 2) == (expiry > date));
        assert(registry.retrieveActiveDelegations(VAULT, COLLECTION, date, 2)[0] == (expiry > date ? HOT : address(0)));
        assert(registry.retrieveActiveDelegators(HOT, COLLECTION, date, 2)[0] == (expiry > date ? VAULT : address(0)));
        assert(exists(VAULT, COLLECTION, HOT, 2));
    }

    function testExpiryCompactsAndPadsWithoutDeleting() public {
        grant(VAULT, COLLECTION, HOT, 2);
        vm.prank(VAULT);
        registry.registerDelegationAddress(COLLECTION, SECOND, END + 1, 2, true, 0);
        vm.warp(END);
        address[] memory active = registry.retrieveActiveDelegations(VAULT, COLLECTION, END, 2);
        assert(active.length == 2 && active[0] == SECOND && active[1] == address(0));
        assert(!registry.retrieveStatusOfActiveDelegator(VAULT, COLLECTION, HOT, END, 2));
        assert(registry.retrieveStatusOfActiveDelegator(VAULT, COLLECTION, HOT, END - 1, 2));
        assert(registry.retrieveDelegatorStatusOfDelegation(VAULT, COLLECTION, 2));
        assert(registry.retrieveDelegationAddressStatusOfDelegation(HOT, COLLECTION, 2));
    }

    function testRepeatedPairRetainsAlignedRowsUntilRevocation() public {
        grant(VAULT, COLLECTION, HOT, 2);
        grant(VAULT, COLLECTION, SECOND, 2);
        grant(OTHER, COLLECTION, HOT, 2);
        vm.prank(VAULT);
        registry.registerDelegationAddress(COLLECTION, HOT, END + 1, 2, false, 42);
        assert(registry.retrieveTokenStatus(VAULT, COLLECTION, HOT, 2, 42));
        address[] memory active = registry.retrieveActiveDelegations(VAULT, COLLECTION, END, 2);
        assert(active.length == 3 && active[0] == HOT && active[1] == address(0) && active[2] == address(0));
        active = registry.retrieveActiveDelegators(HOT, COLLECTION, END, 2);
        assert(active.length == 3 && active[0] == VAULT && active[1] == address(0) && active[2] == address(0));
        checkRows(true);
        checkRows(false);
        revoke(VAULT, COLLECTION, HOT, 2);
        assert(!exists(VAULT, COLLECTION, HOT, 2));
        address[] memory to = registry.retrieveDelegationAddresses(VAULT, COLLECTION, 2);
        address[] memory from = registry.retrieveDelegators(HOT, COLLECTION, 2);
        assert(to.length == 1 && to[0] == SECOND);
        assert(from.length == 1 && from[0] == OTHER);
        assert(exists(VAULT, COLLECTION, SECOND, 2) && exists(OTHER, COLLECTION, HOT, 2));
    }

    function checkRows(bool outgoing) internal view {
        (address[] memory wallets, uint256[] memory expiry, bool[] memory all, uint256[] memory ids) = outgoing
            ? registry.retrieveDelegationAddressesTokensIDsandExpiredDates(VAULT, COLLECTION, 2)
            : registry.retrieveDelegatorsTokensIDsandExpiredDates(HOT, COLLECTION, 2);
        assert(wallets.length == 3 && expiry.length == 3 && all.length == 3 && ids.length == 3);
        assert(wallets[0] == (outgoing ? SECOND : OTHER));
        assert(wallets[1] == (outgoing ? HOT : VAULT) && wallets[2] == wallets[1]);
        assert(expiry[1] == END && all[1] && ids[1] == 0);
        assert(expiry[2] == END + 1 && !all[2] && ids[2] == 42);
    }

    function testLatestUsesRegistrationTimeEvenAfterExpiry() public {
        grant(VAULT, COLLECTION, HOT, 2);
        grant(VAULT, COLLECTION, SECOND, 2);
        assert(registry.retrieveStatusOfMostRecentDelegation(VAULT, COLLECTION, SECOND, 2));
        vm.warp(200);
        vm.prank(VAULT);
        registry.registerDelegationAddress(COLLECTION, HOT, 201, 2, false, 42);
        grant(OTHER, COLLECTION, HOT, 2);
        vm.warp(202);
        assert(registry.retrieveMostRecentDelegation(VAULT, COLLECTION, 2) == HOT);
        assert(registry.retrieveMostRecentDelegator(HOT, COLLECTION, 2) == OTHER);
        revoke(VAULT, COLLECTION, HOT, 2);
        assert(registry.retrieveMostRecentDelegation(VAULT, COLLECTION, 2) == SECOND);
    }

    function testExactQueriesDoNotExpandAll() public {
        grant(VAULT, ALL, HOT, 1);
        assert(exists(VAULT, ALL, HOT, 1));
        assert(!exists(VAULT, COLLECTION, HOT, 1));
        assert(!exists(VAULT, ALL, HOT, 2));
        assert(!registry.retrieveSubDelegationStatus(VAULT, ALL, HOT));
        assert(!registry.checkConsolidationStatus(VAULT, HOT, ALL));
    }

    function testUseCaseBoundsAndPublicCounter() public {
        assert(registry.useCaseCounter() == 999);
        vm.expectRevert(bytes(""));
        grant(VAULT, COLLECTION, HOT, 0);
        vm.expectRevert(bytes(""));
        grant(VAULT, COLLECTION, HOT, 1000);
        vm.prank(OTHER);
        registry.updateUseCaseCounter();
        assert(registry.useCaseCounter() == 1000);
        grant(VAULT, COLLECTION, HOT, 1000);
        assert(exists(VAULT, COLLECTION, HOT, 1000));
    }
}
