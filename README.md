# Folio — 1-Page AI Resume Tailor

A zero-cost single-page web application deployed on **Cloudflare Workers** that tailors your stored base resume to any pasted job description while enforcing a strict **1-page Letter/A4 ATS-safe PDF** with a live, same-tab embedded preview and chat-based editing.

## Architecture

- **Frontend:** React + Vite + TypeScript + Tailwind CSS (Overleaf-style split-screen studio)
- **PDF Engine:** [`@react-pdf/renderer`](https://react-pdf.org/) generates real, ATS-selectable single-column PDFs client-side, rendered live in-tab with `pdfjs-dist` (high-DPI canvas + selectable text layer) and exported via one-click **Download PDF** as `[Name]_[Company]_[Role].pdf`
- **Auto-Fit 1-Page Engine:** Enforces strict prompt character budgets (`summary <= 220 chars`, `bullet <= 135 chars`) plus a deterministic browser layout loop that steps spacing/font size down to `9.2pt` minimum before flagging overflow with a one-click **Trim to 1 Page** action
- **Backend API Proxy:** Cloudflare Worker (`worker/index.ts`) forwarding `/api/parse`, `/api/tailor`, `/api/edit`, and `/api/trim` requests to the Gemini API while keeping `GEMINI_API_KEY` securely in Worker Secrets
- **Storage:** Browser `localStorage` for base resume JSON and saved tailored versions

## Local Development

```bash
npm install
cp .dev.vars.example .dev.vars
# Add your Gemini API key to .dev.vars
npm run dev
```

## Deploy to Cloudflare Workers

```bash
npm run build
npx wrangler deploy
npx wrangler secret put GEMINI_API_KEY
```
