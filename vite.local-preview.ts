import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tsconfigPaths from "vite-tsconfig-paths";

// Separate origin and no PWA plugin so this preview cannot reuse a live push worker.
export default defineConfig({
  plugins: [react(), tsconfigPaths()],
  server: {
    host: "127.0.0.1",
    port: 5175,
    strictPort: true,
    proxy: {
      "/preview-api/": {
        target: "http://127.0.0.1:3202",
        rewrite: path => path.slice("/preview-api".length),
        proxyTimeout: 15000,
      },
    },
    headers: {
      "Content-Security-Policy": "connect-src 'self' ws://127.0.0.1:5175 http://127.0.0.1:3202; form-action 'self'; frame-ancestors 'none'",
    },
  },
});
