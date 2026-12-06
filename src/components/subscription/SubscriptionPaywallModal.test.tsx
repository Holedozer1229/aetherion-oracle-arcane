import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { SubscriptionPaywallModal } from "./SubscriptionPaywallModal";

function CurrentLocation() {
  const location = useLocation();
  return <output data-testid="current-location">{location.pathname}{location.search}</output>;
}

describe("SubscriptionPaywallModal", () => {
  it("routes paid plans to verified checkout instead of locally activating a fake payment", () => {
    const onOpenChange = vi.fn();

    render(
      <MemoryRouter initialEntries={["/chat"]}>
        <SubscriptionPaywallModal open onOpenChange={onOpenChange} />
        <CurrentLocation />
      </MemoryRouter>,
    );

    expect(
      screen.queryByRole("button", { name: /verify on-chain lock & activate/i }),
    ).not.toBeInTheDocument();
    expect(screen.queryByText(/bc1qtestcounterpartyaddress/i)).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Seeker" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Founder" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Oracle Pro" })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /view founder checkout/i }));

    expect(screen.getByTestId("current-location")).toHaveTextContent("/?open=founder");
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});