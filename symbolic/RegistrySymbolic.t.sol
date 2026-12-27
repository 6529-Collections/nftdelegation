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

    function check_recipientLocks(bool global, bool collection, bool purpose, bool across) public {
        address receiver = address(this);
        registry.setGlobalLock(global);
        registry.setCollectionLock(COLLECTION, collection);
        registry.setCollectionUsecaseLock(COLLECTION, 2, purpose);
        registry.setCollectionUsecaseLock(0x8888888888888888888888888888888888888888, 2, across);
        (bool ok,) = address(registry)
            .call(abi.encodeCall(registry.registerDelegationAddress, (COLLECTION, receiver, 100, 2, true, 0)));
        assert(ok == !(global || collection || purpose || across));
        assert(registry.retrieveGlobalStatusOfDelegation(receiver, COLLECTION, receiver, 2) == ok);
    }

    function check_replacement(bool all, uint256 token, uint256 expiry) public {
        address next = address(789);
        registry.registerDelegationAddress(COLLECTION, HOT, 0, 2, true, 0);
        registry.updateDelegationAddress(COLLECTION, HOT, next, expiry, 2, all, token);
        assert(!registry.retrieveGlobalStatusOfDelegation(address(this), COLLECTION, HOT, 2));
        assert(registry.retrieveDelegators(HOT, COLLECTION, 2).length == 0);
        bytes32 key = registry.retrieveGlobalHash(address(this), COLLECTION, next, 2);
        (address from, address to,, uint256 end, bool scope, uint256 id) = registry.globalDelegationHashes(key, 0);
        assert(from == address(this) && to == next && end == expiry);
        assert(scope == all && id == (all ? 0 : token));
    }

    function check_revokePair(uint256 token, bool all) public {
        registry.registerDelegationAddress(COLLECTION, HOT, 0, 2, all, token);
        registry.registerDelegationAddress(COLLECTION, HOT, 1, 2, true, 0);
        registry.registerDelegationAddress(COLLECTION, HOT, 1, 3, true, 0);
        registry.revokeDelegationAddress(COLLECTION, HOT, 2);
        assert(!registry.retrieveGlobalStatusOfDelegation(address(this), COLLECTION, HOT, 2));
        assert(registry.retrieveDelegators(HOT, COLLECTION, 2).length == 0);
        assert(registry.retrieveDelegationAddresses(address(this), COLLECTION, 2).length == 0);
        assert(registry.retrieveGlobalStatusOfDelegation(address(this), COLLECTION, HOT, 3));
    }
}
