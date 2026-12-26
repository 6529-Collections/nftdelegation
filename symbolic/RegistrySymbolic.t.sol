// SPDX-License-Identifier: MIT
pragma solidity 0.8.19;

import {DelegationManagementContract as Registry} from "../smart_contracts/DelegationManagement.sol";

contract RegistrySymbolic {
    Registry internal registry;
    address constant COLLECTION = address(123);
    address constant HOT = address(456);

    function setUp() public {
        registry = new Registry();
    }

    function check_useCaseRange(uint256 purpose) public {
        (bool ok,) = address(registry)
            .call(abi.encodeCall(registry.registerDelegationAddress, (COLLECTION, HOT, 0, purpose, true, 0)));
        assert(ok == (purpose > 0 && purpose <= 999));
    }

    function check_expiry(uint256 expiry, uint256 date) public {
        registry.registerDelegationAddress(COLLECTION, HOT, expiry, 2, true, 0);
        address[] memory active = registry.retrieveActiveDelegations(address(this), COLLECTION, date, 2);
        assert(active.length == 1);
        assert(active[0] == (date < expiry ? HOT : address(0)));
    }

    function check_tokenScope(bool all, uint256 id, uint256 query) public {
        registry.registerDelegationAddress(COLLECTION, HOT, 1000, 2, all, id);
        assert(registry.retrieveTokenStatus(address(this), COLLECTION, HOT, 2, query) == (!all && id == query));
    }
}
