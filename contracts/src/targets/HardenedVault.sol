// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {PQVault} from "../fixkit/PQVault.sol";

/// @notice HardenedVault — the VulnerableVault concept with the Fix Kit
///         applied (SPEC §5.7). It is PQVault with a chain guard: the
///         reference target may only exist on diana testnet (9800) or a
///         local dev chain (31337). Expected campaign result: every
///         classical-only attack refused, 0 value moved, grade A.
contract HardenedVault is PQVault {
    constructor(address pqc_, address owner_, address guardian_, uint256 dailyBudget_, uint256 timelockDelay_)
        PQVault(pqc_, owner_, guardian_, dailyBudget_, timelockDelay_)
    {
        require(block.chainid == 9800 || block.chainid == 31337, "testnet/local only");
    }
}
