import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes, useLocation } from "react-router-dom";
import { useEffect } from "react";
import { initPixels } from "@/lib/pixels";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import Index from "./pages/Index.tsx";
import NotFound from "./pages/NotFound.tsx";
import Auth from "./pages/Auth.tsx";
import Contracts from "./pages/Contracts.tsx";
import Mining from "./pages/Mining.tsx";
import Ledger from "./pages/Ledger.tsx";
import Dreams from "./pages/Dreams.tsx";
import ResetPassword from "./pages/ResetPassword.tsx";
import Debug from "./pages/Debug.tsx";
import AdminAudit from "./pages/AdminAudit.tsx";
import AdminBrc20 from "./pages/AdminBrc20.tsx";
import TokenAetx from "./pages/TokenAetx.tsx";
import Wallet from "./pages/Wallet.tsx";
import { Terms, Privacy, Refund } from "./pages/Legal.tsx";
import CheckoutReturn from "./pages/CheckoutReturn.tsx";
import AetherionOracle from "./pages/AetherionOracle.tsx";
import OracleDashboard from "./pages/OracleDashboard.tsx";
import Welcome from "./pages/Welcome.tsx";
import PetitionPublic from "./pages/PetitionPublic.tsx";
import SharedDream from "./pages/SharedDream.tsx";
import DreamSymbol from "./pages/DreamSymbol.tsx";
import DreamSymbolsIndex from "./pages/DreamSymbolsIndex.tsx";
import Tarot from "./pages/Tarot.tsx";
import TarotMeanings from "./pages/TarotMeanings.tsx";
import TarotGuide from "./pages/TarotGuide.tsx";
import TarotCardMeaning from "./pages/TarotCardMeaning.tsx";
import TarotYesNo from "./pages/TarotYesNo.tsx";
import VerifyDivination from "./pages/VerifyDivination.tsx";
import Lp from "./pages/Lp.tsx";
import FunnelDashboard from "./pages/admin/FunnelDashboard.tsx";
import AdminSettings from "./pages/admin/Settings.tsx";
import Status from "./pages/Status.tsx";
import OracleLanding from "./pages/OracleLanding.tsx";
import Learn from "./pages/Learn.tsx";
import LearnArticle from "./pages/LearnArticle.tsx";
import Gallery from "./pages/Gallery.tsx";
import ClaimTart from "./pages/ClaimTart.tsx";
import ClaimTartDetail from "./pages/ClaimTartDetail.tsx";
import ClaimAetx from "./pages/ClaimAetx.tsx";
import OracleCard from "./pages/OracleCard.tsx";
import ForceOracle from "./pages/ForceOracle.tsx";
import Chat from "./pages/Chat.tsx";
import Emf from "./pages/Emf.tsx";
import Divinations from "./pages/Divinations.tsx";
import Tokenomics from "./pages/Tokenomics.tsx";
import PuzzleSolver from "./pages/PuzzleSolver.tsx";
import Cosmic8Ball from "./pages/Cosmic8Ball.tsx";
import QuantumHunt from "./pages/QuantumHunt.tsx";


const queryClient = new QueryClient();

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

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <PixelGate />
        <Routes>
          <Route path="/" element={<Index />} />
          <Route path="/auth" element={<Auth />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="/contracts" element={<Contracts />} />
          <Route path="/mining" element={<Mining />} />
          <Route path="/ledger" element={<Ledger />} />
          <Route path="/dreams" element={<Dreams />} />
          <Route path="/dreams/symbols" element={<DreamSymbolsIndex />} />
          <Route path="/dreams/symbols/:slug" element={<DreamSymbol />} />
          <Route path="/tarot" element={<Tarot />} />
          <Route path="/tarot/yes-no" element={<TarotYesNo />} />
          <Route path="/tarot/meanings" element={<TarotMeanings />} />
          <Route path="/tarot/guide" element={<TarotGuide />} />
          <Route path="/tarot/meanings/:slug" element={<TarotCardMeaning />} />
          <Route path="/claim/tart" element={<ClaimTart />} />
          <Route path="/claim/tart/:id" element={<ClaimTartDetail />} />
          <Route path="/claim/aetx" element={<ClaimAetx />} />
          <Route path="/oracle-card" element={<OracleCard />} />
          <Route path="/emf" element={<Emf />} />
          <Route path="/verify" element={<VerifyDivination />} />
          <Route path="/d/:token" element={<SharedDream />} />
          <Route path="/debug" element={<Debug />} />
          <Route path="/admin/audit" element={<AdminAudit />} />
          <Route path="/admin/funnel" element={<FunnelDashboard />} />
          <Route path="/admin/brc20" element={<AdminBrc20 />} />
          <Route path="/admin/settings" element={<AdminSettings />} />
          <Route path="/lp" element={<Lp />} />
          <Route path="/token/aetx" element={<TokenAetx />} />
          <Route path="/tokenomics" element={<Tokenomics />} />
          <Route path="/wallet" element={<Wallet />} />
          <Route path="/terms" element={<Terms />} />
          <Route path="/privacy" element={<Privacy />} />
          <Route path="/refund" element={<Refund />} />
          <Route path="/checkout/return" element={<CheckoutReturn />} />
          <Route path="/oracle" element={<AetherionOracle />} />
          <Route path="/dashboard" element={<OracleDashboard />} />
          <Route path="/welcome" element={<Welcome />} />
          <Route path="/oracle/:slug" element={<OracleLanding />} />
          <Route path="/learn" element={<Learn />} />
          <Route path="/learn/:slug" element={<LearnArticle />} />
          <Route path="/gallery" element={<Gallery />} />
          <Route path="/petition/:id" element={<PetitionPublic />} />
          <Route path="/status" element={<Status />} />
          <Route path="/lattice/force" element={<ForceOracle />} />
          <Route path="/chat" element={<Chat />} />
          <Route path="/chat/:threadId" element={<Chat />} />
          <Route path="/divinations" element={<Divinations />} />
          <Route path="/puzzle" element={<PuzzleSolver />} />
          <Route path="/oracle-8ball" element={<Cosmic8Ball />} />
          <Route path="/quantum-hunt" element={<QuantumHunt />} />
          {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
          <Route path="*" element={<NotFound />} />
        </Routes>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
