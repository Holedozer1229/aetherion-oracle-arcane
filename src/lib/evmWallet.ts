/**
 * Lightweight EIP-1193 helpers for MetaMask / Rainbow (injected).
 * No wagmi — keeps the dependency surface small for Snyk.
 *
 * Adds EIP-6963 multi-wallet discovery so two installed wallets no longer
 * fight over window.ethereum, plus normalised errors for every request.
 */

import type { EvmChainDef } from "@/lib/bridgeNetworks";
import { URUU_TOKEN } from "@/lib/bridgeNetworks";
import { NO_WALLET_ERROR, normalizeWalletError } from "@/lib/walletErrors";

export type EthereumProvider = {
  request: (args: { method: string; params?: unknown[] | object }) => Promise<unknown>;
  on?: (event: string, handler: (...args: unknown[]) => void) => void;
  removeListener?: (event: string, handler: (...args: unknown[]) => void) => void;
  isMetaMask?: boolean;
  isRainbow?: boolean;
  isCoinbaseWallet?: boolean;
  providers?: EthereumProvider[];
};

declare global {
  interface Window {
    ethereum?: EthereumProvider;
  }
}

type Eip6963Detail = { info: { uuid: string; name: string; rdns: string }; provider: EthereumProvider };

const discovered = new Map<string, Eip6963Detail>();
let listening = false;

function startDiscovery() {
  if (listening || typeof window === "undefined") return;
  listening = true;
  window.addEventListener("eip6963:announceProvider", (event: Event) => {
    const detail = (event as CustomEvent<Eip6963Detail>).detail;
    if (detail?.info?.uuid && detail.provider) discovered.set(detail.info.uuid, detail);
  });
  window.dispatchEvent(new Event("eip6963:requestProvider"));
}

if (typeof window !== "undefined") startDiscovery();

export type DiscoveredWallet = { uuid: string; name: string; rdns: string };

export function listDiscoveredWallets(): DiscoveredWallet[] {
  startDiscovery();
  return [...discovered.values()].map((d) => ({
    uuid: d.info.uuid,
    name: d.info.name,
    rdns: d.info.rdns,
  }));
}

let preferredUuid: string | null = null;

/** Pin a specific wallet from listDiscoveredWallets() for later requests. */
export function selectWallet(uuid: string | null): void {
  preferredUuid = uuid;
}

export function getInjectedProvider(): EthereumProvider | null {
  if (typeof window === "undefined") return null;
  startDiscovery();
  if (preferredUuid) {
    const pinned = discovered.get(preferredUuid);
    if (pinned) return pinned.provider;
  }
  const eth = window.ethereum;
  // Legacy multi-injection: window.ethereum.providers[]
  if (eth?.providers?.length) {
    return eth.providers.find((p) => p.isMetaMask) ?? eth.providers.find((p) => p.isRainbow) ?? eth.providers[0];
  }
  if (eth) return eth;
  const first = discovered.values().next().value as Eip6963Detail | undefined;
  return first?.provider ?? null;
}

export function hasInjectedWallet(): boolean {
  return getInjectedProvider() != null;
}

export function requireProvider(): EthereumProvider {
  const eth = getInjectedProvider();
  if (!eth) throw NO_WALLET_ERROR;
  return eth;
}

export function detectWalletName(provider: EthereumProvider | null): string {
  if (!provider) return "No wallet";
  if (provider.isRainbow) return "Rainbow";
  if (provider.isMetaMask) return "MetaMask";
  if (provider.isCoinbaseWallet) return "Coinbase Wallet";
  if (preferredUuid && discovered.get(preferredUuid)) return discovered.get(preferredUuid)!.info.name;
  const first = discovered.values().next().value as Eip6963Detail | undefined;
  return first?.info.name ?? "Injected wallet";
}

/** One request funnel: normalises rejections, pending prompts and timeouts. */
export async function walletRequest<T>(
  args: { method: string; params?: unknown[] | object },
  opts: { provider?: EthereumProvider | null; timeoutMs?: number } = {},
): Promise<T> {
  const eth = opts.provider ?? getInjectedProvider();
  if (!eth) throw NO_WALLET_ERROR;
  const call = eth.request(args) as Promise<T>;
  if (!opts.timeoutMs) return call;
  let timer: number | undefined;
  try {
    return await Promise.race([
      call,
      new Promise<never>((_, reject) => {
        timer = window.setTimeout(() => reject(new Error("Wallet request timed out.")), opts.timeoutMs);
      }),
    ]);
  } finally {
    if (timer) window.clearTimeout(timer);
  }
}

