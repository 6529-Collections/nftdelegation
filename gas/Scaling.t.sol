// SPDX-License-Identifier: MIT
pragma solidity 0.8.19;

import {RegistryTest} from "../test/RegistryTest.sol";

contract ScalingTest is RegistryTest {
    event Sample(uint256 size, uint256 plain, uint256 active, uint256 latest);

    function testReadCostsByListSize() public {
        uint256[4] memory sizes = [uint256(1), 8, 32, 64];
        uint256[4] memory limits = [uint256(8500), 48000, 260000, 720000];
        uint160 count;
        for (uint256 i; i < sizes.length; ++i) {
            while (count < sizes[i]) {
                grant(VAULT, COLLECTION, address(100 + count), 2);
                ++count;
            }
            measure(count, limits[i]);
        }
    }

    // These are warm reads after registration in the same transaction.
    function measure(uint256 count, uint256 limit) internal {
        uint256 start = gasleft();
        address[] memory all = registry.retrieveDelegationAddresses(VAULT, COLLECTION, 2);
        uint256 plain = start - gasleft();
        start = gasleft();
        address[] memory active = registry.retrieveActiveDelegations(VAULT, COLLECTION, 100, 2);
        uint256 filtered = start - gasleft();
        start = gasleft();
        address latest = registry.retrieveMostRecentDelegation(VAULT, COLLECTION, 2);
        uint256 recent = start - gasleft();

        assert(all.length == count && active.length == count);
        assert(latest == address(uint160(99 + count)) && active[count - 1] == latest);
        emit Sample(count, plain, filtered, recent);
        assert(plain <= 3000 + count * 540 && filtered <= limit && recent <= limit);
    }
}
