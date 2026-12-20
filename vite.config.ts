import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { cloudflare } from "@cloudflare/vite-plugin";

const CDN_EXTERNALS = [
  "react",
  "react/jsx-runtime",
  "react-dom",
  "react-dom/client",
  "lucide-react",
  "@react-pdf/renderer",
  "pdfjs-dist",
];

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    cloudflare({ viteEnvironment: { name: "worker" } }),
  ],
  environments: {
    client: {
      build: {
        rolldownOptions: {
          external: CDN_EXTERNALS,
        },
      },
    },
    worker: {
      build: {
        sourcemap: true,
      },
    },
  },
});
