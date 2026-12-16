# Quantum Gate

Bilingual (Arabic / English) website and client platform for **Quantum Gate**, a digital product studio founded by Hussian Ahmed.

**From Idea to Reality** · **من الفكرة إلى الواقع**

## Stack

- React 19 + Vite + TypeScript (strict)
- Tailwind CSS v4 with brand design tokens
- shadcn/ui-style components on Radix primitives
- Framer Motion, React Router, i18next
- React Hook Form + Zod
- Supabase (Auth, Postgres, Storage) with row-level security

## Getting started

```bash
npm install
cp .env.example .env   # add Supabase URL + anon key
npm run dev
```

```bash
npm run build   # type-check and production build
npm run lint
```

## Project structure

```
src/
  components/
    brand/     Logo
    home/      Home-only sections
    layout/    Header, footer, mobile nav, background
    sections/  Shared page sections
    ui/        Buttons, badges, toggles, motion primitives
  hooks/       Theme, language, document title
  lib/         i18n, navigation config, utilities
  locales/     en.json / ar.json (all UI copy)
  pages/       Route pages
```

## Conventions

- All copy lives in `src/locales/en.json` and `src/locales/ar.json`.
- Colors are Tailwind tokens defined in `src/index.css`; components never hardcode hex values.
- Layout uses logical properties (`ms-`, `me-`, `start-`, `end-`, `text-start`) so RTL works everywhere.
- Dark theme is the default; light theme is persisted in `localStorage`.
- Language and theme are applied before React mounts to avoid a flash.
- Motion respects `prefers-reduced-motion`.

## Phases

1. **Foundation & Home** — done: design tokens, bilingual shell, logo, theme, router, home page.
2. Public marketing pages — next.
3. Supabase schema, auth and client portal.
4. Admin dashboard.
5. Multi-step project request, price estimator and polish.

## Deployment

The app uses client-side routing. Configure the host to rewrite unknown paths to `index.html` (SPA fallback), and set `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` in the build environment. The anon key is public; never expose the service role key.

---

© Quantum Gate — Designed & Built by Hussian Ahmed
