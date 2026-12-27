// SPDX-License-Identifier: MIT
pragma solidity 0.8.19;

import {DelegationManagementContract as Registry} from "../smart_contracts/DelegationManagement.sol";
import {INFTDelegationRead} from "../smart_contracts/INFTDelegationRead.sol";

contract EthereumTest {
    address internal constant DEPLOYMENT = 0x2202CB9c00487e7e8EF21e6d8E914B32e709f43d;

    // Both runtimes end in solc's IPFS metadata, including compiler version and a two-byte length.
    function executable(bytes memory code) internal pure returns (bytes32 digest) {
        require(code.length > 53 && code[code.length - 2] == 0 && code[code.length - 1] == 0x33);
        require(code[code.length - 53] == 0xa2 && code[code.length - 54] == 0xfe);
        assembly {
            digest := keccak256(add(code, 32), sub(mload(code), 53))
        }
    }

    function testEthereumRuntimeAndReads() public view {
        require(block.chainid == 1, "select an Ethereum mainnet fork");
        assert(executable(DEPLOYMENT.code) == executable(type(Registry).runtimeCode));
        assert(Registry(DEPLOYMENT).useCaseCounter() >= 999);
        INFTDelegationRead reader = INFTDelegationRead(DEPLOYMENT);
        assert(reader.retrieveGlobalLockStatus(address(this)) == Registry(DEPLOYMENT).globalLock(address(this)));
    }
}
