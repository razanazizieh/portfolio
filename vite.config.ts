import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import path from "path";
import { defineConfig } from "vite";

export default defineConfig(({ command, mode }) => {
  return {
    base: command === "build" ? "/portfolio/" : "/",
    plugins: [
      react(),
      tailwindcss(),
      command === "serve"
        ? {
            name: "dev-legacy-portfolio-redirect",
            configureServer(server) {
              server.middlewares.use((req, res, next) => {
                if (req.url === "/portfolio" || req.url === "/portfolio/") {
                  res.writeHead(302, { Location: "/" });
                  res.end();
                  return;
                }
                next();
              });
            },
          }
        : undefined,
    ].filter(Boolean),
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "./src"),
      },
      dedupe: ["react", "react-dom"],
    },
    optimizeDeps: {
      include: ["react", "react-dom", "react-dom/client", "react/jsx-runtime"],
    },
    server: {
      port: 3000,
      host: "0.0.0.0",
      allowedHosts: true,
      hmr: false,
    },
    esbuild: mode === "production" ? { drop: ["debugger"] } : {},
    build: {
      chunkSizeWarningLimit: 1200,
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (id.includes("node_modules")) {
              if (id.includes("react") || id.includes("react-dom") || id.includes("react-router")) {
                return "vendor";
              }
              if (id.includes("motion") || id.includes("lenis")) {
                return "motion-vendor";
              }
            }
          },
        },
      },
    },
  };
});
