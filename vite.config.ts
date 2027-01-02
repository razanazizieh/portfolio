import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import path from "path";
import { defineConfig, type Plugin } from "vite";

function preloadPrimaryFontsPlugin(): Plugin {
  const TARGET_FONT_PATTERNS = [
    /^assets\/inter-tight-latin-wght-normal-[^/]+\.woff2$/,
    /^assets\/instrument-serif-latin-400-italic-[^/]+\.woff2$/,
  ];
  const DEV_FONT_PATHS = [
    "/node_modules/@fontsource-variable/inter-tight/files/inter-tight-latin-wght-normal.woff2",
    "/node_modules/@fontsource/instrument-serif/files/instrument-serif-latin-400-italic.woff2",
  ];
  let resolvedBase = "/";

  const renderLinks = (hrefs: string[]) =>
    hrefs
      .map(
        (href) =>
          `    <link rel="preload" as="font" type="font/woff2" href="${href}" crossorigin />`
      )
      .join("\n");

  return {
    name: "preload-primary-fonts",
    configResolved(config) {
      resolvedBase = config.base.endsWith("/") ? config.base : `${config.base}/`;
    },
    transformIndexHtml: {
      order: "post",
      handler(html, ctx) {
        const hrefs = ctx.bundle
          ? Object.keys(ctx.bundle)
              .filter((fileName) => TARGET_FONT_PATTERNS.some((re) => re.test(fileName)))
              .sort()
              .map((fileName) => `${resolvedBase}${fileName}`)
          : DEV_FONT_PATHS;

        return html.replace("    <!-- FONT_PRELOAD_LINKS -->", renderLinks(hrefs));
      },
    },
  };
}

export default defineConfig(({ command, mode }) => {
  return {
    base: command === "build" ? "/portfolio/" : "/",
    plugins: [
      react(),
      tailwindcss(),
      preloadPrimaryFontsPlugin(),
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
