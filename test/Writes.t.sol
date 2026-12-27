// SPDX-License-Identifier: MIT
pragma solidity 0.8.19;

import {RegistryTest} from "./RegistryTest.sol";

contract WritesTest is RegistryTest {
    event RegisterDelegation(
        address indexed from, address indexed collection, address indexed to, uint256 purpose, bool all, uint256 token
    );
    event RevokeDelegation(address indexed from, address indexed collection, address indexed to, uint256 purpose);
    event UpdateDelegation(
        address indexed from,
        address indexed collection,
        address oldWallet,
        address indexed newWallet,
        uint256 purpose,
        bool all,
        uint256 token
    );

    function testUpdateEmitsOrderedEventsAndReplacesRows() public {
        grant(VAULT, COLLECTION, HOT, 2);
        grant(VAULT, COLLECTION, HOT, 2);
        vm.expectEmit(true, true, true, true, address(registry));
        emit RevokeDelegation(VAULT, COLLECTION, HOT, 2);
        vm.expectEmit(true, true, true, true, address(registry));
        emit RegisterDelegation(VAULT, COLLECTION, SECOND, 2, false, 7);
        vm.expectEmit(true, true, true, true, address(registry));
        emit UpdateDelegation(VAULT, COLLECTION, HOT, SECOND, 2, false, 7);
        vm.prank(VAULT);
        registry.updateDelegationAddress(COLLECTION, HOT, SECOND, END, 2, false, 7);
        assert(!exists(VAULT, COLLECTION, HOT, 2));
        assert(registry.retrieveDelegators(HOT, COLLECTION, 2).length == 0);
        assert(registry.retrieveTokenStatus(VAULT, COLLECTION, SECOND, 2, 7));
    }

    function testLockedReplacementRollsBackRevoke() public {
        grant(VAULT, COLLECTION, HOT, 2);
        vm.prank(SECOND);
        registry.setGlobalLock(true);
        vm.expectRevert(bytes(""));
        vm.prank(VAULT);
        registry.updateDelegationAddress(COLLECTION, HOT, SECOND, END, 2, false, 7);
        assert(exists(VAULT, COLLECTION, HOT, 2) && !exists(VAULT, COLLECTION, SECOND, 2));
        assert(registry.retrieveDelegators(HOT, COLLECTION, 2)[0] == VAULT);
    }

    function batch(uint256 n, uint256 tokenCount, bool remove) internal {
        address[] memory collections = new address[](n);
        address[] memory recipients = new address[](n);
        uint256[] memory purposes = new uint256[](n);
        uint256[] memory expiry = new uint256[](n);
        for (uint160 i; i < n; i++) {
            collections[i] = COLLECTION;
            recipients[i] = address(100 + i);
            purposes[i] = 2;
            expiry[i] = END;
        }
        vm.prank(VAULT);
        if (remove) {
            registry.batchRevocations(collections, recipients, purposes);
        } else {
            registry.batchDelegations(
                collections, recipients, expiry, purposes, new bool[](n), new uint256[](tokenCount)
            );
        }
    }

    function testFuzzBatchRoundTrip(uint8 seed) public {
        uint256 n = seed % 6;
        batch(n, n, false);
        assert(registry.retrieveDelegationAddresses(VAULT, COLLECTION, 2).length == n);
        for (uint160 i; i < n; i++) {
            assert(registry.retrieveTokenStatus(VAULT, COLLECTION, address(100 + i), 2, 0));
        }
        batch(n, n, true);
        assert(registry.retrieveDelegationAddresses(VAULT, COLLECTION, 2).length == 0);
        for (uint160 i; i < n; i++) {
            assert(registry.retrieveDelegators(address(100 + i), COLLECTION, 2).length == 0);
        }
    }

    function testBatchLimitAndAtomicity() public {
        vm.expectRevert(bytes(""));
        batch(6, 6, false);
        vm.expectRevert(bytes(""));
        batch(6, 6, true);
        vm.expectRevert(abi.encodeWithSignature("Panic(uint256)", 0x32));
        batch(2, 1, false);
        assert(!exists(VAULT, COLLECTION, address(100), 2));
        vm.prank(address(104));
        registry.setGlobalLock(true);
        vm.expectRevert(bytes(""));
        batch(5, 5, false);
        assert(registry.retrieveDelegationAddresses(VAULT, COLLECTION, 2).length == 0);
        assert(registry.retrieveDelegators(address(100), COLLECTION, 2).length == 0);
    }
}
