import { CheckCircle2, Loader2, XCircle } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { normalizeWalletError, type NormalizedWalletError } from "@/lib/walletErrors";

export type TxState =
  | { phase: "idle" }
  | { phase: "pending"; title: string; message?: string }
  | { phase: "success"; title: string; message?: string; hash?: string; explorerUrl?: string }
  | { phase: "error"; error: NormalizedWalletError; retry?: () => void };

export const txIdle: TxState = { phase: "idle" };
export function txError(err: unknown, retry?: () => void): TxState {
  return { phase: "error", error: normalizeWalletError(err), retry };
}

/** One shared dialog for connect / sign / send / call wallet flows. */
export function TxStatusDialog({ state, onClose }: { state: TxState; onClose: () => void }) {
  const open = state.phase !== "idle";
  return (
    <Dialog open={open} onOpenChange={(o) => !o && state.phase !== "pending" && onClose()}>
      <DialogContent data-testid="tx-status-dialog">
        {state.phase === "pending" && (
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Loader2 className="h-5 w-5 animate-spin" /> {state.title}
            </DialogTitle>
            <DialogDescription>{state.message ?? "Confirm in your wallet to continue."}</DialogDescription>
          </DialogHeader>
        )}
        {state.phase === "success" && (
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-primary" /> {state.title}
            </DialogTitle>
            <DialogDescription>{state.message}</DialogDescription>
            {state.hash && (
              <p className="break-all font-mono text-xs text-muted-foreground">
                {state.explorerUrl ? (
                  <a href={state.explorerUrl} target="_blank" rel="noreferrer" className="underline">
                    {state.hash}
                  </a>
                ) : (
                  state.hash
                )}
              </p>
            )}
          </DialogHeader>
        )}
        {state.phase === "error" && (
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <XCircle className="h-5 w-5 text-destructive" /> {state.error.title}
            </DialogTitle>
            <DialogDescription>{state.error.message}</DialogDescription>
            {state.error.raw && state.error.raw !== state.error.message && (
              <details className="text-xs text-muted-foreground">
                <summary className="cursor-pointer">Details</summary>
                <p className="mt-1 break-all font-mono">{state.error.raw}</p>
              </details>
            )}
          </DialogHeader>
        )}
        {state.phase !== "pending" && (
          <DialogFooter>
            {state.phase === "error" && state.error.retryable && state.retry && (
              <Button
                onClick={() => {
                  const r = state.retry!;
                  onClose();
                  r();
                }}
              >
                Try again
              </Button>
            )}
            <Button variant="outline" onClick={onClose}>
              Close
            </Button>
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  );
}
