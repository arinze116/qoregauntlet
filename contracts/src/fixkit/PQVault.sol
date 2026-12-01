// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {PQGuard} from "./PQGuard.sol";

/// @notice PQVault — reference vault template built on PQGuard (SPEC §5.6).
///         Every value-moving or authority-changing operation requires an
///         ML-DSA-87 signature verified on-chain; `msg.sender` alone can do
///         nothing except deposit. As a second line of defence (against even
///         a stolen PQ key), instant withdrawals are bounded by a daily
///         budget and larger amounts must pass a timelock queue.
contract PQVault is PQGuard {
    bytes32 public constant OP_WITHDRAW = keccak256("WITHDRAW");
    bytes32 public constant OP_QUEUE_WITHDRAWAL = keccak256("QUEUE_WITHDRAWAL");
    bytes32 public constant OP_EXECUTE_WITHDRAWAL = keccak256("EXECUTE_WITHDRAWAL");
    bytes32 public constant OP_SET_OWNER = keccak256("SET_OWNER");
    bytes32 public constant OP_SET_GUARDIAN = keccak256("SET_GUARDIAN");
    bytes32 public constant OP_FREEZE = keccak256("FREEZE");
    bytes32 public constant OP_UNFREEZE = keccak256("UNFREEZE");

    address public owner;
    address public guardian;
    bool public frozen;

    uint256 public immutable dailyBudget;
    uint256 public immutable timelockDelay;

    mapping(uint256 => uint256) public instantSpentOnDay;
    uint256 public nextWithdrawalId;
    mapping(uint256 => QueuedWithdrawal) public queuedWithdrawals;

    struct QueuedWithdrawal {
        address to;
        uint256 amount;
        uint256 eta;
        bool executed;
        bool cancelled;
    }

    error VaultFrozen();
    error ExceedsInstantBudget();
    error WithdrawalNotReady();
    error WithdrawalAlreadyFinal();
    error ZeroAmount();

    event Deposited(address indexed from, uint256 amount);
    event Withdrawn(address indexed to, uint256 amount);
    event WithdrawalQueued(uint256 indexed id, address indexed to, uint256 amount, uint256 eta);
    event WithdrawalExecuted(uint256 indexed id, address indexed to, uint256 amount);
    event OwnerRotated(address indexed previous, address indexed next);
    event GuardianRotated(address indexed previous, address indexed next);
    event Frozen(address indexed by);
    event Unfrozen(address indexed by);

    constructor(
        address pqc_,
        address owner_,
        address guardian_,
        uint256 dailyBudget_,
        uint256 timelockDelay_
    ) PQGuard(pqc_, owner_) {
        if (owner_ == address(0)) revert PQZeroAddress();
        owner = owner_;
        guardian = guardian_;
        dailyBudget = dailyBudget_;
        timelockDelay = timelockDelay_;
    }

    receive() external payable {}

    function deposit() external payable {
        if (msg.value == 0) revert ZeroAmount();
        emit Deposited(msg.sender, msg.value);
    }

    function instantRemainingToday() public view returns (uint256) {
        uint256 spent = instantSpentOnDay[block.timestamp / 1 days];
        if (spent >= dailyBudget) return 0;
        return dailyBudget - spent;
    }

    /// @notice Instant withdrawal, bounded by the daily budget. PQ-signed.
    function withdraw(address to, uint256 amount, uint256 deadline, bytes calldata signature) external {
        if (frozen) revert VaultFrozen();
        if (amount == 0) revert ZeroAmount();
        if (amount > instantRemainingToday()) revert ExceedsInstantBudget();
        _pqcAuthorize(OP_WITHDRAW, abi.encode(to, amount), deadline, signature);
        instantSpentOnDay[block.timestamp / 1 days] += amount;
        (bool ok,) = payable(to).call{value: amount}("");
        require(ok, "transfer failed");
        emit Withdrawn(to, amount);
    }

    /// @notice Queue a withdrawal above the instant budget. PQ-signed.
    function queueWithdrawal(address to, uint256 amount, uint256 deadline, bytes calldata signature)
        external
        returns (uint256 id)
    {
        if (frozen) revert VaultFrozen();
        if (amount == 0) revert ZeroAmount();
        _pqcAuthorize(OP_QUEUE_WITHDRAWAL, abi.encode(to, amount), deadline, signature);
        id = nextWithdrawalId++;
        queuedWithdrawals[id] =
            QueuedWithdrawal({to: to, amount: amount, eta: block.timestamp + timelockDelay, executed: false, cancelled: false});
        emit WithdrawalQueued(id, to, amount, block.timestamp + timelockDelay);
    }

    /// @notice Execute a queued withdrawal after its timelock. PQ-signed.
    function executeWithdrawal(uint256 id, uint256 deadline, bytes calldata signature) external {
        if (frozen) revert VaultFrozen();
        QueuedWithdrawal storage w = queuedWithdrawals[id];
        if (w.executed || w.cancelled) revert WithdrawalAlreadyFinal();
        if (block.timestamp < w.eta) revert WithdrawalNotReady();
        _pqcAuthorize(OP_EXECUTE_WITHDRAWAL, abi.encode(id, w.to, w.amount), deadline, signature);
        w.executed = true;
        (bool ok,) = payable(w.to).call{value: w.amount}("");
        require(ok, "transfer failed");
        emit WithdrawalExecuted(id, w.to, w.amount);
    }

    /// @notice Rotate the owner (and with it the PQ controller). PQ-signed
    ///         by the current controller.
    function setOwner(address next, uint256 deadline, bytes calldata signature) external {
        _pqcAuthorize(OP_SET_OWNER, abi.encode(next), deadline, signature);
        address previous = owner;
        owner = next;
        _rotatePQController(next);
        emit OwnerRotated(previous, next);
    }

    /// @notice Rotate the guardian. PQ-signed by the controller.
    function setGuardian(address next, uint256 deadline, bytes calldata signature) external {
        _pqcAuthorize(OP_SET_GUARDIAN, abi.encode(next), deadline, signature);
        address previous = guardian;
        guardian = next;
        emit GuardianRotated(previous, next);
    }

    /// @notice Freeze the vault. PQ-signed by the guardian (or controller).
    function freeze(uint256 deadline, bytes calldata signature) external {
        address signer = guardian != address(0) ? guardian : pqController;
        _pqcAuthorizeFor(signer, OP_FREEZE, abi.encode(address(this)), deadline, signature);
        frozen = true;
        emit Frozen(signer);
    }

    /// @notice Unfreeze the vault. PQ-signed by the controller only.
    function unfreeze(uint256 deadline, bytes calldata signature) external {
        _pqcAuthorize(OP_UNFREEZE, abi.encode(address(this)), deadline, signature);
        frozen = false;
        emit Unfrozen(pqController);
    }
}
