import { createPublicClient, http, formatUnits } from "viem";
import { mainnet } from "viem/chains";

const RPC_URL = process.env.ETH_RPC_URL || "https://ethereum.publicnode.com";

const client = createPublicClient({
  chain: mainnet,
  transport: http(RPC_URL),
});

// Addresses on Ethereum Mainnet
const UNISWAP_V2_USDC_WETH = "0xB4e16d0168e52d35CaCD2c6185b44281Ec28C9Dc";
const SUSHISWAP_USDC_WETH = "0x397FF1542f962076d0BFE58eA045FfA2d347ACa0";
const UNISWAP_V3_USDC_WETH_500 = "0x88e6A0c2dDD26FEEb64F039a2c41296FcB3f5640"; // 0.05% fee pool

const V2_PAIR_ABI = [
  {
    type: "function",
    name: "getReserves",
    stateMutability: "view",
    inputs: [],
    outputs: [
      { name: "reserve0", type: "uint112" },
      { name: "reserve1", type: "uint112" },
      { name: "blockTimestampLast", type: "uint32" },
    ],
  },
];

const V3_POOL_ABI = [
  {
    type: "function",
    name: "slot0",
    stateMutability: "view",
    inputs: [],
    outputs: [
      { name: "sqrtPriceX96", type: "uint160" },
      { name: "tick", type: "int24" },
      { name: "observationIndex", type: "uint16" },
      { name: "observationCardinality", type: "uint16" },
      { name: "observationCardinalityNext", type: "uint16" },
      { name: "feeProtocol", type: "uint8" },
      { name: "unlocked", type: "bool" },
    ],
  },
];

async function main() {
  console.log("=============================================================");
  console.log("  SCANNING LIVE ETHEREUM MAINNET DEX POOLS (WETH / USDC)     ");
  console.log("=============================================================");
  console.log(`RPC Endpoint: ${RPC_URL}`);

  const blockNumber = await client.getBlockNumber();
  console.log(`Current Block: #${blockNumber}\n`);

  // 1. Fetch Uniswap V2 Reserves (token0 = USDC [6 dec], token1 = WETH [18 dec])
  const [v2Reserves, sushiReserves, v3Slot0] = await Promise.all([
    client.readContract({
      address: UNISWAP_V2_USDC_WETH,
      abi: V2_PAIR_ABI,
      functionName: "getReserves",
    }),
    client.readContract({
      address: SUSHISWAP_USDC_WETH,
      abi: V2_PAIR_ABI,
      functionName: "getReserves",
    }),
    client.readContract({
      address: UNISWAP_V3_USDC_WETH_500,
      abi: V3_POOL_ABI,
      functionName: "slot0",
    }),
  ]);

  // Uniswap V2 price: USDC per ETH = (reserve0 / 10^6) / (reserve1 / 10^18)
  const v2Usdc = Number(v2Reserves[0]) / 1e6;
  const v2Weth = Number(v2Reserves[1]) / 1e18;
  const v2Price = v2Usdc / v2Weth;

  // Sushiswap price: USDC per ETH = (reserve0 / 10^6) / (reserve1 / 10^18)
  const sushiUsdc = Number(sushiReserves[0]) / 1e6;
  const sushiWeth = Number(sushiReserves[1]) / 1e18;
  const sushiPrice = sushiUsdc / sushiWeth;

  // Uniswap V3 price:
  // sqrtPriceX96 = sqrt(price) * 2^96 where price is token1/token0 or token0/token1
  // In this pool: token0 = USDC (6 decimals), token1 = WETH (18 decimals)
  // sqrtPriceX96 = sqrt((WETH * 10^18) / (USDC * 10^6)) * 2^96
  // price (WETH per USDC) = (sqrtPriceX96 / 2^96)^2 / 10^12
  // price (USDC per WETH) = 1 / price
  const sqrtPriceX96 = BigInt(v3Slot0[0]);
  const Q96 = 2n ** 96n;
  const priceRatio = Number(sqrtPriceX96) / Number(Q96);
  const wethPerUsdc = (priceRatio * priceRatio) / 1e12;
  const v3Price = 1 / wethPerUsdc;

  console.log("Live Pool Prices (1 WETH in USDC):");
  console.log(`  1. Uniswap V3 (0.05% pool): $${v3Price.toFixed(2)}`);
  console.log(`  2. Uniswap V2 (0.30% pool): $${v2Price.toFixed(2)}`);
  console.log(`  3. Sushiswap  (0.30% pool): $${sushiPrice.toFixed(2)}`);
  console.log("");

  // Compare V3 vs V2
  const diffV3V2 = Math.abs(v3Price - v2Price);
  const spreadV3V2Percent = (diffV3V2 / Math.min(v3Price, v2Price)) * 100;

  // Compare Sushi vs V2
  const diffSushiV2 = Math.abs(sushiPrice - v2Price);
  const spreadSushiV2Percent = (diffSushiV2 / Math.min(sushiPrice, v2Price)) * 100;

  console.log("Calculated Spreads:");
  console.log(`  Uniswap V3 vs Uniswap V2 spread: $${diffV3V2.toFixed(2)} (${spreadV3V2Percent.toFixed(4)}%)`);
  console.log(`  Sushiswap  vs Uniswap V2 spread: $${diffSushiV2.toFixed(2)} (${spreadSushiV2Percent.toFixed(4)}%)`);
  console.log("");

  // Trading Fees breakdown:
  // To arbitrage: buy on lower DEX, sell on higher DEX
  // Round trip swap fee: V3 fee (0.05%) + V2 fee (0.30%) = 0.35%
  // Or V2 fee (0.30%) + Sushi fee (0.30%) = 0.60%
  // Plus Ethereum gas cost: ~180,000 gas @ 15 gwei = ~$7.50 - $15.00
  console.log("Arbitrage Viability Analysis:");
  console.log("  Required Spread to Break Even:");
  console.log("  - Uniswap V3 + V2 round trip fee:  ~0.35%");
  console.log("  - Uniswap V2 + Sushi round trip fee: ~0.60%");
  console.log("  - Gas Cost (150k - 200k gas):       ~$10 - $25 USD");
  console.log("");

  if (spreadV3V2Percent > 0.35) {
    console.log(`>>> PROFITABLE RAW SPREAD DETECTED: ${spreadV3V2Percent.toFixed(4)}% exceeds 0.35% fee!`);
  } else {
    console.log(`>>> SPREAD TOO NARROW: Current spread (${spreadV3V2Percent.toFixed(4)}%) is LESS than trading fees (0.35%).`);
    console.log("    Any arbitrage transaction right now would lose money after fees & gas.");
  }
}

main().catch(console.error);
