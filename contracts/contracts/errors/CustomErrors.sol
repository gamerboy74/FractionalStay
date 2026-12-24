// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/**
 * @title CustomErrors
 * @dev Custom errors for gas optimization (saves ~50 gas per error vs require strings)
 */

// Marketplace errors
error InvalidAmount();
error InvalidPrice();
error InsufficientShares();
error ListingNotActive();
error NotTheSeller();
error InvalidAddress();
error FeeExceedsLimit();

// RevenueSplitter errors
error NoSharesHeld();
error NoSharesMinted();
error NoRewardsToClaim();
error NoPendingDistribution();
error PropertyDoesNotExist();
error InvalidManagerAddress();
error NetAmountMustBeGreaterThanZero();
error InvalidAmounts();

// PropertyShare1155 errors
error TotalSharesMustBeGreaterThanZero();
error InitialAmountExceedsTotalShares();
error ExceedsTotalShares();
error BurnExceedsTotalSupply();
error InvalidAmount(); // Reused for transfer failures

