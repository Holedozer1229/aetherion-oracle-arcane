/**
 * Reusable connect / disconnect wallet button — MetaMask icon + deep link hint on mobile.
 */

import { Loader2 } from "lucide-react";
import { Button, type ButtonProps } from "@/components/ui/button";
import { useAetherionWallet } from "@/hooks/useAetherionWallet";
import type { ConnectWalletOptions } from "@/lib/walletConnect";

function MetaMaskIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden
    >
      <path
        d="M21.5 2.5L13.5 8.5L15 4.5L21.5 2.5Z"
        fill="#E17726"
        stroke="#E17726"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M2.5 2.5L10.4 8.6L9 4.5L2.5 2.5Z"
        fill="#E27625"
        stroke="#E27625"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M18.5 16.5L16.5 20.5L21 21.5L22.5 16.6L18.5 16.5Z"
        fill="#E27625"
        stroke="#E27625"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M1.5 16.6L3 21.5L7.5 20.5L5.5 16.5L1.5 16.6Z"
        fill="#E27625"
        stroke="#E27625"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M7 10.5L5.5 12.5L7.5 12.3L7 10.5Z"
        fill="#E27625"
        stroke="#E27625"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M17 10.5L17.5 12.3L19.5 12.5L17 10.5Z"
        fill="#E27625"
        stroke="#E27625"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M7.5 20.5L12 18.5L8.5 15.5L7.5 20.5Z"
        fill="#D5BFB2"
        stroke="#D5BFB2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M16.5 20.5L15.5 15.5L12 18.5L16.5 20.5Z"
        fill="#D5BFB2"
        stroke="#D5BFB2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M21 21.5L16.5 20.5L17.5 17L21 21.5Z"
        fill="#233447"
        stroke="#233447"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M3 21.5L6.5 17L7.5 20.5L3 21.5Z"
        fill="#233447"
        stroke="#233447"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M19.5 12.5L17 10.5H13.5L12 14.5L10.5 10.5H7L4.5 12.5L5.5 16.5L7.5 20.5L12 18.5L16.5 20.5L18.5 16.5L19.5 12.5Z"
        fill="#CC6228"
        stroke="#CC6228"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function shortAddr(a: string) {
  return `${a.slice(0, 6)}…${a.slice(-4)}`;
}

type Props = Omit<ButtonProps, "onClick"> & {
  connectOptions?: ConnectWalletOptions;
  showDeepLinkHint?: boolean;
  connectedLabel?: (account: string) => string;
};

export default function ConnectWallet({
  connectOptions,
  showDeepLinkHint = true,
  connectedLabel,
  variant = "default",
  size = "default",
  className,
  disabled,
  ...rest
}: Props) {
  const { account, connecting, connect, disconnect, isMobile, deepLink, walletName } = useAetherionWallet();

  if (account) {
    return (
      <Button
        type="button"
        variant="outline"
        size={size}
        className={className}
        onClick={() => void disconnect()}
        data-testid="wallet-disconnect"
        {...rest}
      >
        <MetaMaskIcon className="mr-2 h-4 w-4" />
        {connectedLabel ? connectedLabel(account) : `${walletName} · ${shortAddr(account)}`}
      </Button>
    );
  }

  return (
    <div className="inline-flex flex-col items-start gap-1">
      <Button
        type="button"
        variant={variant}
        size={size}
        className={className}
        disabled={disabled || connecting}
        onClick={() => void connect(connectOptions)}
        data-testid="wallet-connect"
        {...rest}
      >
        {connecting ? (
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
        ) : (
          <MetaMaskIcon className="mr-2 h-4 w-4" />
        )}
        Connect Wallet
      </Button>
      {showDeepLinkHint && isMobile && (
        <a
          href={deepLink}
          className="text-[10px] text-muted-foreground underline underline-offset-2"
          data-testid="wallet-metamask-deeplink"
        >
          Open in MetaMask app
        </a>
      )}
    </div>
  );
}
