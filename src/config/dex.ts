/*
 * Robinhood Chain (4663) contracts the check reads. Each address was read on chain on 23 Nov 2026 through the official RPC:
 * code present, and the cross-checks noted on each line answered as shown. None of them is a Threva contract.
 */

export const NATIVE = "0x0000000000000000000000000000000000000000";
/** Wrapped ether (Uniswap v2 Router02 WETH() and SwapRouter02 WETH9() both return it). */
export const WETH = "0x0bd7d308f8e1639fab988df18a8011f41eacad73";
/** Global Dollar (USDG), 6 decimals. Many lookalikes use the same symbol; only this address is used. */
export const USDG = "0x5fc5360d0400a0fd4f2af552add042d716f1d168";

export const UNISWAP = {
  v2Factory: "0x8bceaa40b9acdfaedf85adf4ff01f5ad6517937f",
  v3Factory: "0x1f7d7550b1b028f7571e69a784071f0205fd2efa",
  v4PoolManager: "0x8366a39cc670b4001a1121b8f6a443a643e40951",
  /** StateView: getSlot0 / getLiquidity by pool id. */
  v4StateView: "0xf3334192d15450cdd385c8b70e03f9a6bd9e673b",
  /** PositionManager: poolKeys(bytes25) turns a pool id into its key. */
  v4Positions: "0x58daec3116aae6d93017baaea7749052e8a04fa7",
} as const;

/** Uniswap v3 fee tiers (hundredths of a basis point). */
export const V3_FEES = [100, 500, 3000, 10000] as const;

/** Pons V2 launch factory: getLaunchedToken(token) (0x3cf28b5a) → curve (word 1), creator (word 2), phase (word 10), exists (word 14). */
export const PONS = {
  factory: "0x7ed598bcef8bd9edd8c97a195c6d13f40801ec7e",
  launchSelector: "0x3cf28b5a",
  page: (token: string) => `https://ponsfamily.com/launchpad/${token.toLowerCase()}`,
} as const;

/** Chainlink ETH / USD standard proxy on Robinhood Chain, 8 decimals (description() "ETH / USD"). */
export const ETH_USD_FEED = "0x78f3556b67e17df817d51ef5a990cdaf09e8d3a9";

/** Robinhood stock-token proof (code hash of the beacon proxy + ERC-1967 beacon slot + minted supply). */
export const STOCK_PROOF = {
  proxyCodehash: "0x6c1fdd40002dcb440c7fff6a84171404d279ccb057803b65826f7546acd65630",
  beacon: "0xe10b6f6b275de231345c20d14ab812db62151b00",
} as const;

export const SLOTS = {
  /** ERC-1967 implementation slot. */
  impl: "0x360894a13ba1a3210667c828492db98dca3e2076cc3735a920a3ca505d382bbc",
  /** ERC-1967 admin slot. */
  admin: "0xb53127684a568b3173ae13b9f8a6016e243e63b6e8ee1178d6a717850b5d6103",
  /** ERC-1967 beacon slot. */
  beacon: "0xa3f0ad74e5423aebfd80d3ef4346578335a9a72aeaee59ff6cb3582b35133d50",
} as const;

/** Addresses that hold burned tokens; their balance is not "a holder". */
export const BURN = ["0x0000000000000000000000000000000000000000", "0x000000000000000000000000000000000000dead"];

/** GeckoTerminal network id: used only to LIST pools a token trades in; every pool is then read on chain. */
export const GT_NETWORK = "robinhood";

/** The throwaway address the trade probe's code is placed at for one eth_call. Nothing lives there on chain. */
export const PROBE_AT = "0x000000000000000000000000000000000c01e5a1";
