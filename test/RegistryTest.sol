// SPDX-License-Identifier: MIT
pragma solidity 0.8.19;

import {DelegationManagementContract as Registry} from "../smart_contracts/DelegationManagement.sol";

interface Vm {
    function prank(address sender) external;
    function warp(uint256 timestamp) external;
    function expectRevert(bytes calldata reason) external;
    function expectEmit(bool topic1, bool topic2, bool topic3, bool data, address emitter) external;
}

abstract contract RegistryTest {
    Vm internal constant vm = Vm(address(uint160(uint256(keccak256("hevm cheat code")))));
    address internal constant ALL = 0x8888888888888888888888888888888888888888;
    address internal constant COLLECTION = address(0xCAFE);
    address internal constant OTHER = address(0xBEEF);
    address internal constant VAULT = address(0xA1);
    address internal constant HOT = address(0xB1);
    address internal constant SECOND = address(0xB2);
    address internal constant MANAGER = address(0xC1);
    uint256 internal constant END = 1000;

    Registry internal registry;

    function setUp() public virtual {
        vm.warp(100);
        registry = new Registry();
    }

    function grant(address from, address collection, address to, uint256 purpose) internal {
        vm.prank(from);
        registry.registerDelegationAddress(collection, to, END, purpose, true, 0);
    }

    function revoke(address from, address collection, address to, uint256 purpose) internal {
        vm.prank(from);
        registry.revokeDelegationAddress(collection, to, purpose);
    }

    function exists(address from, address collection, address to, uint256 purpose) internal view returns (bool) {
        return registry.retrieveGlobalStatusOfDelegation(from, collection, to, purpose);
    }
}
