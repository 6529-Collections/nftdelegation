// SPDX-License-Identifier: MIT
pragma solidity 0.8.19;

import {RegistryTest} from "./RegistryTest.sol";
import {INFTDelegationWrite} from "../smart_contracts/INFTDelegationWrite.sol";
import {INFTDelegationRead} from "../smart_contracts/INFTDelegationRead.sol";
import {MintEligibility, TokenCollection} from "../examples/MintEligibility.sol";

contract IntegrationTest is RegistryTest, TokenCollection {
    mapping(uint256 => address) public ownerOf;
    MintEligibility internal gate;
    INFTDelegationWrite internal writer;

    function setUp() public override {
        super.setUp();
        ownerOf[7] = VAULT;
        ownerOf[8] = VAULT;
        gate = new MintEligibility(INFTDelegationRead(address(registry)), this);
        writer = INFTDelegationWrite(address(registry));
    }

    function testAllowlistWalkthrough() public {
        assert(!gate.eligible(7, HOT));
        vm.prank(VAULT);
        writer.registerDelegationAddress(address(this), HOT, END, 2, false, 7);
        assert(gate.eligible(7, HOT) && !gate.eligible(8, HOT));
        assert(!gate.eligible(7, SECOND));
        assert(!gate.eligible(7, address(0)));
        ownerOf[7] = OTHER;
        assert(!gate.eligible(7, HOT));
        ownerOf[7] = VAULT;
        vm.prank(VAULT);
        writer.updateDelegationAddress(address(this), HOT, SECOND, END, 2, true, 0);
        assert(!gate.eligible(7, HOT) && gate.eligible(8, SECOND));
        vm.prank(VAULT);
        writer.revokeDelegationAddress(address(this), SECOND, 2);
        assert(!gate.eligible(8, SECOND));
    }

    function testRejectsActiveAllCollectionsGrant() public {
        grant(VAULT, ALL, HOT, 2);
        assert(registry.retrieveStatusOfActiveDelegator(VAULT, ALL, HOT, block.timestamp, 2));
        assert(!gate.eligible(7, HOT));
    }

    function testRejectsActiveAllUseCasesGrant() public {
        grant(VAULT, address(this), HOT, 1);
        assert(registry.retrieveStatusOfActiveDelegator(VAULT, address(this), HOT, block.timestamp, 1));
        assert(!gate.eligible(7, HOT));
    }

    function testExpiryAndTokenMustMatchOnOneRow() public {
        vm.prank(VAULT);
        writer.registerDelegationAddress(address(this), HOT, END, 2, false, 7);
        vm.prank(VAULT);
        writer.registerDelegationAddress(address(this), HOT, END + 10, 2, false, 8);
        grant(VAULT, ALL, HOT, 2);
        grant(VAULT, address(this), HOT, 1);
        vm.warp(END);
        assert(!gate.eligible(7, HOT));
        assert(gate.eligible(8, HOT));
        vm.warp(END + 10);
        assert(!gate.eligible(8, HOT));
    }
}
