// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/**
 * @title NotarizationEmitter
 * @notice Collects transfer records and emits BatchReady every N blocks.
 *         The Python oracle relay watches for BatchReady to trigger Algorand anchoring.
 */
contract NotarizationEmitter {

    address public wallet;
    address public owner;

    uint256 public batchInterval;   // blocks between batches (e.g. 50)
    uint256 public lastBatchBlock;
    uint256 public pendingCount;
    uint256 public batchId;

    struct TxRecord {
        bytes32 txHash;
        address from;
        address to;
        uint256 amount;
        uint8   threatScore;
        uint256 blockNumber;
    }

    // batchId => records (kept for off-chain reading via getLogs)
    mapping(uint256 => TxRecord[]) private batchRecords;

    event TransferLogged(
        uint256 indexed batchId,
        bytes32 txHash,
        address indexed from,
        address indexed to,
        uint256 amount,
        uint8   threatScore,
        uint256 blockNumber
    );

    event BatchReady(
        uint256 indexed batchId,
        uint256 fromBlock,
        uint256 toBlock,
        uint256 count
    );

    modifier onlyWallet() {
        require(msg.sender == wallet, "NotarizationEmitter: only wallet");
        _;
    }

    modifier onlyOwner() {
        require(msg.sender == owner, "NotarizationEmitter: not owner");
        _;
    }

    constructor(address _wallet, uint256 _interval) {
        wallet         = _wallet;
        batchInterval  = _interval;
        lastBatchBlock = block.number;
        owner          = msg.sender;
    }

    /// @notice Called by PQCWallet after each successful transfer
    function logTransfer(
        bytes32 txHash,
        address from,
        address to,
        uint256 amount,
        uint8   threatScore
    ) external onlyWallet {
        batchRecords[batchId].push(TxRecord(
            txHash, from, to, amount, threatScore, block.number
        ));
        pendingCount++;

        emit TransferLogged(batchId, txHash, from, to, amount, threatScore, block.number);

        // Fire batch when interval reached or count threshold hit
        if (block.number >= lastBatchBlock + batchInterval || pendingCount >= 100) {
            emit BatchReady(batchId, lastBatchBlock, block.number, pendingCount);
            lastBatchBlock = block.number;
            pendingCount   = 0;
            batchId++;
        }
    }

    function getBatchSize(uint256 _batchId) external view returns (uint256) {
        return batchRecords[_batchId].length;
    }

    function setBatchInterval(uint256 _interval) external onlyOwner {
        batchInterval = _interval;
    }

    function setWallet(address _wallet) external onlyOwner {
        wallet = _wallet;
    }
}
