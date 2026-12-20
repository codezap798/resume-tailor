import type { CloudflareConfig } from "cf/config";

export default {
  worker: {
    name: "resume-tailor",
    entrypoint: "./worker/index.ts",
    compatibilityDate: "2026-12-20",
    compatibilityFlags: ["nodejs_compat"],
    observability: {
      enabled: true,
      logs: {
        enabled: true,
        headSamplingRate: 1,
      },
      traces: {
        enabled: true,
        headSamplingRate: 0.1,
      },
    },
    assets: {
      notFoundHandling: "single-page-application",
      runWorkerFirst: ["/api/*"],
    },
    env: {
      GEMINI_MODEL: { type: "text", value: "gemini-4-hydrogen" },
      GEMINI_API_KEY: { type: "secret" },
    },
  },
} satisfies CloudflareConfig;
