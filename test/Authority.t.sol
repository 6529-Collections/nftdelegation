// SPDX-License-Identifier: MIT
pragma solidity 0.8.19;

import {RegistryTest} from "./RegistryTest.sol";

contract AuthorityTest is RegistryTest {
    event RegisterDelegationUsingSubDelegation(
        address indexed delegator,
        address from,
        address indexed collectionAddress,
        address indexed delegationAddress,
        uint256 useCase,
        bool allTokens,
        uint256 tokenId
    );
    event RevokeDelegationUsingSubDelegation(
        address indexed delegator,
        address from,
        address indexed collectionAddress,
        address indexed delegationAddress,
        uint256 useCase
    );

    function managedGrant(address collection) internal {
        vm.prank(MANAGER);
        registry.registerDelegationAddressUsingSubDelegation(VAULT, collection, HOT, END, 2, false, 42);
    }

    function managedRevoke(address collection) internal {
        vm.prank(MANAGER);
        registry.revokeDelegationAddressUsingSubdelegation(VAULT, collection, HOT, 2);
    }

    function testScopedManagerAndRevocation() public {
        grant(OTHER, COLLECTION, MANAGER, 998);
        grant(VAULT, COLLECTION, MANAGER, 998);
        assert(registry.retrieveSubDelegationStatus(VAULT, COLLECTION, MANAGER));
        vm.expectRevert(bytes(""));
        managedGrant(OTHER);
        vm.expectRevert(bytes(""));
        vm.prank(MANAGER);
        registry.registerDelegationAddressUsingSubDelegation(VAULT, COLLECTION, HOT, END, 0, true, 0);
        vm.expectRevert(bytes(""));
        managedRevoke(OTHER);
        vm.expectEmit(true, true, true, true, address(registry));
        emit RegisterDelegationUsingSubDelegation(VAULT, MANAGER, COLLECTION, HOT, 2, false, 42);
        managedGrant(COLLECTION);
        assert(registry.retrieveTokenStatus(VAULT, COLLECTION, HOT, 2, 42));
        assert(!exists(MANAGER, COLLECTION, HOT, 2));
        revoke(VAULT, COLLECTION, MANAGER, 998);
        vm.expectRevert(bytes(""));
        managedRevoke(COLLECTION);
        assert(exists(VAULT, COLLECTION, HOT, 2));
        grant(VAULT, COLLECTION, MANAGER, 998);
        vm.expectEmit(true, true, true, true, address(registry));
        emit RevokeDelegationUsingSubDelegation(VAULT, MANAGER, COLLECTION, HOT, 2);
        managedRevoke(COLLECTION);
        assert(!exists(VAULT, COLLECTION, HOT, 2));
    }

    function testGlobalManagerUsesVaultAndClearsAllPairRows() public {
        grant(OTHER, ALL, MANAGER, 998);
        vm.expectRevert(bytes(""));
        managedGrant(COLLECTION);
        grant(VAULT, ALL, MANAGER, 998);
        assert(!registry.retrieveSubDelegationStatus(VAULT, COLLECTION, MANAGER));
        assert(registry.retrieveSubDelegationStatus(VAULT, ALL, MANAGER));
        grant(OTHER, COLLECTION, HOT, 2);
        grant(VAULT, COLLECTION, SECOND, 2);
        vm.prank(MANAGER);
        registry.registerDelegationAddressUsingSubDelegation(VAULT, COLLECTION, HOT, END, 2, true, 0);
        managedGrant(COLLECTION);
        assert(registry.retrieveDelegators(HOT, COLLECTION, 2).length == 3);
        managedRevoke(COLLECTION);
        assert(!exists(VAULT, COLLECTION, HOT, 2));
        assert(registry.retrieveDelegators(HOT, COLLECTION, 2).length == 1);
        assert(registry.retrieveDelegationAddresses(VAULT, COLLECTION, 2).length == 1);
        assert(exists(OTHER, COLLECTION, HOT, 2) && exists(VAULT, COLLECTION, SECOND, 2));
    }

    function testManagerGrantIsPresenceBasedUntilRevoked() public {
        grant(VAULT, COLLECTION, MANAGER, 998);
        vm.warp(END);
        assert(registry.retrieveSubDelegationStatus(VAULT, COLLECTION, MANAGER));
        managedGrant(COLLECTION);
        assert(exists(VAULT, COLLECTION, HOT, 2));
        revoke(VAULT, COLLECTION, MANAGER, 998);
        vm.expectRevert(bytes(""));
        managedGrant(COLLECTION);
    }

    function testRecipientLocksApplyToBothWriters() public {
        grant(VAULT, COLLECTION, MANAGER, 998);
        vm.prank(HOT);
        registry.setGlobalLock(true);
        assert(registry.retrieveGlobalLockStatus(HOT));
        assert(registry.retrieveCollectionLockStatus(ALL, HOT));
        checkLocked();
        vm.prank(HOT);
        registry.setCollectionLock(ALL, false);
        vm.prank(HOT);
        registry.setCollectionUsecaseLock(COLLECTION, 1, true);
        assert(registry.retrieveCollectionLockStatus(COLLECTION, HOT));
        assert(registry.retrieveCollectionUseCaseLockStatus(COLLECTION, HOT, 1));
        assert(registry.retrieveCollectionUseCaseLockStatusOneCall(COLLECTION, HOT, 1));
        checkLocked();
        grant(VAULT, OTHER, HOT, 2);
        vm.prank(HOT);
        registry.setCollectionLock(COLLECTION, false);
        vm.prank(HOT);
        registry.setCollectionUsecaseLock(COLLECTION, 2, true);
        assert(registry.retrieveCollectionUseCaseLockStatus(COLLECTION, HOT, 2));
        checkLocked();
        grant(VAULT, COLLECTION, HOT, 3);
        vm.prank(HOT);
        registry.setCollectionUsecaseLock(COLLECTION, 2, false);
        vm.prank(HOT);
        registry.setCollectionUsecaseLock(ALL, 2, true);
        assert(!registry.retrieveCollectionUseCaseLockStatus(COLLECTION, HOT, 2));
        assert(registry.retrieveCollectionUseCaseLockStatusOneCall(COLLECTION, HOT, 2));
        checkLocked();
        assert(exists(VAULT, OTHER, HOT, 2));
        revoke(VAULT, OTHER, HOT, 2);
        assert(!exists(VAULT, OTHER, HOT, 2));
        vm.prank(HOT);
        registry.setCollectionUsecaseLock(ALL, 2, false);
        managedGrant(COLLECTION);
        assert(exists(VAULT, COLLECTION, HOT, 2));
    }

    function checkLocked() internal {
        vm.expectRevert(bytes(""));
        grant(VAULT, COLLECTION, HOT, 2);
        vm.expectRevert(bytes(""));
        managedGrant(COLLECTION);
        assert(!exists(VAULT, COLLECTION, HOT, 2));
    }

    function testFuzzConsolidationRequiresBothDirections(bool leftAll, bool rightAll) public {
        address left = leftAll ? ALL : COLLECTION;
        address right = rightAll ? ALL : COLLECTION;
        grant(VAULT, left, HOT, 999);
        assert(!registry.checkConsolidationStatus(VAULT, HOT, COLLECTION));
        grant(HOT, right, VAULT, 999);
        vm.warp(END);
        assert(registry.checkConsolidationStatus(VAULT, HOT, COLLECTION));
        assert(registry.checkConsolidationStatus(HOT, VAULT, COLLECTION));
        assert(registry.checkConsolidationStatus(VAULT, HOT, OTHER) == (leftAll && rightAll));
        revoke(HOT, right, VAULT, 999);
        assert(!registry.checkConsolidationStatus(VAULT, HOT, COLLECTION));
    }
}
