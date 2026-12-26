// SPDX-License-Identifier: MIT
pragma solidity 0.8.19;

import {RegistryTest, Vm} from "./RegistryTest.sol";
import {DelegationManagementContract as Registry} from "../smart_contracts/DelegationManagement.sol";

// Two vaults and two recipients share a collection. Keep counts independently
// of the registry's array order, including repeated grants to the same pair.
contract Handler {
    Registry internal immutable registry;
    Vm internal immutable vm;
    address internal immutable collection;
    mapping(address => mapping(address => uint256)) public count;

    constructor(Registry registry_, Vm vm_, address collection_) {
        registry = registry_;
        vm = vm_;
        collection = collection_;
    }

    function pair(uint8 seed) internal pure returns (address from, address to) {
        return (address(uint160(10 + seed % 2)), address(uint160(20 + (seed / 2) % 2)));
    }

    function register(uint8 seed, uint256 token) external {
        (address from, address to) = pair(seed);
        vm.prank(from);
        registry.registerDelegationAddress(collection, to, type(uint256).max, 2, false, token);
        count[from][to]++;
    }

    function remove(uint8 seed) external {
        (address from, address to) = pair(seed);
        vm.prank(from);
        registry.revokeDelegationAddress(collection, to, 2);
        count[from][to] = 0;
    }

    function replace(uint8 seed) external {
        (address from, address to) = pair(seed);
        (, address next) = pair(seed ^ 2);
        vm.prank(from);
        registry.updateDelegationAddress(collection, to, next, type(uint256).max, 2, true, 0);
        count[from][to] = 0;
        count[from][next]++;
    }
}

contract RegistryInvariantTest is RegistryTest {
    Handler internal handler;

    function setUp() public override {
        super.setUp();
        handler = new Handler(registry, vm, COLLECTION);
    }

    function targetContracts() public view returns (address[] memory targets) {
        targets = new address[](1);
        targets[0] = address(handler);
    }

    function occurrences(address[] memory wallets, address target) internal pure returns (uint256 n) {
        for (uint256 i; i < wallets.length; i++) {
            if (wallets[i] == target) n++;
        }
    }

    function invariantBothIndexesAgreeWithPairCounts() public view {
        for (uint160 i = 10; i <= 11; i++) {
            address from = address(i);
            address[] memory outgoing = registry.retrieveDelegationAddresses(from, COLLECTION, 2);
            assert(outgoing.length == handler.count(from, address(20)) + handler.count(from, address(21)));
            for (uint160 j = 20; j <= 21; j++) {
                address to = address(j);
                address[] memory incoming = registry.retrieveDelegators(to, COLLECTION, 2);
                assert(incoming.length == handler.count(address(10), to) + handler.count(address(11), to));
                uint256 n = handler.count(from, to);
                assert(occurrences(outgoing, to) == n && occurrences(incoming, from) == n);
                assert(exists(from, COLLECTION, to, 2) == (n != 0));
            }
        }
    }
}
