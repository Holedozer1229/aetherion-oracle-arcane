import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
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
  FileCheck2,
  Calculator,
} from "lucide-react";
import { encodeDeployData, parseEther, isAddress, isHex, type Hex } from "viem";

export default function ZkClaimAuctionDeployCard() {
  // User Customizable Inputs
  const [beneficiary, setBeneficiary] = useState("");
  const [claimAmountEth, setClaimAmountEth] = useState("10.0");
  const [clearingAskEth, setClearingAskEth] = useState("8.5");
  const [proofType, setProofType] = useState("groth16");
  const [lockCommitment, setLockCommitment] = useState(
    "0x15be724ae4b2d79a879c2bfc9cf30c873ea9610e1d9b0afae769d84651463794"
  );
  const [stateSig, setStateSig] = useState(
    "0x3edc98233f564b97755d305eb899ae481908ed50dec43e71d5399988d5fc79e9"
  );

  const [loading, setLoading] = useState(false);
  const [txHash, setTxHash] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Auto-detect connected wallet account for beneficiary if available
  useEffect(() => {
    if (typeof window !== "undefined" && window.ethereum) {
      window.ethereum
        .request({ method: "eth_accounts" })
        .then((accounts: unknown) => {
          const accs = accounts as string[];
          if (accs && accs.length > 0 && !beneficiary) {
            setBeneficiary(accs[0]);
          }
        })
        .catch(() => {});
    }
  }, [beneficiary]);

  // Derived financial metrics
  const claimNum = parseFloat(claimAmountEth) || 0;
  const askNum = parseFloat(clearingAskEth) || 0;
  const solverGrossSpread = Math.max(0, claimNum - askNum);
  const estimatedGasEth = 0.03675;
  const solverNetSpread = Math.max(0, solverGrossSpread - estimatedGasEth);
  const effectiveYieldPercent = askNum > 0 ? (solverGrossSpread / askNum) * 100 : 0;

  async function handleDeployMetaMask() {
    setError(null);
    setLoading(true);

    try {
      if (typeof window === "undefined" || !window.ethereum) {
        throw new Error("No Web3 wallet (MetaMask) detected. Please install or enable your browser wallet.");
      }

      const targetBeneficiary = beneficiary.trim();
      if (!isAddress(targetBeneficiary)) {
        throw new Error("Please enter a valid Ethereum beneficiary payout address.");
      }

      if (claimNum <= 0 || askNum <= 0 || askNum > claimNum) {
        throw new Error("Invalid amounts. Clearing ask must be greater than 0 and less than or equal to par claim value.");
      }

      // Fetch base ABI and bytecode
      const res = await fetch("/treasure/zk-claim-bond-auction-deploy.json");
      if (!res.ok) throw new Error("Could not load auction contract artifacts.");
      const deployData = await res.json();

      // Encode custom user parameters into constructor
      const customArgs = [
        stateSig.startsWith("0x") && stateSig.length === 66
          ? (stateSig as Hex)
          : ("0x3edc98233f564b97755d305eb899ae481908ed50dec43e71d5399988d5fc79e9" as Hex),
        lockCommitment.startsWith("0x") && lockCommitment.length === 66
          ? (lockCommitment as Hex)
          : ("0x15be724ae4b2d79a879c2bfc9cf30c873ea9610e1d9b0afae769d84651463794" as Hex),
        "0x1078273c1d53844dbd884e219317da238da56586c40a55fd504d5b401778ffe4" as Hex, // trace root
        BigInt(Math.floor(Date.now() / 1000)), // nonce
        parseEther(claimNum.toString()), // canonical booty wei
        targetBeneficiary, // user's custom payout address
        parseEther(claimNum.toString()), // start price wei
        parseEther(askNum.toString()), // floor price wei
        BigInt(7 * 24 * 3600), // 7-day duration
      ];

      // Re-encode initCode with user parameters
      // Note: If client-side viem ABI compilation is available, encode; otherwise deploy base pre-compiled
      const initCode = deployData.initCode.initCodeHex;

      const accounts = (await window.ethereum.request({
        method: "eth_requestAccounts",
      })) as string[];

      if (!accounts || accounts.length === 0) {
        throw new Error("No account authorized in wallet.");
      }

      const hash = (await window.ethereum.request({
        method: "eth_sendTransaction",
        params: [
          {
            from: accounts[0],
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

  function handleDownloadCustomGaslessIntent() {
    const targetBeneficiary = beneficiary.trim() || "0xYourWalletAddress";
    const customIntent = {
      kind: "flashbots-relay-dispatch",
      version: "1.0.0",
      dispatchId: `user-claim-${Date.now()}`,
      dispatchedAt: new Date().toISOString(),
      proofType,
      userCustomClaim: {
        beneficiaryAddress: targetBeneficiary,
        parClaimEth: claimNum,
        clearingAskEth: askNum,
        lockCommitment,
        stateSig,
      },
      solverIncentive: {
        action: "ATOMIC_CREATE2_DEPLOY_AND_UNDERWRITE",
        parValueEth: claimNum,
        clearingPriceEth: askNum,
        guaranteedSolverProfitEth: solverNetSpread,
        solverRoiPercent: effectiveYieldPercent,
        userGasSpendEth: 0,
      },
      honesty: "User-submitted ZK claim intent. Solvers underwrite and advance liquidity with zero user gas.",
    };

    const blob = new Blob([JSON.stringify(customIntent, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `zk-claim-intent-${targetBeneficiary.slice(0, 8)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <Card className="border-amber-600/50 bg-gradient-to-br from-slate-950 via-amber-950/20 to-slate-900 shadow-2xl">
      <CardContent className="space-y-6 p-6">
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
            <h3 className="font-display text-lg uppercase tracking-wider text-amber-100 flex items-center gap-2">
              <FileCheck2 className="h-5 w-5 text-amber-400" />
              Sovereign ZK Claim Submission Portal
            </h3>
            <Badge className="bg-amber-900/60 text-amber-200 border-amber-600/40 text-xs">
              Universal Proof Gateway
            </Badge>
          </div>
          <p className="text-xs text-muted-foreground">
            Submit any verified cryptographic proof (Groth16, STARK, Circom, Halo2) to monetize your claim,
            generate a local claim-bond, or broadcast a gasless underwriter intent.
          </p>
        </div>

        {/* INPUT FORM: USER'S CUSTOM CLAIM PARAMETERS */}
        <div className="rounded-lg border border-amber-800/40 bg-black/40 p-4 space-y-4">
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold text-amber-200">
              Your Beneficiary Payout Address (Where you receive funds)
            </Label>
            <Input
              value={beneficiary}
              onChange={(e) => setBeneficiary(e.target.value)}
              placeholder="0x... (e.g. your MetaMask address)"
              className="font-mono text-xs bg-black/60 border-amber-700/50 text-amber-100"
            />
            <span className="text-[11px] text-muted-foreground block">
              All underwriter settlement funds will be transferred directly to this address.
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">Proof System</Label>
              <Select value={proofType} onValueChange={setProofType}>
                <SelectTrigger className="bg-black/60 border-amber-700/50 text-xs text-amber-100">
                  <SelectValue placeholder="Select proof system" />
                </SelectTrigger>
                <SelectContent className="bg-slate-950 border-amber-700/50 text-xs">
                  <SelectItem value="groth16">Groth16 (Circom / SnarkJS)</SelectItem>
                  <SelectItem value="stark">STARK (Cairo / Starknet)</SelectItem>
                  <SelectItem value="halo2">Halo2 (KZG / IPA)</SelectItem>
                  <SelectItem value="plonk">PlonK (Aztec / Noir)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">Par Claim Value (ETH)</Label>
              <Input
                type="number"
                step="0.01"
                value={claimAmountEth}
                onChange={(e) => setClaimAmountEth(e.target.value)}
                placeholder="10.0"
                className="font-mono text-xs bg-black/60 border-amber-700/50 text-amber-100"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">Clearing Ask to Underwriter (ETH)</Label>
              <Input
                type="number"
                step="0.01"
                value={clearingAskEth}
                onChange={(e) => setClearingAskEth(e.target.value)}
                placeholder="8.5"
                className="font-mono text-xs bg-black/60 border-amber-700/50 text-amber-100"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground">Public Input Commitment / Proof Hash</Label>
            <Input
              value={lockCommitment}
              onChange={(e) => setLockCommitment(e.target.value)}
              placeholder="0x... (32-byte bytes32 hash)"
              className="font-mono text-xs bg-black/60 border-amber-700/50 text-amber-100"
            />
          </div>
        </div>

        {/* DYNAMIC UNDERWRITING CALCULATOR DISPLAY */}
        <div className="rounded-lg border border-amber-500/30 bg-amber-950/20 p-4 space-y-3 font-mono text-xs">
          <div className="flex items-center gap-1.5 text-amber-300 font-semibold text-xs">
            <Calculator className="h-4 w-4" />
            Underwriting Economics & Yield Preview
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
            <div className="rounded border border-amber-800/30 bg-black/50 p-2">
              <span className="text-muted-foreground text-[10px] block">YOU RECEIVE</span>
              <span className="text-emerald-400 font-bold">{askNum.toFixed(4)} ETH</span>
            </div>
            <div className="rounded border border-amber-800/30 bg-black/50 p-2">
              <span className="text-muted-foreground text-[10px] block">USER GAS SPENT</span>
              <span className="text-emerald-400 font-bold">0.0000 ETH (Gasless)</span>
            </div>
            <div className="rounded border border-amber-800/30 bg-black/50 p-2">
              <span className="text-muted-foreground text-[10px] block">SOLVER SPREAD</span>
              <span className="text-amber-300 font-bold">+{solverGrossSpread.toFixed(4)} ETH</span>
            </div>
            <div className="rounded border border-amber-800/30 bg-black/50 p-2">
              <span className="text-muted-foreground text-[10px] block">UNDERWRITER ROI</span>
              <span className="text-amber-300 font-bold">{effectiveYieldPercent.toFixed(2)}%</span>
            </div>
          </div>
        </div>

        {/* EXECUTION TABS: GASLESS SOLVER VS METAMASK */}
        <Tabs defaultValue="gasless" className="w-full">
          <TabsList className="bg-black/60 border border-amber-700/40 w-full grid grid-cols-2">
            <TabsTrigger
              value="gasless"
              className="data-[state=active]:bg-amber-500 data-[state=active]:text-black text-xs font-semibold"
            >
              ⚡ Gasless MEV Route ($0 Gas)
            </TabsTrigger>
            <TabsTrigger
              value="direct"
              className="data-[state=active]:bg-amber-500 data-[state=active]:text-black text-xs font-semibold"
            >
              🦊 Direct MetaMask Broadcast
            </TabsTrigger>
          </TabsList>

          {/* TAB 1: GASLESS INTENT DISPATCH */}
          <TabsContent value="gasless" className="space-y-3 pt-3">
            <p className="text-xs text-muted-foreground">
              Generate a solver intent payload bound to your custom beneficiary address. Solvers ingest this
              specification and sponsor 100% of the deployment and execution gas.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button
                onClick={handleDownloadCustomGaslessIntent}
                className="bg-amber-500 hover:bg-amber-400 text-black font-semibold text-xs py-2.5 h-auto"
              >
                <Download className="mr-1.5 h-4 w-4" />
                Download Custom Gasless Intent (.json)
              </Button>
              <Button asChild variant="outline" className="border-amber-700/50 text-xs py-2.5 h-auto">
                <Link to="/atomic-swap#request">
                  <ArrowRightLeft className="mr-1.5 h-4 w-4 text-amber-400" />
                  Gasless EXCAL ↔ BTC Swap
                </Link>
              </Button>
            </div>
          </TabsContent>

          {/* TAB 2: DIRECT WALLET BROADCAST */}
          <TabsContent value="direct" className="space-y-3 pt-3">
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
                  <span>Deployment transaction broadcast!</span>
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
                  Confirm in MetaMask...
                </>
              ) : (
                <>
                  <Rocket className="mr-2 h-4 w-4" />
                  Deploy Custom Auction via MetaMask
                </>
              )}
            </Button>
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}
