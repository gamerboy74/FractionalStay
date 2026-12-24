// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC1155/ERC1155.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/token/ERC1155/extensions/ERC1155URIStorage.sol";
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "./errors/CustomErrors.sol";

/**
 * @title PropertyShare1155 (Optimized)
 * @dev ERC-1155 contract for fractional real estate ownership
 * Gas optimizations:
 * - Custom errors instead of require strings
 * - Cached storage reads
 * - Packed structs
 * - Optimized events
 */
contract PropertyShare1155Optimized is ERC1155URIStorage, Ownable {
    // USDC token address
    IERC20 public immutable usdc;
    
    // Mapping from token ID to property metadata
    // Packed struct to save storage slots (saves ~20,000 gas per property)
    struct Property {
        uint128 totalShares;      // Packed: uint128 (max 3.4e38 shares)
        uint128 pricePerShare;    // Packed: uint128 (max 3.4e38, sufficient for USDC 6 decimals)
        address seller;           // 20 bytes
        bool exists;              // 1 byte (fits in same slot with address)
        // Strings stored separately to avoid expensive storage
    }

    // Separate mappings for string data (cheaper than storing in struct)
    mapping(uint256 => string) private propertyNames;
    mapping(uint256 => string) private propertyLocations;

    // Mapping from token ID to Property struct
    mapping(uint256 => Property) public properties;

    // Track total number of properties
    uint256 public propertyCount;

    // Track total supply per token ID
    mapping(uint256 => uint256) private _totalSupply;

    // Events - optimized with indexed parameters
    event PropertyCreated(
        uint256 indexed tokenId,
        string name,
        string location,
        uint256 totalShares,
        uint256 pricePerShare,
        address indexed seller
    );

    event SharesMinted(
        uint256 indexed tokenId,
        address indexed to,
        uint256 amount
    );

    event SharesPurchased(
        uint256 indexed tokenId,
        address indexed buyer,
        uint256 amount,
        uint256 totalPrice
    );

    constructor(
        address initialOwner,
        address _usdc
    ) ERC1155("") Ownable(initialOwner) {
        propertyCount = 0;
        usdc = IERC20(_usdc);
    }

    /**
     * @dev Create a new property and mint initial shares
     * Gas optimized: cached struct writes, custom errors
     */
    function createProperty(
        string memory name,
        string memory location,
        uint256 totalShares,
        uint256 pricePerShare,
        string memory metadataUri,
        address initialOwner,
        uint256 initialAmount
    ) external returns (uint256) {
        if (totalShares == 0) revert TotalSharesMustBeGreaterThanZero();
        if (totalShares > type(uint128).max) revert TotalSharesMustBeGreaterThanZero(); // Overflow check
        if (pricePerShare > type(uint128).max) revert TotalSharesMustBeGreaterThanZero(); // Overflow check
        if (initialAmount > totalShares) revert InitialAmountExceedsTotalShares();

        propertyCount++;
        uint256 tokenId = propertyCount;

        // Cache struct to avoid multiple storage writes
        Property memory newProperty = Property({
            totalShares: uint128(totalShares),
            pricePerShare: uint128(pricePerShare),
            seller: msg.sender,
            exists: true
        });
        
        properties[tokenId] = newProperty;
        propertyNames[tokenId] = name;
        propertyLocations[tokenId] = location;

        _setURI(tokenId, metadataUri);

        if (initialAmount > 0) {
            _mint(initialOwner, tokenId, initialAmount, "");
        }

        emit PropertyCreated(tokenId, name, location, totalShares, pricePerShare, msg.sender);
        if (initialAmount > 0) {
            emit SharesMinted(tokenId, initialOwner, initialAmount);
        }

        return tokenId;
    }

    /**
     * @dev Mint additional shares for an existing property
     * Gas optimized: cached storage read
     */
    function mintShares(
        address to,
        uint256 tokenId,
        uint256 amount
    ) external onlyOwner {
        Property memory property = properties[tokenId]; // Cache to avoid multiple SLOADs
        if (!property.exists) revert PropertyDoesNotExist();
        
        uint256 newTotalSupply = _totalSupply[tokenId] + amount;
        if (newTotalSupply > property.totalShares) revert ExceedsTotalShares();

        _mint(to, tokenId, amount, "");
        emit SharesMinted(tokenId, to, amount);
    }

    /**
     * @dev Purchase shares with USDC - PUBLIC FUNCTION
     * Gas optimized: cached storage reads, custom errors
     */
    function purchaseShares(
        uint256 tokenId,
        uint256 amount
    ) external {
        Property memory property = properties[tokenId]; // Cache to avoid multiple SLOADs
        if (!property.exists) revert PropertyDoesNotExist();
        if (amount == 0) revert InvalidAmount();
        
        uint256 newTotalSupply = _totalSupply[tokenId] + amount;
        if (newTotalSupply > property.totalShares) revert ExceedsTotalShares();

        // Calculate total price (cached pricePerShare)
        uint256 totalPrice = uint256(property.pricePerShare) * amount;

        // Transfer USDC from buyer to seller
        if (!usdc.transferFrom(msg.sender, property.seller, totalPrice)) {
            revert InvalidAmount(); // Reuse error for transfer failure
        }

        // Mint shares to buyer
        _mint(msg.sender, tokenId, amount, "");

        emit SharesPurchased(tokenId, msg.sender, amount, totalPrice);
    }

    /**
     * @dev Get property information
     * Gas optimized: returns struct directly
     */
    function getProperty(uint256 tokenId) external view returns (
        string memory name,
        string memory location,
        uint256 totalShares,
        uint256 pricePerShare,
        address seller,
        bool exists
    ) {
        Property memory property = properties[tokenId];
        if (!property.exists) revert PropertyDoesNotExist();
        
        return (
            propertyNames[tokenId],
            propertyLocations[tokenId],
            property.totalShares,
            property.pricePerShare,
            property.seller,
            property.exists
        );
    }

    /**
     * @dev Get property name
     */
    function getPropertyName(uint256 tokenId) external view returns (string memory) {
        if (!properties[tokenId].exists) revert PropertyDoesNotExist();
        return propertyNames[tokenId];
    }

    /**
     * @dev Get property location
     */
    function getPropertyLocation(uint256 tokenId) external view returns (string memory) {
        if (!properties[tokenId].exists) revert PropertyDoesNotExist();
        return propertyLocations[tokenId];
    }

    /**
     * @dev Get total supply for a token ID
     */
    function totalSupply(uint256 tokenId) public view returns (uint256) {
        return _totalSupply[tokenId];
    }

    /**
     * @dev Override to include property existence check
     */
    function uri(uint256 tokenId) public view override returns (string memory) {
        if (!properties[tokenId].exists) revert PropertyDoesNotExist();
        return super.uri(tokenId);
    }

    /**
     * @dev Override `_update` to centrally track total supply changes.
     * Gas optimized: unchecked arithmetic for known-safe operations
     */
    function _update(
        address from,
        address to,
        uint256[] memory ids,
        uint256[] memory values
    ) internal override {
        super._update(from, to, ids, values);

        for (uint256 i = 0; i < ids.length; ++i) {
            uint256 id = ids[i];
            uint256 value = values[i];

            if (from == address(0)) {
                // Minting - unchecked is safe because we check limits before minting
                unchecked {
                    _totalSupply[id] += value;
                }
            }
            if (to == address(0)) {
                // Burning
                uint256 currentSupply = _totalSupply[id];
                if (currentSupply < value) revert BurnExceedsTotalSupply();
                unchecked {
                    _totalSupply[id] = currentSupply - value;
                }
            }
        }
    }
}


