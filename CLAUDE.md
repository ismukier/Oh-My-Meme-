# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm install          # Install dependencies
npm run dev          # Start dev server at http://localhost:3000
npm run build        # Production build to dist/
npm run lint         # Type-check with tsc --noEmit (no test suite exists)
npm run preview      # Serve the production build locally
```

There is no test suite. `npm run lint` runs TypeScript type checking only.

## Environment

Copy `.env.example` to `.env.local` and set `GEMINI_API_KEY` to a valid Google Gemini API key. The app calls Gemini directly from the browser — the key is injected at build time via Vite's `define` config and becomes a plain string in the bundle.

In Google AI Studio environments, `GEMINI_API_KEY` and `APP_URL` are injected automatically at runtime. HMR is disabled when `DISABLE_HMR=true` is set (used by AI Studio to prevent flickering during agent edits).

## Architecture

The entire application is a **single React component** (`src/App.tsx`, ~1300 lines). There are no sub-components, no routing, no server-side code, and no state management library. The stack is:

- **React 19** with all state in `useState` hooks inside `App`
- **Vite 6** + **TailwindCSS v4** (via `@tailwindcss/vite` plugin — no `tailwind.config.js` needed; theme tokens defined in `src/index.css` with `@theme {}`)
- **`@google/genai`** SDK called directly from the browser via `ai.models.generateContent`. The `GoogleGenAI` client is instantiated inline in the component body (not memoized), so it is recreated on every render — harmless here since the constructor is cheap, but don't assume it's a stable reference
- **`motion/react`** (Framer Motion v12) for animations
- **HTML5 Canvas** for all meme rendering — text, filters, stickers, and watermark are drawn onto `<canvas>` in a single `useEffect` that re-runs on every relevant state change

### Canvas rendering pipeline

The `useEffect` at ~line 536 is the core rendering loop. Every state change redraws the full canvas:

1. Load image into `HTMLImageElement`, scale to max 800px wide
2. Apply CSS `filter` string (grayscale, sepia, invert, etc.) before `drawImage`
3. Reset filter, then draw text with `ctx.strokeText` + `ctx.fillText` for the outline effect
4. Draw emoji stickers with rotation via `ctx.save/translate/rotate/restore`
5. Optionally draw the "Oh My Meme!" watermark
6. `isComparing` state bypasses all of the above to show the raw image for before/after comparison

Sticker coordinates are stored as **percentages** (0–100) of canvas dimensions, not pixels. Mouse/touch hit-testing and drag math all work in percentage space and convert only at draw time.

### Undo/Redo

`MemeState` (interface ~line 91) snapshots all editable state. History is a plain array capped at 50 entries. Text/slider changes are debounced 500ms before pushing; `isInternalStateUpdate` ref guards against the history `useEffect` firing when `applyState` is called during undo/redo.

### AI caption generation

`generateMagicCaptions` sends the original `image` state (the raw upload or template, base64-encoded) as an inline data part to `gemini-3-flash-preview` with a structured JSON response schema requesting an array of 5 strings — it reads `image` directly, not `canvasRef`, so applied filters, text, stickers, and the watermark are never visible to Gemini. The result populates the suggestions list below the controls panel.

### Fonts

Google Fonts are loaded in `src/index.css` (Inter, Oswald, Bangers, Permanent Marker, Special Elite). Cormorant Garamond is referenced in CSS for the watermark but not in the `@import` — it falls back to `serif`. The meme font options in `FONT_FAMILIES` map display names to CSS `font-family` stacks used in canvas `ctx.font`.

## Key conventions

- **No component splitting**: keep logic in `App.tsx` unless there is a compelling reason to extract
- **Tailwind v4 syntax**: use `@layer`, `@theme`, and utility classes directly — no separate config file
- **Canvas is the source of truth for the meme**: the visible `<canvas>` element is what gets downloaded; the React state drives the canvas, not a separate preview
- **Path alias `@/`** resolves to the repo root (set in both `vite.config.ts` and `tsconfig.json`)
- **`express`/`dotenv` in `package.json` are unused**: no server file exists in the repo (likely leftover from the project template) — don't assume there's a backend to wire into
