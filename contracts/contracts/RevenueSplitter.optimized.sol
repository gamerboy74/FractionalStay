// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "./PropertyShare1155.sol";
import "./errors/CustomErrors.sol";

/**
 * @title RevenueSplitter (Optimized)
 * @dev Distributes rent revenue proportionally to property share holders
 * Gas optimizations:
 * - Cached storage reads
 * - Batch claim operations
 * - Optimized fee calculations
 */
contract RevenueSplitterOptimized is Ownable {
    using SafeERC20 for IERC20;

    // USDC token address (Arbitrum Sepolia)
    IERC20 public immutable usdc;
    PropertyShare1155 public immutable propertyToken;

    // Mapping from token ID to total amount deposited and distributed
    mapping(uint256 => uint256) public totalDeposited;

    // Mapping from token ID => holder address => total claimed
    mapping(uint256 => mapping(address => uint256)) public totalClaimed;

    // Platform fee (basis points, e.g., 300 = 3%)
    uint256 public platformFeeBps;
    address public feeRecipient;

    // Property managers (ward boys) assigned by admin
    mapping(uint256 => address) public propertyManagers;
    
    // Pending distributions - funds deposited by ward boy but not yet distributed
    mapping(uint256 => uint256) public pendingDistribution;

    // Events - optimized with indexed parameters
    event PropertyManagerAssigned(uint256 indexed tokenId, address indexed manager);
    event PropertyManagerRemoved(uint256 indexed tokenId, address indexed manager);
    
    event FundsDepositedByManager(
        uint256 indexed tokenId,
        address indexed manager,
        uint256 netAmount,
        uint256 grossRent,
        uint256 miscellaneousFee
    );
    
    event PayoutTriggered(
        uint256 indexed tokenId,
        uint256 grossAmount,
        uint256 platformFee,
        uint256 netForDistribution
    );

    event RewardClaimed(
        uint256 indexed tokenId,
        address indexed holder,
        uint256 amount
    );

    event PlatformFeeUpdated(uint256 newFeeBps);
    event FeeRecipientUpdated(address newRecipient);

    constructor(
        address _usdc,
        address _propertyToken,
        address initialOwner,
        uint256 _platformFeeBps,
        address _feeRecipient
    ) Ownable(initialOwner) {
        if (_platformFeeBps > 1000) revert FeeExceedsLimit();
        if (_feeRecipient == address(0)) revert InvalidAddress();
        usdc = IERC20(_usdc);
        propertyToken = PropertyShare1155(_propertyToken);
        platformFeeBps = _platformFeeBps;
        feeRecipient = _feeRecipient;
    }

    /**
     * @dev Assign a property manager (ward boy) for a property
     * Gas optimized: cached storage read
     */
    function assignPropertyManager(uint256 tokenId, address manager) external onlyOwner {
        if (manager == address(0)) revert InvalidManagerAddress();
        
        // Cache totalSupply to avoid double read
        uint256 totalSupply = propertyToken.totalSupply(tokenId);
        if (totalSupply == 0) revert PropertyDoesNotExist();
        
        propertyManagers[tokenId] = manager;
        emit PropertyManagerAssigned(tokenId, manager);
    }

    /**
     * @dev Remove a property manager (ward boy) for a property
     */
    function removePropertyManager(uint256 tokenId) external onlyOwner {
        address manager = propertyManagers[tokenId];
        if (manager == address(0)) revert InvalidManagerAddress();
        
        propertyManagers[tokenId] = address(0);
        emit PropertyManagerRemoved(tokenId, manager);
    }

    /**
     * @dev Ward boy deposits net rent amount after deducting miscellaneous fees
     * Gas optimized: cached storage reads
     */
    function depositRentByManager(
        uint256 tokenId,
        uint256 netAmount,
        uint256 grossRent,
        uint256 miscellaneousFee
    ) external {
        if (propertyManagers[tokenId] != msg.sender) revert InvalidManagerAddress();
        if (netAmount == 0) revert NetAmountMustBeGreaterThanZero();
        if (grossRent < netAmount + miscellaneousFee) revert InvalidAmounts();
        
        // Cache totalSupply to avoid double read
        uint256 totalSupply = propertyToken.totalSupply(tokenId);
        if (totalSupply == 0) revert PropertyDoesNotExist();

        // Transfer net amount from ward boy to contract
        usdc.safeTransferFrom(msg.sender, address(this), netAmount);

        // Add to pending distribution (not yet available for claims)
        unchecked {
            pendingDistribution[tokenId] += netAmount;
        }

        emit FundsDepositedByManager(tokenId, msg.sender, netAmount, grossRent, miscellaneousFee);
    }

    /**
     * @dev Admin triggers payout - deducts platform fee and distributes to shareholders
     * Gas optimized: cached storage reads, unchecked arithmetic
     */
    function callOutPay(uint256 tokenId) external onlyOwner {
        uint256 pendingAmount = pendingDistribution[tokenId];
        if (pendingAmount == 0) revert NoPendingDistribution();
        
        // Cache totalSupply to avoid double read
        uint256 totalSupply = propertyToken.totalSupply(tokenId);
        if (totalSupply == 0) revert PropertyDoesNotExist();

        // Calculate platform fee (3% or configured percentage)
        uint256 platformFee;
        uint256 netForDistribution;
        unchecked {
            platformFee = (pendingAmount * platformFeeBps) / 10000;
            netForDistribution = pendingAmount - platformFee;
        }

        // Send platform fee to fee recipient
        if (platformFee > 0 && feeRecipient != address(0)) {
            usdc.safeTransfer(feeRecipient, platformFee);
        }

        // Move from pending to deposited (now available for shareholder claims)
        unchecked {
            totalDeposited[tokenId] += netForDistribution;
        }
        pendingDistribution[tokenId] = 0;

        emit PayoutTriggered(tokenId, pendingAmount, platformFee, netForDistribution);
    }

    /**
     * @dev Claim rewards for a specific property
     * Gas optimized: cached storage reads, unchecked arithmetic
     */
    function claim(uint256 tokenId) external {
        // Cache balance to avoid double read
        uint256 balance = propertyToken.balanceOf(msg.sender, tokenId);
        if (balance == 0) revert NoSharesHeld();

        // Cache totalSupply to avoid double read
        uint256 totalSupply = propertyToken.totalSupply(tokenId);
        if (totalSupply == 0) revert NoSharesMinted();

        // Cache totalDeposited to avoid double read
        uint256 totalDepositedForToken = totalDeposited[tokenId];

        // Calculate user's share of total deposited
        uint256 userShare;
        unchecked {
            userShare = (totalDepositedForToken * balance) / totalSupply;
        }
        
        // Subtract what they've already claimed
        uint256 alreadyClaimed = totalClaimed[tokenId][msg.sender];
        uint256 claimable;
        unchecked {
            if (userShare > alreadyClaimed) {
                claimable = userShare - alreadyClaimed;
            }
        }
        
        if (claimable == 0) revert NoRewardsToClaim();

        // Update claimed amount
        totalClaimed[tokenId][msg.sender] = userShare;

        // Transfer USDC to holder
        usdc.safeTransfer(msg.sender, claimable);

        emit RewardClaimed(tokenId, msg.sender, claimable);
    }

    /**
     * @dev Batch claim rewards for multiple properties
     * [PROPOSED_CONTRACT_CHANGE] - New function for gas optimization
     * Allows claiming from multiple properties in a single transaction
     */
    function batchClaim(uint256[] calldata tokenIds) external {
        if (tokenIds.length == 0) revert InvalidAmount();

        uint256 totalClaimable = 0;

        // First pass: calculate total claimable across all properties
        for (uint256 i = 0; i < tokenIds.length; ++i) {
            uint256 tokenId = tokenIds[i];
            
            // Cache values to avoid multiple reads
            uint256 balance = propertyToken.balanceOf(msg.sender, tokenId);
            if (balance == 0) continue;

            uint256 totalSupply = propertyToken.totalSupply(tokenId);
            if (totalSupply == 0) continue;

            uint256 totalDepositedForToken = totalDeposited[tokenId];
            uint256 userShare;
            unchecked {
                userShare = (totalDepositedForToken * balance) / totalSupply;
            }
            
            uint256 alreadyClaimed = totalClaimed[tokenId][msg.sender];
            uint256 claimable;
            unchecked {
                if (userShare > alreadyClaimed) {
                    claimable = userShare - alreadyClaimed;
                    totalClaimable += claimable;
                }
            }
        }

        if (totalClaimable == 0) revert NoRewardsToClaim();

        // Second pass: update claimed amounts and transfer
        for (uint256 i = 0; i < tokenIds.length; ++i) {
            uint256 tokenId = tokenIds[i];
            
            uint256 balance = propertyToken.balanceOf(msg.sender, tokenId);
            if (balance == 0) continue;

            uint256 totalSupply = propertyToken.totalSupply(tokenId);
            if (totalSupply == 0) continue;

            uint256 totalDepositedForToken = totalDeposited[tokenId];
            uint256 userShare;
            unchecked {
                userShare = (totalDepositedForToken * balance) / totalSupply;
            }
            
            uint256 alreadyClaimed = totalClaimed[tokenId][msg.sender];
            if (userShare > alreadyClaimed) {
                totalClaimed[tokenId][msg.sender] = userShare;
                emit RewardClaimed(tokenId, msg.sender, userShare - alreadyClaimed);
            }
        }

        // Transfer all claimable USDC at once
        usdc.safeTransfer(msg.sender, totalClaimable);
    }

    /**
     * @dev Get claimable amount for a holder
     * Gas optimized: cached storage reads
     */
    function getClaimableAmount(uint256 tokenId, address holder) external view returns (uint256) {
        uint256 balance = propertyToken.balanceOf(holder, tokenId);
        // Cache totalSupply to avoid double read
        uint256 totalSupply = propertyToken.totalSupply(tokenId);
        if (balance == 0 || totalSupply == 0) {
            return 0;
        }

        uint256 totalDepositedForToken = totalDeposited[tokenId];
        uint256 userShare;
        unchecked {
            userShare = (totalDepositedForToken * balance) / totalSupply;
        }
        uint256 alreadyClaimed = totalClaimed[tokenId][holder];

        if (userShare > alreadyClaimed) {
            unchecked {
                return userShare - alreadyClaimed;
            }
        }
        return 0;
    }

    /**
     * @dev Get pending distribution amount for a property
     */
    function getPendingDistribution(uint256 tokenId) external view returns (uint256) {
        return pendingDistribution[tokenId];
    }

    /**
     * @dev Check if an address is the manager for a property
     */
    function isPropertyManager(uint256 tokenId, address account) external view returns (bool) {
        return propertyManagers[tokenId] == account;
    }

    /**
     * @dev Update platform fee (owner only)
     */
    function setPlatformFee(uint256 newFeeBps) external onlyOwner {
        if (newFeeBps > 1000) revert FeeExceedsLimit();
        platformFeeBps = newFeeBps;
        emit PlatformFeeUpdated(newFeeBps);
    }

    /**
     * @dev Update fee recipient (owner only)
     */
    function setFeeRecipient(address newRecipient) external onlyOwner {
        if (newRecipient == address(0)) revert InvalidAddress();
        feeRecipient = newRecipient;
        emit FeeRecipientUpdated(newRecipient);
    }
}


