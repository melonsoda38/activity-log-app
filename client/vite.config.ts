import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: "./src/test/setup.ts"
  },
  server: {
    host: "0.0.0.0",
    port: 49582,
    strictPort: true,
    proxy: {
      "/api": {
        target: "http://127.0.0.1:58234",
        changeOrigin: true,
        configure(proxy) {
          proxy.on("proxyReq", (proxyReq) => {
            proxyReq.setHeader("Origin", "http://127.0.0.1:58234");
          });
        }
      }
    },
    allowedHosts: ['icebox.tail84eaef.ts.net'],
  },
});
