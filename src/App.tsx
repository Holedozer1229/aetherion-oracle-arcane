import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes, useLocation } from "react-router-dom";
import { Suspense, lazy, useEffect } from "react";
import { initPixels } from "@/lib/pixels";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { WalletProvider } from "@/components/wallet/WalletProvider";

const Home = lazy(() => import("./pages/Home.tsx"));
const NotFound = lazy(() => import("./pages/NotFound.tsx"));
const Auth = lazy(() => import("./pages/Auth.tsx"));
const AuthCallback = lazy(() => import("./pages/AuthCallback.tsx"));
const P2p = lazy(() => import("./pages/P2p.tsx"));
const P2pPeers = lazy(() => import("./pages/P2pPeers.tsx"));
const P2pForge = lazy(() => import("./pages/P2pForge.tsx"));
const P2pCabal = lazy(() => import("./pages/P2pCabal.tsx"));
const P2pJoin = lazy(() => import("./pages/P2pJoin.tsx"));
const P2pLeaderboard = lazy(() => import("./pages/P2pLeaderboard.tsx"));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000,
      gcTime: 10 * 60 * 1000,
      refetchOnWindowFocus: false,
      refetchOnReconnect: true,
      retry: 1,
    },
  },
});

const PIXEL_ROUTES = ["/lp", "/tarot", "/auth"];
function PixelGate() {
  const { pathname } = useLocation();
  useEffect(() => {
    if (PIXEL_ROUTES.some((p) => pathname === p || pathname.startsWith(`${p}/`))) {
      initPixels();
    }
  }, [pathname]);
  return null;
}

function RouteFallback() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-background" role="status" aria-live="polite" aria-label="Loading">
      <div className="h-6 w-6 rounded-full border-2 border-primary/30 border-t-primary animate-spin" />
    </div>
  );
}

const App = () => (
  <QueryClientProvider client={queryClient}>
    <WalletProvider>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <PixelGate />
          <Suspense fallback={<RouteFallback />}>
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/auth" element={<Auth />} />
              <Route path="/auth/callback" element={<AuthCallback />} />
              <Route path="/p2p" element={<P2p />} />
              <Route path="/p2p/peers" element={<P2pPeers />} />
              <Route path="/p2p/forge" element={<P2pForge />} />
              <Route path="/p2p/cabal" element={<P2pCabal />} />
              <Route path="/p2p/join" element={<P2pJoin />} />
              <Route path="/p2p/leaderboard" element={<P2pLeaderboard />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
        </BrowserRouter>
      </TooltipProvider>
    </WalletProvider>
  </QueryClientProvider>
);

export default App;
