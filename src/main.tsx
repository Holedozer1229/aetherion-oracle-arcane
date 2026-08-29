import { Buffer } from "buffer";
import { createRoot } from "react-dom/client";
import { HelmetProvider } from "react-helmet-async";
import App from "./App.tsx";
import "./index.css";

// Solana web3.js / wallet-adapter expect Node Buffer in the browser.
const g = globalThis as typeof globalThis & { Buffer?: typeof Buffer; global?: typeof globalThis };
g.Buffer = g.Buffer ?? Buffer;
g.global = g.global ?? g;

createRoot(document.getElementById("root")!).render(
  <HelmetProvider>
    <App />
  </HelmetProvider>,
);
