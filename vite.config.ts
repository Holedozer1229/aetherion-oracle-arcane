import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { componentTagger } from "lovable-tagger";

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  server: {
    host: "::",
    port: 8080,
    hmr: {
      overlay: false,
    },
    proxy: {
      "/solana-rpc": {
        target: "https://api.devnet.solana.com",
        changeOrigin: true,
        secure: true,
        rewrite: (path) => path.replace(/^\/solana-rpc/, ""),
      },
    },
  },
  plugins: [react(), mode === "development" && componentTagger()].filter(Boolean),
  define: {
    __BUILD_TIME__: JSON.stringify(new Date().toISOString()),
    __BUILD_MODE__: JSON.stringify(mode),
    global: "globalThis",
  },
  optimizeDeps: {
    include: ["buffer"],
    esbuildOptions: {
      define: {
        global: "globalThis",
      },
    },
  },
  build: {
    // Separate .map files bloat dist (~14MB) and slow deploys; omit in prod.
    // Use `sourcemap: "hidden"` locally if you need CI stack traces without serving maps.
    sourcemap: false,
    chunkSizeWarningLimit: 600,
    rollupOptions: {
      output: {
        // Keep heavy / rarely-changing vendors out of the app + landing chunks.
        manualChunks(id) {
          if (!id.includes("node_modules")) return;
          if (id.includes("react-dom") || id.includes("/react/") || id.includes("react-router")) {
            return "react-vendor";
          }
          if (id.includes("@tanstack/react-query") || id.includes("@tanstack/query-core")) {
            return "query-vendor";
          }
          if (id.includes("@supabase")) return "supabase-vendor";
          if (id.includes("framer-motion")) return "motion-vendor";
          if (id.includes("/viem") || id.includes("@wagmi") || id.includes("abitype")) {
            return "viem-vendor";
          }
          if (id.includes("@solana") || id.includes("bs58") || id.includes("borsh")) {
            return "solana-vendor";
          }
          if (id.includes("jspdf") || id.includes("html2canvas") || id.includes("canvg")) {
            return "pdf-vendor";
          }
        },
      },
    },
  },

  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
      buffer: "buffer/",
      "@solana-mobile/wallet-adapter-mobile": path.resolve(
        __dirname,
        "vendor/solana-mobile-wallet-stub/index.js",
      ),
    },
    dedupe: ["react", "react-dom", "react/jsx-runtime", "react/jsx-dev-runtime", "@tanstack/react-query", "@tanstack/query-core"],
  },
}));