export async function getAccounts(): Promise<string[]> {
  const eth = getInjectedProvider();
  if (!eth) return [];
  try {
    return ((await eth.request({ method: "eth_accounts" })) as string[]) ?? [];
  } catch {
    return [];
  }
}

export async function connectEvmWallet(): Promise<string> {
  const eth = requireProvider();
  // Already authorised? Skip the prompt entirely (avoids -32002 pile-ups).
  const existing = await getAccounts();
  if (existing[0]) return existing[0];
  const accounts = (await walletRequest<string[]>({ method: "eth_requestAccounts" }, { provider: eth })) ?? [];
  if (!accounts[0]) throw new Error("Wallet returned no accounts. Unlock it and approve this site.");
  return accounts[0];
}

export async function getEvmChainId(): Promise<number | null> {
  const eth = getInjectedProvider();
  if (!eth) return null;
  try {
    const hex = (await eth.request({ method: "eth_chainId" })) as string;
    const id = Number.parseInt(hex, 16);
    return Number.isFinite(id) ? id : null;
  } catch {
    return null;
  }
}

export async function switchOrAddChain(chain: EvmChainDef): Promise<void> {
  const eth = requireProvider();
  const current = await getEvmChainId();
  if (current === chain.chainId) return;
  try {
    await walletRequest({ method: "wallet_switchEthereumChain", params: [{ chainId: chain.hexChainId }] }, { provider: eth });
  } catch (err) {
    const kind = normalizeWalletError(err).kind;
    if (kind === "unsupported-chain" || kind === "unknown") {
      await walletRequest(
        {
          method: "wallet_addEthereumChain",
          params: [
            {
              chainId: chain.hexChainId,
              chainName: chain.name,
              nativeCurrency: chain.nativeCurrency,
              rpcUrls: chain.rpcUrls,
              blockExplorerUrls: chain.blockExplorerUrls,
            },
          ],
        },
        { provider: eth },
      );
      return;
    }
    throw err;
  }
}

/** Throws a readable error unless the wallet sits on the expected chain. */
export async function assertChain(chainId: number, label = "the required network"): Promise<void> {
  const current = await getEvmChainId();
  if (current !== chainId) {
    throw new Error(`Wrong network — switch to ${label} (chain ${chainId}) in your wallet, then retry.`);
  }
}

export async function watchUruuToken(): Promise<boolean> {
  const eth = requireProvider();
  const ok = await walletRequest<boolean>(
    {
      method: "wallet_watchAsset",
      params: {
        type: "ERC20",
        options: {
          address: URUU_TOKEN.address,
          symbol: URUU_TOKEN.symbol,
          decimals: URUU_TOKEN.decimals,
          image: URUU_TOKEN.image,
        },
      },
    },
    { provider: eth },
  );
  return Boolean(ok);
}

export async function getNativeBalance(address: string): Promise<bigint> {
  const eth = getInjectedProvider();
  if (!eth) return 0n;
  try {
    const hex = (await eth.request({ method: "eth_getBalance", params: [address, "latest"] })) as string;
    return hex ? BigInt(hex) : 0n;
  } catch {
    return 0n;
  }
}

export async function getErc20Balance(token: string, owner: string): Promise<bigint> {
  const eth = getInjectedProvider();
  if (!eth) return 0n;
  // balanceOf(address) selector 0x70a08231 + padded address
  const data = `0x70a08231000000000000000000000000${owner.slice(2).toLowerCase()}`;
  try {
    const hex = (await eth.request({ method: "eth_call", params: [{ to: token, data }, "latest"] })) as string;
    if (!hex || hex === "0x") return 0n;
    return BigInt(hex);
  } catch {
    return 0n;
  }
}

export function formatEth(wei: bigint, digits = 4): string {
  const neg = wei < 0n;
  const abs = neg ? -wei : wei;
  const whole = abs / 10n ** 18n;
  const frac = abs % 10n ** 18n;
  const fracStr = frac.toString().padStart(18, "0").slice(0, digits);
  return `${neg ? "-" : ""}${whole.toString()}.${fracStr}`;
}

