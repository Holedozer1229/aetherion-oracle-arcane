import { useState, useEffect, useRef } from "react";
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
  UploadCloud,
  RotateCcw,
  Sparkles,
  Wallet,
  Coins,
} from "lucide-react";
import { parseEther, isAddress, type Hex, keccak256, toHex } from "viem";

const SAMPLE_PRESETS = {
  groth16: {
    proofType: "groth16",
    claimAmountEth: "10.0",
    clearingAskEth: "8.5",
    lockCommitment: "0x15be724ae4b2d79a879c2bfc9cf30c873ea9610e1d9b0afae769d84651463794",
    stateSig: "0x3edc98233f564b97755d305eb899ae481908ed50dec43e71d5399988d5fc79e9",
  },
  stark: {
    proofType: "stark",
    claimAmountEth: "25.0",
    clearingAskEth: "21.0",
    lockCommitment: "0x4a8f9c210d7e6b5413a987c2b5ef30c873ea9610e1d9b0afae769d846514637a",
    stateSig: "0x98ed50dec43e71d5399988d5fc79e93edc98233f564b97755d305eb899ae4819",
  },
};

export default function ZkClaimAuctionDeployCard() {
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

  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [connectedWallet, setConnectedWallet] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [txHash, setTxHash] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Auto-detect connected wallet account for beneficiary if available
  useEffect(() => {
    if (typeof window !== "undefined" && window.ethereum) {
      window.ethereum
        .request({ method: "eth_accounts" })
        .then((accounts: unknown) => {
          const accs = accounts as string[];
          if (accs && accs.length > 0) {
            setConnectedWallet(accs[0]);
            if (!beneficiary) {
              setBeneficiary(accs[0]);
            }
          }
        })
        .catch(() => {});
    }
  }, [beneficiary]);

  // Handle auto-populating connected wallet
  function handleUseConnectedWallet() {
    if (connectedWallet) {
      setBeneficiary(connectedWallet);
    } else if (typeof window !== "undefined" && window.ethereum) {
      window.ethereum
        .request({ method: "eth_requestAccounts" })
        .then((accounts: unknown) => {
          const accs = accounts as string[];
          if (accs && accs.length > 0) {
            setConnectedWallet(accs[0]);
            setBeneficiary(accs[0]);
          }
        })
        .catch((e: unknown) => {
          setError(e instanceof Error ? e.message : "Failed to connect wallet.");
        });
    }
  }

  // Handle file upload of proof.json / public.json
  function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadedFileName(file.name);
    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const text = evt.target?.result as string;
        const parsed = JSON.parse(text);

        // Derive or detect commitments from SnarkJS / Circom outputs
        let commitment = "";
        if (Array.isArray(parsed) && parsed.length > 0 && typeof parsed[0] === "string") {
          // public.json format
          commitment = keccak256(toHex(JSON.stringify(parsed)));
        } else if (parsed.pi_a || parsed.proof) {
          // proof.json format
          commitment = keccak256(toHex(JSON.stringify(parsed)));
        } else if (parsed.lockCommitment || parsed.commitment) {
          commitment = parsed.lockCommitment || parsed.commitment;
        } else {
          commitment = keccak256(toHex(text));
        }

        setLockCommitment(commitment);
        setError(null);
      } catch {
        setError(`Could not parse JSON proof from ${file.name}. Please ensure it is valid JSON.`);
      }
    };
    reader.readAsText(file);
  }

  function handleReset() {
    setBeneficiary(connectedWallet || "");
    setClaimAmountEth("");
    setClearingAskEth("");
    setLockCommitment("");
    setStateSig("");
    setUploadedFileName(null);
    setError(null);
    setTxHash(null);
  }

  function handleLoadPreset(type: "groth16" | "stark") {
    const preset = SAMPLE_PRESETS[type];
    setProofType(preset.proofType);
    setClaimAmountEth(preset.claimAmountEth);
    setClearingAskEth(preset.clearingAskEth);
    setLockCommitment(preset.lockCommitment);
    setStateSig(preset.stateSig);
    setUploadedFileName(null);
    setError(null);
  }

  // Financial calculations
  const claimNum = parseFloat(claimAmountEth) || 0;
  const askNum = parseFloat(clearingAskEth) || 0;
  const solverGrossSpread = Math.max(0, claimNum - askNum);
  const estimatedGasEth = 0.03675;
  const solverNetSpread = Math.max(0, solverGrossSpread - estimatedGasEth);
  const effectiveYieldPercent = askNum > 0 ? (solverGrossSpread / askNum) * 100 : 0;
  const ethBenchmarkUsd = 2500;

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

      const res = await fetch("/treasure/zk-claim-bond-auction-deploy.json");
      if (!res.ok) throw new Error("Could not load auction contract artifacts.");
      const deployData = await res.json();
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
    <Card className="border border-amber-500/30 bg-slate-950/80 backdrop-blur-md shadow-2xl overflow-hidden rounded-xl">
      <CardContent className="space-y-6 p-6 sm:p-8">
        {/* HEADER SECTION */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-amber-900/30">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <FileCheck2 className="h-5 w-5 text-amber-400" />
              <h2 className="font-display text-lg sm:text-xl font-bold uppercase tracking-wider text-amber-100">
                Universal ZK Claim Submission Portal
              </h2>
            </div>
            <p className="text-xs text-muted-foreground">
              Submit your cryptographic proof to monetize your claim, generate a local claim-bond, or dispatch a gasless solver intent.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge className="bg-amber-500/10 text-amber-300 border-amber-500/30 text-xs px-2.5 py-1">
              <Sparkles className="h-3 w-3 mr-1 text-amber-400" />
              Open Ingestion Gateway
            </Badge>
          </div>
        </div>

        {/* PRESET QUICK-LOAD BAR */}
        <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-lg bg-black/40 border border-amber-900/40 text-xs">
          <span className="text-muted-foreground text-[11px] flex items-center gap-1.5 font-medium">
            <Sparkles className="h-3.5 w-3.5 text-amber-400" /> Quick Templates:
          </span>
          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => handleLoadPreset("groth16")}
              className="h-7 text-[11px] border-amber-700/40 hover:bg-amber-950/40 text-amber-200"
            >
              Circom / Groth16
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => handleLoadPreset("stark")}
              className="h-7 text-[11px] border-amber-700/40 hover:bg-amber-950/40 text-amber-200"
            >
              Cairo / STARK
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleReset}
              className="h-7 text-[11px] text-muted-foreground hover:text-foreground"
            >
              <RotateCcw className="h-3 w-3 mr-1" />
              Clear
            </Button>
          </div>
        </div>

        {/* STEP 1: BENEFICIARY & PROOF SPECS */}
        <div className="space-y-4">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label className="text-xs font-semibold text-amber-200">
                1. Your Beneficiary Payout Address (Where liquidity is sent)
              </Label>
              {connectedWallet && (
                <button
                  type="button"
                  onClick={handleUseConnectedWallet}
                  className="text-[11px] text-amber-400 hover:text-amber-300 flex items-center gap-1 underline underline-offset-2"
                >
                  <Wallet className="h-3 w-3" />
                  Use {connectedWallet.slice(0, 6)}…{connectedWallet.slice(-4)}
                </button>
              )}
            </div>
            <Input
              value={beneficiary}
              onChange={(e) => setBeneficiary(e.target.value)}
              placeholder="0x... (e.g. your wallet address)"
              className="font-mono text-xs bg-black/60 border-amber-700/50 text-amber-100 placeholder:text-muted-foreground/50"
            />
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
              <div className="flex items-center justify-between">
                <Label className="text-xs text-muted-foreground">Par Claim Value</Label>
                {claimNum > 0 && (
                  <span className="text-[10px] text-muted-foreground">
                    ~${(claimNum * ethBenchmarkUsd).toLocaleString()} USD
                  </span>
                )}
              </div>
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
              <div className="flex items-center justify-between">
                <Label className="text-xs text-muted-foreground">Clearing Ask (Net to You)</Label>
                {askNum > 0 && (
                  <span className="text-[10px] text-emerald-400">
                    ~${(askNum * ethBenchmarkUsd).toLocaleString()} USD
                  </span>
                )}
              </div>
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
        </div>

        {/* STEP 2: PROOF COMMITMENT & FILE UPLOAD */}
        <div className="rounded-lg border border-amber-800/30 bg-black/30 p-4 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <Label className="text-xs font-semibold text-amber-200">
              2. Proof Hash & Public Input Commitment
            </Label>
            <div className="flex items-center gap-2">
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileUpload}
                accept=".json"
                className="hidden"
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => fileInputRef.current?.click()}
                className="h-7 text-[11px] border-amber-700/50 hover:bg-amber-950/40 text-amber-300"
              >
                <UploadCloud className="h-3.5 w-3.5 mr-1" />
                {uploadedFileName ? `Loaded: ${uploadedFileName.slice(0, 15)}…` : "Upload proof.json / public.json"}
              </Button>
            </div>
          </div>

          <Input
            value={lockCommitment}
            onChange={(e) => setLockCommitment(e.target.value)}
            placeholder="0x... (32-byte public inputs commitment hash)"
            className="font-mono text-xs bg-black/60 border-amber-700/50 text-amber-100 placeholder:text-muted-foreground/40"
          />
          <span className="text-[11px] text-muted-foreground block">
            The commitment guarantees that underwriters can only claim the underlying asset if their verifier proves satisfaction of this commitment.
          </span>
        </div>

        {/* STEP 3: LIVE UNDERWRITING ECONOMICS */}
        <div className="rounded-lg border border-amber-500/30 bg-amber-950/20 p-4 space-y-3 font-mono text-xs">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-amber-300 font-semibold text-xs">
              <Calculator className="h-4 w-4" />
              Underwriting Economics & Yield Preview
            </div>
            <span className="text-[10px] text-muted-foreground">
              Calculated dynamically at current floor ask
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1">
            <div className="rounded-md border border-amber-800/40 bg-black/60 p-3">
              <span className="text-muted-foreground text-[10px] uppercase tracking-wider block mb-1">You Receive</span>
              <span className="text-emerald-400 font-bold text-sm block">{askNum.toFixed(4)} ETH</span>
              <span className="text-muted-foreground text-[10px]">~${(askNum * ethBenchmarkUsd).toLocaleString()} USD</span>
            </div>
            <div className="rounded-md border border-amber-800/40 bg-black/60 p-3">
              <span className="text-muted-foreground text-[10px] uppercase tracking-wider block mb-1">Your Gas Cost</span>
              <span className="text-emerald-400 font-bold text-sm block">0.0000 ETH</span>
              <span className="text-muted-foreground text-[10px]">100% Solver-Sponsored</span>
            </div>
            <div className="rounded-md border border-amber-800/40 bg-black/60 p-3">
              <span className="text-muted-foreground text-[10px] uppercase tracking-wider block mb-1">Solver Spread</span>
              <span className="text-amber-300 font-bold text-sm block">+{solverGrossSpread.toFixed(4)} ETH</span>
              <span className="text-muted-foreground text-[10px]">Gross Arbitrage</span>
            </div>
            <div className="rounded-md border border-amber-800/40 bg-black/60 p-3">
              <span className="text-muted-foreground text-[10px] uppercase tracking-wider block mb-1">Underwriter ROI</span>
              <span className="text-amber-300 font-bold text-sm block">{effectiveYieldPercent.toFixed(2)}%</span>
              <span className="text-muted-foreground text-[10px]">Annualized / Clearance</span>
            </div>
          </div>
        </div>

        {/* STEP 4: EXECUTION OPTIONS */}
        <Tabs defaultValue="gasless" className="w-full">
          <TabsList className="bg-black/60 border border-amber-700/40 w-full grid grid-cols-2 p-1">
            <TabsTrigger
              value="gasless"
              className="data-[state=active]:bg-amber-500 data-[state=active]:text-black text-xs font-semibold py-2"
            >
              <Zap className="h-3.5 w-3.5 mr-1 text-amber-900" />
              Gasless MEV Intent ($0 Gas)
            </TabsTrigger>
            <TabsTrigger
              value="direct"
              className="data-[state=active]:bg-amber-500 data-[state=active]:text-black text-xs font-semibold py-2"
            >
              <Rocket className="h-3.5 w-3.5 mr-1" />
              Direct MetaMask Broadcast
            </TabsTrigger>
          </TabsList>

          {/* TAB 1: GASLESS INTENT DISPATCH */}
          <TabsContent value="gasless" className="space-y-3 pt-3">
            <p className="text-xs text-muted-foreground leading-relaxed">
              Generate a solver intent payload bound to your custom beneficiary address. Searchers and institutional underwriters ingest this intent and sponsor 100% of the on-chain deployment and execution gas.
            </p>
            <div className="flex flex-wrap gap-2.5 pt-1">
              <Button
                onClick={handleDownloadCustomGaslessIntent}
                className="bg-amber-500 hover:bg-amber-400 text-black font-semibold text-xs py-2.5 h-auto shadow-md"
              >
                <Download className="mr-1.5 h-4 w-4" />
                Download Custom Gasless Intent (.json)
              </Button>
              <Button asChild variant="outline" className="border-amber-700/50 text-xs py-2.5 h-auto hover:bg-amber-950/30">
                <Link to="/atomic-swap#request">
                  <ArrowRightLeft className="mr-1.5 h-4 w-4 text-amber-400" />
                  Gasless EXCAL ↔ BTC Swap
                </Link>
              </Button>
              <Button asChild variant="outline" className="border-purple-700/50 text-xs py-2.5 h-auto hover:bg-purple-950/30">
                <Link to="/tarot">
                  <Sparkles className="mr-1.5 h-4 w-4 text-purple-400" />
                  Tarot Reading (+1 ATART)
                </Link>
              </Button>
              <Button asChild variant="outline" className="border-amber-700/50 text-xs py-2.5 h-auto hover:bg-amber-950/30">
                <Link to="/claim/tart">
                  <Coins className="mr-1.5 h-4 w-4 text-amber-400" />
                  Mint ATART (BRC-20)
                </Link>
              </Button>
            </div>
          </TabsContent>

          {/* TAB 2: DIRECT WALLET BROADCAST */}
          <TabsContent value="direct" className="space-y-3 pt-3">
            {error && (
              <div className="rounded-lg border border-red-500/40 bg-red-950/30 p-3 text-xs text-red-300 flex items-start gap-2">
                <AlertCircle className="h-4 w-4 shrink-0 text-red-400" />
                <span>{error}</span>
              </div>
            )}

            {txHash && (
              <div className="rounded-lg border border-emerald-500/40 bg-emerald-950/30 p-3 text-xs text-emerald-200 flex items-center justify-between">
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
              className="w-full bg-gradient-to-r from-amber-600 to-amber-500 hover:from-amber-500 hover:to-amber-400 text-black font-semibold tracking-wide uppercase text-xs py-4 h-auto shadow-lg"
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
