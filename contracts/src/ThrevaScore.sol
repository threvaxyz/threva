// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

/// @title ThrevaScore
/// @notice Pure helpers for source-check tallies. A tally counts, for one model answer, how many quoted passages and how many
///         numbers were found in the report text. It is packed into one uint64:
///           bits 48..63 quotes found | 32..47 quotes total | 16..31 numbers found | 0..15 numbers total
///         The site computes tallies with a deterministic checker; the chain only stores and compares them.
library ThrevaScore {
    uint8 internal constant VERDICT_NONE = 0; // neither answer made a checkable claim
    uint8 internal constant VERDICT_A = 1; // answer A has the higher share of claims found in the report
    uint8 internal constant VERDICT_B = 2;
    uint8 internal constant VERDICT_TIE = 3;

    function pack(uint16 quotesFound, uint16 quotesTotal, uint16 numbersFound, uint16 numbersTotal) internal pure returns (uint64) {
        return (uint64(quotesFound) << 48) | (uint64(quotesTotal) << 32) | (uint64(numbersFound) << 16) | uint64(numbersTotal);
    }

    function unpack(uint64 t) internal pure returns (uint16 quotesFound, uint16 quotesTotal, uint16 numbersFound, uint16 numbersTotal) {
        quotesFound = uint16(t >> 48);
        quotesTotal = uint16(t >> 32);
        numbersFound = uint16(t >> 16);
        numbersTotal = uint16(t);
    }

    /// A tally is valid when nothing was found more often than it was checked.
    function valid(uint64 t) internal pure returns (bool) {
        (uint16 qf, uint16 qt, uint16 nf, uint16 nt) = unpack(t);
        return qf <= qt && nf <= nt;
    }

    /// Claims checked (quotes + numbers).
    function checked(uint64 t) internal pure returns (uint256) {
        (, uint16 qt,, uint16 nt) = unpack(t);
        return uint256(qt) + uint256(nt);
    }

    /// Share of checked claims found in the report, in basis points (0..10000). 0 when nothing was checked.
    function scoreBps(uint64 t) internal pure returns (uint256) {
        (uint16 qf, uint16 qt, uint16 nf, uint16 nt) = unpack(t);
        uint256 total = uint256(qt) + uint256(nt);
        if (total == 0) return 0;
        return ((uint256(qf) + uint256(nf)) * 10_000) / total;
    }

    /// Which answer kept closer to its source. Ties and "nothing checked on either side" are reported as such, never broken.
    /// A side with no checkable claim at all loses to a side with at least one claim found; a side with claims but none found
    /// (score 0) ties with a side that made no claims.
    function verdict(uint64 a, uint64 b) internal pure returns (uint8) {
        uint256 ca = checked(a);
        uint256 cb = checked(b);
        if (ca == 0 && cb == 0) return VERDICT_NONE;
        uint256 sa = scoreBps(a);
        uint256 sb = scoreBps(b);
        if (sa > sb) return VERDICT_A;
        if (sb > sa) return VERDICT_B;
        return VERDICT_TIE;
    }
}
