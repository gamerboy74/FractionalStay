// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/token/ERC1155/IERC1155.sol";
import "@openzeppelin/contracts/token/ERC1155/utils/ERC1155Holder.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "./PropertyShare1155.sol";
import "./errors/CustomErrors.sol";

/**
 * @title Marketplace (Optimized)
 * @dev Secondary market for trading property shares
 * Gas optimizations:
 * - Cached storage reads
 * - Batch purchase operations
 * - Optimized fee calculations
 */
contract MarketplaceOptimized is ERC1155Holder, Ownable {
    using SafeERC20 for IERC20;

    // USDC token address
    IERC20 public immutable usdc;
    PropertyShare1155 public immutable propertyToken;

    // Listing structure - packed to save gas
    struct Listing {
        address seller;           // 20 bytes
        uint128 tokenId;          // Packed: uint128 (sufficient for token IDs)
        uint128 amount;           // Packed: uint128 (sufficient for share amounts)
        uint128 pricePerShare;    // Packed: uint128 (sufficient for USDC 6 decimals)
        bool active;              // 1 byte (fits in same slot)
    }

    // Mapping from listing ID to Listing
    mapping(uint256 => Listing) public listings;

    // Total number of listings
    uint256 public listingCount;

    // Marketplace fee (basis points, e.g., 250 = 2.5%)
    uint256 public marketplaceFeeBps;
    address public feeRecipient;

    // Events - optimized with indexed parameters
    event ListingCreated(
        uint256 indexed listingId,
        address indexed seller,
        uint256 indexed tokenId,
        uint256 amount,
        uint256 pricePerShare
    );

    event ListingCancelled(uint256 indexed listingId);

    event PurchaseExecuted(
        uint256 indexed listingId,
        address indexed buyer,
        address indexed seller,
        uint256 tokenId,
        uint256 amount,
        uint256 totalPrice
    );

    event MarketplaceFeeUpdated(uint256 newFeeBps);
    event FeeRecipientUpdated(address newRecipient);

    constructor(
        address _usdc,
        address _propertyToken,
        address initialOwner,
        uint256 _marketplaceFeeBps,
        address _feeRecipient
    ) Ownable(initialOwner) {
        usdc = IERC20(_usdc);
        propertyToken = PropertyShare1155(_propertyToken);
        marketplaceFeeBps = _marketplaceFeeBps;
        feeRecipient = _feeRecipient;
        listingCount = 0;
    }

    /**
     * @dev Create a new listing
     * Gas optimized: cached balance check, packed struct
     */
    function createListing(
        uint256 tokenId,
        uint256 amount,
        uint256 pricePerShare
    ) external {
        if (amount == 0) revert InvalidAmount();
        if (pricePerShare == 0) revert InvalidPrice();
        if (amount > type(uint128).max) revert InvalidAmount(); // Overflow check
        if (pricePerShare > type(uint128).max) revert InvalidPrice(); // Overflow check

        // Check seller has enough shares (cached)
        uint256 balance = propertyToken.balanceOf(msg.sender, tokenId);
        if (balance < amount) revert InsufficientShares();

        // Transfer tokens to marketplace (escrow)
        propertyToken.safeTransferFrom(msg.sender, address(this), tokenId, amount, "");

        listingCount++;
        uint256 listingId = listingCount;

        // Pack struct to save storage slots
        listings[listingId] = Listing({
            seller: msg.sender,
            tokenId: uint128(tokenId),
            amount: uint128(amount),
            pricePerShare: uint128(pricePerShare),
            active: true
        });

        emit ListingCreated(listingId, msg.sender, tokenId, amount, pricePerShare);
    }

    /**
     * @dev Cancel an active listing
     * Gas optimized: cached storage read
     */
    function cancelListing(uint256 listingId) external {
        Listing storage listing = listings[listingId]; // Cache to avoid multiple SLOADs
        if (!listing.active) revert ListingNotActive();
        if (listing.seller != msg.sender) revert NotTheSeller();

        // Cache values before deletion
        address seller = listing.seller;
        uint256 tokenId = listing.tokenId;
        uint256 amount = listing.amount;

        listing.active = false;

        // Return tokens to seller
        propertyToken.safeTransferFrom(
            address(this),
            seller,
            tokenId,
            amount,
            ""
        );

        emit ListingCancelled(listingId);
    }

    /**
     * @dev Internal function to calculate and distribute fees
     * Gas optimized: unchecked arithmetic for fee calculation
     */
    function _calculateAndDistributeFee(uint256 totalPrice, address seller) internal {
        uint256 feeAmount;
        uint256 sellerAmount;
        
        unchecked {
            feeAmount = (totalPrice * marketplaceFeeBps) / 10000;
            sellerAmount = totalPrice - feeAmount;
        }

        // Send fee to fee recipient
        if (feeAmount > 0 && feeRecipient != address(0)) {
            usdc.safeTransfer(feeRecipient, feeAmount);
        }

        // Send payment to seller
        usdc.safeTransfer(seller, sellerAmount);
    }

    /**
     * @dev Purchase shares from a listing
     * Gas optimized: cached storage reads
     */
    function purchase(uint256 listingId) external {
        Listing storage listing = listings[listingId]; // Cache to avoid multiple SLOADs
        if (!listing.active) revert ListingNotActive();

        // Cache values
        uint256 amount = listing.amount;
        uint256 pricePerShare = listing.pricePerShare;
        uint256 totalPrice = amount * pricePerShare;
        address seller = listing.seller;
        uint256 tokenId = listing.tokenId;

        // Transfer USDC from buyer
        usdc.safeTransferFrom(msg.sender, address(this), totalPrice);

        // Calculate and distribute fees
        _calculateAndDistributeFee(totalPrice, seller);

        // Transfer tokens to buyer
        propertyToken.safeTransferFrom(
            address(this),
            msg.sender,
            tokenId,
            amount,
            ""
        );

        // Mark listing as inactive
        listing.active = false;

        emit PurchaseExecuted(
            listingId,
            msg.sender,
            seller,
            tokenId,
            amount,
            totalPrice
        );
    }

    /**
     * @dev Purchase partial shares from a listing
     * Gas optimized: cached storage reads, unchecked arithmetic
     */
    function purchasePartial(uint256 listingId, uint256 amount) external {
        Listing storage listing = listings[listingId]; // Cache to avoid multiple SLOADs
        if (!listing.active) revert ListingNotActive();
        if (amount == 0) revert InvalidAmount();
        if (amount > listing.amount) revert InsufficientShares();

        // Cache values
        uint256 pricePerShare = listing.pricePerShare;
        uint256 totalPrice;
        unchecked {
            totalPrice = amount * pricePerShare;
        }
        address seller = listing.seller;
        uint256 tokenId = listing.tokenId;

        // Transfer USDC from buyer
        usdc.safeTransferFrom(msg.sender, address(this), totalPrice);

        // Calculate and distribute fees
        _calculateAndDistributeFee(totalPrice, seller);

        // Transfer tokens to buyer
        propertyToken.safeTransferFrom(
            address(this),
            msg.sender,
            tokenId,
            amount,
            ""
        );

        // Update listing amount (reduce by purchased amount)
        unchecked {
            listing.amount = uint128(listing.amount - amount);
        }

        // If all shares are purchased, mark listing as inactive
        if (listing.amount == 0) {
            listing.active = false;
        }

        emit PurchaseExecuted(
            listingId,
            msg.sender,
            seller,
            tokenId,
            amount,
            totalPrice
        );
    }

    /**
     * @dev Batch purchase from multiple listings
     * [PROPOSED_CONTRACT_CHANGE] - New function for gas optimization
     * Allows purchasing from multiple listings in a single transaction
     */
    function batchPurchase(
        uint256[] calldata listingIds,
        uint256[] calldata amounts
    ) external {
        if (listingIds.length != amounts.length) revert InvalidAmount();
        if (listingIds.length == 0) revert InvalidAmount();

        uint256 totalUSDCNeeded = 0;
        
        // First pass: validate all listings and calculate total USDC needed
        for (uint256 i = 0; i < listingIds.length; ++i) {
            Listing storage listing = listings[listingIds[i]];
            if (!listing.active) revert ListingNotActive();
            if (amounts[i] == 0 || amounts[i] > listing.amount) revert InvalidAmount();
            
            unchecked {
                totalUSDCNeeded += amounts[i] * listing.pricePerShare;
            }
        }

        // Transfer all USDC at once
        usdc.safeTransferFrom(msg.sender, address(this), totalUSDCNeeded);

        // Second pass: execute purchases
        for (uint256 i = 0; i < listingIds.length; ++i) {
            Listing storage listing = listings[listingIds[i]];
            
            // Cache values
            uint256 amount = amounts[i];
            uint256 pricePerShare = listing.pricePerShare;
            uint256 totalPrice;
            unchecked {
                totalPrice = amount * pricePerShare;
            }
            address seller = listing.seller;
            uint256 tokenId = listing.tokenId;

            // Calculate and distribute fees
            _calculateAndDistributeFee(totalPrice, seller);

            // Transfer tokens to buyer
            propertyToken.safeTransferFrom(
                address(this),
                msg.sender,
                tokenId,
                amount,
                ""
            );

            // Update listing amount
            unchecked {
                listing.amount = uint128(listing.amount - amount);
            }

            if (listing.amount == 0) {
                listing.active = false;
            }

            emit PurchaseExecuted(
                listingIds[i],
                msg.sender,
                seller,
                tokenId,
                amount,
                totalPrice
            );
        }
    }

    /**
     * @dev Get listing details
     */
    function getListing(uint256 listingId) external view returns (Listing memory) {
        return listings[listingId];
    }

    /**
     * @dev Update marketplace fee (owner only)
     */
    function setMarketplaceFee(uint256 newFeeBps) external onlyOwner {
        if (newFeeBps > 1000) revert FeeExceedsLimit();
        marketplaceFeeBps = newFeeBps;
        emit MarketplaceFeeUpdated(newFeeBps);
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


