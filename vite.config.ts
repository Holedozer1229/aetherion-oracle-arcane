import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const excaliburRpcUrl = env.EXCALIBUR_RPC_URL || "http://127.0.0.1:9432";

  const isElectron =
    mode === "electron" ||
    Boolean(process.env.ELECTRON_BUILD) ||
    Boolean(process.env.npm_lifecycle_event?.includes("electron"));
  return {
    base: process.env.VITE_BASE || (isElectron ? "./" : "/"),
    server: {
      host: "127.0.0.1",
      port: 8080,
      hmr: {
        overlay: false,
      },
      proxy: {
        "/api/excalibur-rpc": {
          target: excaliburRpcUrl,
          changeOrigin: true,
          rewrite: () => "/",
        },
        "/solana-rpc": {
          target: "https://api.devnet.solana.com",
          changeOrigin: true,
          secure: true,
          rewrite: (path) => path.replace(/^\/solana-rpc/, ""),
        },
      },
    },
    plugins: [react()].filter(Boolean),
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
      sourcemap: true,
      chunkSizeWarningLimit: 700,
      modulePreload: {
        resolveDependencies(filename, deps) {
          return deps.filter(
            (dep) =>
              !dep.includes("solana-vendor") &&
              !dep.includes("viem-vendor") &&
              !dep.includes("pdf-vendor") &&
              !dep.includes("motion-vendor"),
          );
        },
      },
      rollupOptions: {
        output: {
          manualChunks: {
            "react-vendor": ["react", "react-dom", "react-router-dom"],
            "query-vendor": ["@tanstack/react-query"],
            "supabase-vendor": ["@supabase/supabase-js"],
            "chain-vendor": [
              "@solana/wallet-adapter-base",
              "@solana/wallet-adapter-react",
              "@solana/wallet-adapter-phantom",
              "@solana/wallet-adapter-solflare",
              "ethers",
              "viem",
              "@wormhole-foundation/sdk",
            ],
            "pdf-vendor": ["jspdf", "html-to-image"],
            "motion-vendor": ["framer-motion"],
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
      dedupe: [
        "react",
        "react-dom",
        "react/jsx-runtime",
        "react/jsx-dev-runtime",
        "@tanstack/react-query",
        "@tanstack/query-core",
        "react-router-dom",
        "@supabase/supabase-js",
      ],
    },
  };
});
