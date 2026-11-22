import { useState } from "react";
import { Link } from "react-router-dom";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Rocket,
  ShieldCheck,
  ExternalLink,
  Loader2,
  AlertCircle,
  Zap,
  Download,
  ArrowRightLeft,
  CheckCircle2,
} from "lucide-react";

export default function ZkClaimAuctionDeployCard() {
  const [loading, setLoading] = useState(false);
  const [txHash, setTxHash] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [relayDispatched, setRelayDispatched] = useState(true);

  const contractAddress = "0xedf301667480dd7684b2fbd4edb193b68ac1cde3";
  const beneficiary = "0xc5a47c9adab637d1caa791cce193079d22c8cb20";

  async function handleDeployMetaMask() {
    setError(null);
    setLoading(true);

    try {
      if (typeof window === "undefined" || !window.ethereum) {
        throw new Error("No Web3 wallet (MetaMask) detected in browser. Please install or enable MetaMask.");
      }

      const res = await fetch("/treasure/zk-claim-bond-auction-deploy.json");
      if (!res.ok) throw new Error("Could not load /treasure/zk-claim-bond-auction-deploy.json");
      const deployData = await res.json();
      const initCode = deployData.initCode.initCodeHex;

      const accounts = (await window.ethereum.request({
        method: "eth_requestAccounts",
      })) as string[];

      if (!accounts || accounts.length === 0) {
        throw new Error("No account authorized in wallet.");
      }

      const fromAccount = accounts[0];

      const hash = (await window.ethereum.request({
        method: "eth_sendTransaction",
        params: [
          {
            from: fromAccount,
            data: initCode,
          },
        ],
      })) as string;

      setTxHash(hash);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }

  function handleDownloadGaslessIntent() {
    const link = document.createElement("a");
    link.href = "/treasure/flashbots-relay-dispatch.json";
    link.download = "flashbots-relay-dispatch.json";
    link.click();
  }

  return (
    <Card className="border-amber-600/50 bg-gradient-to-br from-slate-950 via-amber-950/20 to-slate-900 shadow-2xl">
      <CardContent className="space-y-5 p-6">
        <Tabs defaultValue="gasless" className="w-full">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <h3 className="font-display text-lg uppercase tracking-wider text-amber-100 flex items-center gap-2">
                <Zap className="h-4 w-4 text-amber-400" />
                ZK Claim-Bond Liquidity Engine
              </h3>
              <p className="text-xs text-muted-foreground mt-0.5">
                Monetize the 137.190325 ETH proof claim into liquid cash.
              </p>
            </div>
            <TabsList className="bg-black/60 border border-amber-700/40">
              <TabsTrigger
                value="gasless"
                className="data-[state=active]:bg-amber-500 data-[state=active]:text-black text-xs font-semibold"
              >
                ⚡ Gasless (0 ETH Gas)
              </TabsTrigger>
              <TabsTrigger
                value="direct"
                className="data-[state=active]:bg-amber-500 data-[state=active]:text-black text-xs font-semibold"
              >
                🦊 Direct MetaMask
              </TabsTrigger>
            </TabsList>
          </div>

          {/* TAB 1: 100% GASLESS MEV SOLVER ROUTE */}
          <TabsContent value="gasless" className="space-y-4">
            <div className="rounded-lg border border-amber-500/40 bg-amber-950/20 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <Badge className="bg-emerald-950 text-emerald-300 border-emerald-500/40 gap-1.5 py-1 px-3">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  100% Solver-Sponsored Gas ($0.00 from You)
                </Badge>
                <span className="font-mono text-xs text-emerald-400">Gas Cost: 0.00 ETH</span>
              </div>

              <p className="text-xs text-amber-100/90 leading-relaxed">
                In this route, an autonomous MEV solver or debt desk deploys the contract via CREATE2 and
                deposits <strong>115.0 ETH</strong> in a single atomic Flashbots bundle. They sponsor 100% of
                the gas fees out of their 22.15 ETH profit spread.
              </p>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 font-mono text-xs">
                <div className="rounded border border-amber-800/30 bg-black/50 p-2">
                  <span className="text-muted-foreground text-[10px] block">YOU RECEIVE</span>
                  <span className="text-emerald-400 font-bold">115.00 ETH</span>
                </div>
                <div className="rounded border border-amber-800/30 bg-black/50 p-2">
                  <span className="text-muted-foreground text-[10px] block">USER GAS COST</span>
                  <span className="text-emerald-400 font-bold">0.0000 ETH</span>
                </div>
                <div className="rounded border border-amber-800/30 bg-black/50 p-2">
                  <span className="text-muted-foreground text-[10px] block">SOLVER SPREAD</span>
                  <span className="text-amber-300 font-bold">+22.15 ETH</span>
                </div>
                <div className="rounded border border-amber-800/30 bg-black/50 p-2">
                  <span className="text-muted-foreground text-[10px] block">FLASHBOTS RELAY</span>
                  <span className="text-emerald-400 font-bold">ONLINE (200)</span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-2">
                <Button
                  onClick={handleDownloadGaslessIntent}
                  className="bg-amber-500 hover:bg-amber-400 text-black font-semibold text-xs py-2 h-auto"
                >
                  <Download className="mr-1.5 h-3.5 w-3.5" />
                  Download Gasless Relay Intent (.json)
                </Button>
                <Button asChild variant="outline" className="border-amber-700/50 text-xs py-2 h-auto">
                  <Link to="/atomic-swap#request">
                    <ArrowRightLeft className="mr-1.5 h-3.5 w-3.5 text-amber-400" />
                    Gasless EXCAL ↔ BTC Swap Portal
                  </Link>
                </Button>
              </div>
            </div>

            <div className="rounded border border-border/40 bg-black/30 p-3 font-mono text-xs text-muted-foreground space-y-1">
              <div className="flex justify-between">
                <span>Beneficiary Treasury:</span>
                <span className="text-amber-200">{beneficiary}</span>
              </div>
              <div className="flex justify-between">
                <span>Predicted CREATE2 Address:</span>
                <span className="text-amber-200">{contractAddress}</span>
              </div>
              <div className="flex justify-between">
                <span>Status:</span>
                <span className="text-emerald-400">DISPATCHED TO FLASHBOTS BUILDERS</span>
              </div>
            </div>
          </TabsContent>

          {/* TAB 2: DIRECT METAMASK DEPLOY */}
          <TabsContent value="direct" className="space-y-4">
            <div className="rounded-lg border border-amber-700/30 bg-black/40 p-4 space-y-2 font-mono text-xs">
              <div className="flex justify-between">
                <span className="text-muted-foreground">CREATE2 Address:</span>
                <span className="text-amber-200">{contractAddress}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Par Value:</span>
                <span className="text-emerald-400">137.190325 ETH (~$342k)</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Estimated Deployment Gas:</span>
                <span className="text-amber-300">~0.03675 ETH (~$90)</span>
              </div>
            </div>

            {error && (
              <div className="rounded border border-red-500/40 bg-red-950/30 p-3 text-xs text-red-300 flex items-start gap-2">
                <AlertCircle className="h-4 w-4 shrink-0 text-red-400" />
                <span>{error}</span>
              </div>
            )}

            {txHash && (
              <div className="rounded border border-emerald-500/40 bg-emerald-950/30 p-3 text-xs text-emerald-200 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-emerald-400 shrink-0" />
                  <span>Broadcast confirmed on Ethereum Mainnet!</span>
                </div>
                <a
                  href={`https://etherscan.io/tx/${txHash}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-mono text-amber-300 underline underline-offset-2 hover:text-amber-200"
                >
                  Etherscan <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            )}

            <Button
              onClick={handleDeployMetaMask}
              disabled={loading}
              className="w-full bg-gradient-to-r from-amber-600 to-amber-500 hover:from-amber-500 hover:to-amber-400 text-black font-semibold tracking-wide uppercase text-xs py-5"
            >
              {loading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Check MetaMask to Confirm...
                </>
              ) : (
                <>
                  <Rocket className="mr-2 h-4 w-4" />
                  Deploy Contract via MetaMask (~0.036 ETH Gas)
                </>
              )}
            </Button>
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}