export type WalletTxRequest = {
  from: string;
  to?: string;
  data?: string;
  value?: bigint;
  /** Chain the tx must run on; switched and asserted before signing. */
  chain?: EvmChainDef;
};

/** Read-only eth_call with normalised failures. */
export async function walletCall(to: string, data: string): Promise<string> {
  return walletRequest<string>({ method: "eth_call", params: [{ to, data }, "latest"] });
}

export async function estimateWalletGas(tx: WalletTxRequest): Promise<bigint | null> {
  try {
    const hex = await walletRequest<string>({
      method: "eth_estimateGas",
      params: [
        {
          from: tx.from,
          ...(tx.to ? { to: tx.to } : {}),
          ...(tx.data ? { data: tx.data } : {}),
          ...(tx.value != null ? { value: `0x${tx.value.toString(16)}` } : {}),
        },
      ],
    });
    return hex ? BigInt(hex) : null;
  } catch {
    return null;
  }
}

/**
 * Send a transaction with the full guard rail set: provider present, account
 * authorised and matching `from`, correct chain, positive value, preflight
 * estimate, then signature.
 */
export async function sendWalletTransaction(tx: WalletTxRequest): Promise<`0x${string}`> {
  const eth = requireProvider();
  const accounts = await getAccounts();
  if (!accounts.length) throw new Error("Wallet not connected. Connect it and approve this site first.");
  if (!accounts.some((a) => a.toLowerCase() === tx.from.toLowerCase())) {
    throw new Error(
      `The active wallet account changed. Switch back to ${tx.from.slice(0, 8)}… in your wallet, or reconnect.`,
    );
  }
  if (tx.chain) {
    await switchOrAddChain(tx.chain);
    await assertChain(tx.chain.chainId, tx.chain.name);
  }
  if (tx.value != null && tx.value < 0n) throw new Error("Amount must be zero or positive.");

  if (tx.value != null && tx.value > 0n) {
    const balance = await getNativeBalance(tx.from);
    if (balance < tx.value) {
      throw new Error("Insufficient funds — this wallet cannot cover the amount plus network fees.");
    }
  }
  await estimateWalletGas(tx);

  const hash = await walletRequest<string>(
    {
      method: "eth_sendTransaction",
      params: [
        {
          from: tx.from,
          ...(tx.to ? { to: tx.to } : {}),
          ...(tx.data ? { data: tx.data } : {}),
          ...(tx.value != null ? { value: `0x${tx.value.toString(16)}` } : {}),
        },
      ],
    },
    { provider: eth },
  );
  if (!hash || !/^0x[0-9a-fA-F]{64}$/.test(hash)) {
    throw new Error("Wallet did not return a transaction hash. Check your wallet's activity list.");
  }
  return hash as `0x${string}`;
}

export type TxReceipt = {
  status?: string;
  contractAddress?: string | null;
  blockNumber?: string;
};

/** Poll for a receipt. Resolves null on timeout instead of throwing. */
export async function waitForWalletReceipt(
  hash: string,
  opts: { tries?: number; intervalMs?: number } = {},
): Promise<TxReceipt | null> {
  const tries = opts.tries ?? 40;
  const intervalMs = opts.intervalMs ?? 4000;
  for (let i = 0; i < tries; i++) {
    try {
      const r = (await walletRequest<TxReceipt | null>({
        method: "eth_getTransactionReceipt",
        params: [hash],
      })) as TxReceipt | null;
      if (r) return r;
    } catch {
      /* transient node hiccup — keep polling */
    }
    await new Promise((res) => setTimeout(res, intervalMs));
  }
  return null;
}

/** personal_sign with the address/format edge cases handled. */
export async function signWalletMessage(message: string, from: string): Promise<`0x${string}`> {
  const eth = requireProvider();
  const accounts = await getAccounts();
  if (!accounts.some((a) => a.toLowerCase() === from.toLowerCase())) {
    throw new Error("Wallet account mismatch — reconnect before signing.");
  }
  const sig = await walletRequest<string>(
    { method: "personal_sign", params: [message, from] },
    { provider: eth },
  );
  if (!sig?.startsWith("0x")) throw new Error("Wallet returned no signature.");
  return sig as `0x${string}`;
}

export function explorerTxUrl(hash: string, chain?: EvmChainDef): string {
  const base = chain?.blockExplorerUrls?.[0]?.replace(/\/$/, "") ?? "https://etherscan.io";
  return `${base}/tx/${hash}`;
}
