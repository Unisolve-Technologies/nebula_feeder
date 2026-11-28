import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";
import svgr from "vite-plugin-svgr";

// https://vite.dev/config/
export default defineConfig({
  test: {
    include: ["src/**/*.test.ts"],
    environment: "node",
  },
  resolve: {
    alias: {
      "@": "/src",
    },
  },
  plugins: [
    react(),
    svgr({
      svgrOptions: {
        icon: true,
        // This will transform your SVG to a React component
        exportType: "named",
        namedExport: "ReactComponent",
      },
    }),
  ],
  server: {
    // The backend only allows the http://localhost:5173 origin, so never drift
    // to another port: fail loudly instead of getting "Origin not allowed".
    port: 5173,
    strictPort: true,
    // Nebula API in dev. Override with VITE_PROXY_TARGET.
    proxy: {
      "/api": process.env.VITE_PROXY_TARGET ?? "https://changes-minneapolis-what-slight.trycloudflare.com",
    },
  },
  build: {
    rolldownOptions: {
      onwarn(warning, warn) {
        // Skip eval warnings from react-jvectormap
        if (
          warning.code === "EVAL" &&
          warning.id?.includes("@react-jvectormap")
        ) {
          return;
        }
        warn(warning);
      },
    },
  },
});
