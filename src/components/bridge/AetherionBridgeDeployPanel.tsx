/**
 * Wallet-connected AetherionBridge deploy — Connect → Preflight → Deploy → Verify.
 * User wallet signs; no fake deploys. 137 ETH proof-ledger does NOT fund gas.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  CheckCircle2,
  Circle,
  Download,
  ExternalLink,
  Loader2,
  Rocket,
  Shield,
  Wallet,
  Zap,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { CANONICAL_BOOTY_ETH } from "@/lib/pirateTreasureFunding";
import {
  connectEvmWallet,
  detectWalletName,
  getEvmChainId,
  getInjectedProvider,
  getNativeBalance,
  switchOrAddChain,
} from "@/lib/evmWallet";
import {
  AETHERION_DEPLOY_ARTIFACT_PATH,
  buildDeployedAetherionArtifact,
  defaultAetherionDeployArtifact,
  downloadAetherionDeployArtifact,
  ETH_MAINNET,
  loadStoredAetherionDeploy,
  runAetherionDeployPreflight,
  saveStoredAetherionDeploy,
  waitForDeployReceipt,
  type AetherionBridgeDeployPreflight,
  type AetherionDeployStep,
  type StoredAetherionDeploy,
} from "@/lib/aetherionBridge";

const STEPS: { id: AetherionDeployStep; label: string }[] = [
  { id: "connect", label: "Connect wallet" },
  { id: "preflight", label: "Preflight" },
  { id: "deploy", label: "Deploy bridge" },
  { id: "verify", label: "Verify + claim path" },
];

function stepIndex(step: AetherionDeployStep): number {
  return STEPS.findIndex((s) => s.id === step);
}

function shortAddr(a: string) {
  return `${a.slice(0, 8)}…${a.slice(-6)}`;
}

function formatEth(wei: bigint, digits = 4): string {
  const whole = wei / 10n ** 18n;
  const frac = wei % 10n ** 18n;
  return `${whole}.${frac.toString().padStart(18, "0").slice(0, digits)}`;
}

type Props = { className?: string };

export default function AetherionBridgeDeployPanel({ className = "" }: Props) {
  const [account, setAccount] = useState<string | null>(null);
  const [walletName, setWalletName] = useState("—");
  const [chainId, setChainId] = useState<number | null>(null);
  const [balanceWei, setBalanceWei] = useState<bigint>(0n);
  const [preflight, setPreflight] = useState<AetherionBridgeDeployPreflight | null>(null);
  const [step, setStep] = useState<AetherionDeployStep>("connect");
  const [busy, setBusy] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [stored, setStored] = useState<StoredAetherionDeploy | null>(() => loadStoredAetherionDeploy());
  const [deployTxHash, setDeployTxHash] = useState<string | null>(null);

  const refreshBalance = useCallback(async (addr: string) => {
    const bal = await getNativeBalance(addr);
    setBalanceWei(bal);
    return bal;
  }, []);

  const estimateGas = useCallback(async (deployData: `0x${string}`, from: string) => {
    const eth = getInjectedProvider();
    if (!eth) return null;
    const hex = (await eth.request({
      method: "eth_estimateGas",
      params: [{ from, data: deployData }],
    })) as string;
    return BigInt(hex);
  }, []);

  const runPreflight = useCallback(async () => {
    const cid = chainId ?? (await getEvmChainId());
    setChainId(cid);
    const pre = await runAetherionDeployPreflight({
      signerAddress: account,
      balanceWei,
      chainId: cid,
      estimateGas: account ? estimateGas : undefined,
    });
    setPreflight(pre);
    setStep(pre.ok ? "deploy" : "preflight");
    return pre;
  }, [account, balanceWei, chainId, estimateGas]);

  const connect = async () => {
    setBusy("connect");
    setToast(null);
    try {
      const addr = await connectEvmWallet();
      setAccount(addr);
      setWalletName(detectWalletName(getInjectedProvider()));
      await switchOrAddChain(ETH_MAINNET);
      const cid = await getEvmChainId();
      setChainId(cid);
      await refreshBalance(addr);
      setStep("preflight");
      setToast("Connected — run preflight on Ethereum mainnet.");
    } catch (e) {
      setToast(e instanceof Error ? e.message : "Connect failed");
    } finally {
      setBusy(null);
    }
  };

  useEffect(() => {
    if (account && step === "preflight" && !preflight && !busy) {
      void runPreflight();
    }
  }, [account, step, preflight, busy, runPreflight]);

  const deploy = async () => {
    const eth = getInjectedProvider();
    if (!eth || !account || !preflight?.deployDataPreview) {
      setToast("Preflight must pass before deploy.");
      return;
    }
    setBusy("deploy");
    setToast(null);
    try {
      await switchOrAddChain(ETH_MAINNET);
      const hash = (await eth.request({
        method: "eth_sendTransaction",
        params: [{ from: account, data: preflight.deployDataPreview }],
      })) as string;
      setDeployTxHash(hash);
      setToast(`Deploy submitted — waiting for confirmation…`);

      const receipt = await waitForDeployReceipt(eth, hash);
      if (!receipt.contractAddress || receipt.status === "0x0") {
        setToast("Deploy failed — no contract address or tx reverted.");
        setStep("preflight");
        return;
      }

      const artifact = buildDeployedAetherionArtifact({
        deployer: account,
        bridgeAddress: receipt.contractAddress,
        deployTxHash: hash,
        deployMode: "CREATE",
        stateSig: preflight.stateSig!,
        tetraAttestationRoot: preflight.tetraAttestationRoot!,
        defaultVault: preflight.defaultVault,
        maxReleaseWei: preflight.maxReleaseWei,
        predictedCreate2: preflight.predictedCreate2,
        bytecodeHash: preflight.bytecodeHash!,
        preflight,
      });

      const record: StoredAetherionDeploy = {
        bridgeAddress: receipt.contractAddress,
        deployTxHash: hash,
        deployer: account,
        deployedAt: new Date().toISOString(),
        stateSig: preflight.stateSig!,
        tetraAttestationRoot: preflight.tetraAttestationRoot!,
        defaultVault: preflight.defaultVault,
        maxReleaseWei: preflight.maxReleaseWei,
        bytecodeHash: preflight.bytecodeHash!,
        artifact,
      };
      saveStoredAetherionDeploy(record);
      setStored(record);
      downloadAetherionDeployArtifact(artifact);
      setStep("verify");
      setToast(`AetherionBridge deployed at ${shortAddr(receipt.contractAddress)}`);
    } catch (e) {
      setToast(e instanceof Error ? e.message : "Deploy failed");
      setStep("preflight");
    } finally {
      setBusy(null);
    }
  };

  const currentStep = useMemo(() => stepIndex(step), [step]);

  return (
    <Card className={`border-primary/20 bg-card/80 backdrop-blur ${className}`}>
      <CardContent className="space-y-6 p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold flex items-center gap-2">
              <Shield className="h-5 w-5 text-primary" />
              Aetherion Bridge Deploy
            </h2>
            <p className="text-sm text-muted-foreground mt-1 max-w-xl">
              Aetherion-native L1 lock / STARK-proof release. Tetra attestation binding + vault routing.
              Distinct from SphinxBootyBridge.{" "}
              <strong>{CANONICAL_BOOTY_ETH} ETH proof-ledger does NOT fund deploy.</strong>
            </p>
          </div>
          <Badge variant="outline" className="shrink-0">
            {stored ? "Deployed (local)" : "Not deployed"}
          </Badge>
        </div>

        <ol className="flex flex-wrap gap-2 text-xs">
          {STEPS.map((s, i) => (
            <li
              key={s.id}
              className={`flex items-center gap-1 rounded-full px-3 py-1 ${
                i <= currentStep ? "bg-primary/15 text-primary" : "bg-muted text-muted-foreground"
              }`}
            >
              {i < currentStep ? (
                <CheckCircle2 className="h-3 w-3" />
              ) : i === currentStep ? (
                <Loader2 className={`h-3 w-3 ${busy ? "animate-spin" : ""}`} />
              ) : (
                <Circle className="h-3 w-3" />
              )}
              {s.label}
            </li>
          ))}
        </ol>

        {toast && (
          <p className="text-sm rounded-md border border-border/60 bg-muted/40 px-3 py-2">{toast}</p>
        )}

        {step === "connect" && (
          <Button onClick={connect} disabled={!!busy} className="gap-2">
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wallet className="h-4 w-4" />}
            Connect MetaMask / Rainbow
          </Button>
        )}

        {(step === "preflight" || step === "deploy") && preflight && (
          <div className="space-y-3 text-sm">
            <div className="grid gap-2 sm:grid-cols-2">
              <div>
                <span className="text-muted-foreground">Signer</span>
                <p className="font-mono text-xs">{account ? shortAddr(account) : "—"}</p>
              </div>
              <div>
                <span className="text-muted-foreground">Balance</span>
                <p>{formatEth(balanceWei)} ETH</p>
              </div>
              <div>
                <span className="text-muted-foreground">Tetra attestation</span>
                <p className="font-mono text-xs truncate">
                  {preflight.tetraAttestationRoot?.slice(0, 18) ?? "—"}…
                </p>
              </div>
              <div>
                <span className="text-muted-foreground">CREATE2 predicted</span>
                <p className="font-mono text-xs truncate">{preflight.predictedCreate2 ?? "—"}</p>
              </div>
            </div>

            {preflight.warnings.map((w) => (
              <p key={w} className="flex gap-2 text-amber-600 dark:text-amber-400">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                {w}
              </p>
            ))}
            {preflight.blockers.map((b) => (
              <p key={b} className="text-destructive text-xs">
                {b}
              </p>
            ))}

            <div className="flex flex-wrap gap-2">
              <Button variant="outline" size="sm" onClick={() => void runPreflight()} disabled={!!busy}>
                Re-run preflight
              </Button>
              {preflight.ok && (
                <Button size="sm" className="gap-2" onClick={() => setConfirmOpen(true)} disabled={!!busy}>
                  <Rocket className="h-4 w-4" />
                  Deploy AetherionBridge
                </Button>
              )}
            </div>
          </div>
        )}

        {step === "verify" && stored && (
          <div className="space-y-3 text-sm">
            <p className="flex items-center gap-2 text-green-600 dark:text-green-400">
              <CheckCircle2 className="h-4 w-4" />
              Bridge deployed at{" "}
              <a
                href={`https://etherscan.io/address/${stored.bridgeAddress}`}
                target="_blank"
                rel="noopener noreferrer"
                className="font-mono underline inline-flex items-center gap-1"
              >
                {shortAddr(stored.bridgeAddress)}
                <ExternalLink className="h-3 w-3" />
              </a>
            </p>
            {deployTxHash && (
              <p className="text-xs text-muted-foreground font-mono">tx {shortAddr(deployTxHash)}</p>
            )}
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" size="sm" className="gap-2" onClick={() => downloadAetherionDeployArtifact(stored.artifact)}>
                <Download className="h-4 w-4" />
                Download artifact
              </Button>
              <Button variant="outline" size="sm" asChild>
                <Link to="/exs">
                  <Zap className="h-4 w-4 mr-1" />
                  Tetra-PoW attestation
                </Link>
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              Next: fund bridge with real L1 ETH via depositLock, then claim via STARK proof (msg.value=0).
              CLI: <code className="text-primary">npm run bridge:aetherion:deploy</code>
            </p>
          </div>
        )}

        <p className="text-xs text-muted-foreground border-t border-border/40 pt-4">
          Artifact path:{" "}
          <a href={AETHERION_DEPLOY_ARTIFACT_PATH} className="text-primary hover:underline">
            {AETHERION_DEPLOY_ARTIFACT_PATH}
          </a>
          {" · "}
          <Link to="/bridge" className="text-primary hover:underline">
            SphinxOS bridge
          </Link>
        </p>

        <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Deploy AetherionBridge on mainnet?</AlertDialogTitle>
              <AlertDialogDescription>
                Your wallet will sign a contract-creation transaction and pay real L1 gas.
                The {CANONICAL_BOOTY_ETH} ETH SKYNT proof-ledger does not fund this transaction or the bridge balance.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                onClick={() => {
                  setConfirmOpen(false);
                  void deploy();
                }}
              >
                Sign & deploy
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </CardContent>
    </Card>
  );
}
