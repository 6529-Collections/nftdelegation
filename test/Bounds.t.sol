// SPDX-License-Identifier: MIT
pragma solidity 0.8.19;

import {RegistryTest} from "./RegistryTest.sol";

contract BoundsTest is RegistryTest {
    function testManagerPurposeBoundsAndTokenScope() public {
        grant(VAULT, COLLECTION, MANAGER, 998);
        vm.expectRevert(bytes(""));
        vm.prank(MANAGER);
        registry.registerDelegationAddressUsingSubDelegation(VAULT, COLLECTION, HOT, END, 1000, false, 7);
        vm.prank(MANAGER);
        registry.registerDelegationAddressUsingSubDelegation(VAULT, COLLECTION, HOT, END, 999, false, 7);
        assert(registry.retrieveTokenStatus(VAULT, COLLECTION, HOT, 999, 7));
        assert(!registry.retrieveTokenStatus(VAULT, COLLECTION, HOT, 999, 8));
    }

    function testEqualRegistrationTimesPreferLastDistinctRow() public {
        grant(VAULT, COLLECTION, HOT, 2);
        grant(VAULT, COLLECTION, SECOND, 2);
        grant(OTHER, COLLECTION, HOT, 2);
        assert(registry.retrieveMostRecentDelegation(VAULT, COLLECTION, 2) == SECOND);
        assert(registry.retrieveMostRecentDelegator(HOT, COLLECTION, 2) == OTHER);
    }

    function testManagerRevocationLeavesOtherPairs() public {
        grant(VAULT, COLLECTION, MANAGER, 998);
        grant(VAULT, ALL, MANAGER, 998);
        grant(VAULT, COLLECTION, HOT, 2);
        grant(VAULT, COLLECTION, SECOND, 2);
        grant(OTHER, COLLECTION, HOT, 2);
        vm.prank(MANAGER);
        registry.revokeDelegationAddressUsingSubdelegation(VAULT, COLLECTION, HOT, 2);
        assert(!exists(VAULT, COLLECTION, HOT, 2));
        address[] memory to = registry.retrieveDelegationAddresses(VAULT, COLLECTION, 2);
        address[] memory from = registry.retrieveDelegators(HOT, COLLECTION, 2);
        assert(to.length == 1 && to[0] == SECOND);
        assert(from.length == 1 && from[0] == OTHER);
    }

    function testGlobalManagerCanRevokeForSingleVault() public {
        grant(VAULT, ALL, MANAGER, 998);
        grant(VAULT, COLLECTION, HOT, 2);
        vm.prank(MANAGER);
        registry.revokeDelegationAddressUsingSubdelegation(VAULT, COLLECTION, HOT, 2);
        assert(!exists(VAULT, COLLECTION, HOT, 2));
    }

    function testEmptyListRevocationsEmitNoLogs() public {
        grant(VAULT, COLLECTION, MANAGER, 998);
        LogRecorder recorder = LogRecorder(address(vm));
        recorder.recordLogs();
        revoke(VAULT, COLLECTION, HOT, 2);
        vm.prank(MANAGER);
        registry.revokeDelegationAddressUsingSubdelegation(VAULT, COLLECTION, HOT, 2);
        assert(recorder.getRecordedLogs().length == 0);
    }
}

interface LogRecorder {
    struct Log {
        bytes32[] topics;
        bytes data;
        address emitter;
    }
    function recordLogs() external;
    function getRecordedLogs() external returns (Log[] memory);
}
