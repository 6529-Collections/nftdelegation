// SPDX-License-Identifier: MIT
pragma solidity ^0.8.18;

import {INFTDelegationRead} from "../smart_contracts/INFTDelegationRead.sol";

interface TokenCollection {
    function ownerOf(uint256 tokenId) external view returns (address);
}

/// Example policy for an ERC-721 allowlist. Only the configured collection and purpose 2 count.
contract MintEligibility {
    INFTDelegationRead public immutable registry;
    TokenCollection public immutable collection;

    constructor(INFTDelegationRead registry_, TokenCollection collection_) {
        registry = registry_;
        collection = collection_;
    }

    function eligible(uint256 tokenId, address delegate) external view returns (bool) {
        if (delegate == address(0)) return false;
        address vault = collection.ownerOf(tokenId);
        (address[] memory delegates, uint256[] memory expiries, bool[] memory all, uint256[] memory ids) =
            registry.retrieveDelegationAddressesTokensIDsandExpiredDates(vault, address(collection), 2);
        for (uint256 i; i < delegates.length; i++) {
            if (delegates[i] == delegate && expiries[i] > block.timestamp && (all[i] || ids[i] == tokenId)) {
                return true;
            }
        }
        return false;
    }
}
