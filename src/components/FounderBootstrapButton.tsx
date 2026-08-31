import { Link } from "react-router-dom";
import { Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FOUNDER_BOOTSTRAP_ROUTE } from "@/lib/founderBootstrap";

type Props = {
  via: "windfall" | "bridge";
  className?: string;
};

/** Founder-specific CTA — fund operator ETH then run Chronoloan live. */
export function FounderBootstrapButton({ via, className }: Props) {
  return (
    <Button
      asChild
      variant="default"
      className={className ?? "bg-amber-600 hover:bg-amber-500 text-white border-amber-400/30"}
      data-testid={`founder-bootstrap-btn-${via}`}
    >
      <Link to={FOUNDER_BOOTSTRAP_ROUTE}>
        <Wallet className="mr-2 h-4 w-4" />
        Bootstrap me
      </Link>
    </Button>
  );
}
