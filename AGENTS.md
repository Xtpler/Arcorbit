# Project guidance

- Brand: Arcorbit (أركوربت), tagline “From idea to reality.” / “من الفكرة إلى الواقع”, canonical origin `https://arcorbit.dev`.
- Use the Arc + Orbit mark and keep brand names, metadata, generated artwork, seed content, and persisted browser keys consistent with Arcorbit.
- Keep all user-facing copy localized in `src/locales/ar.json` and `src/locales/en.json`; preserve RTL/LTR behavior and accessible labels.
- Keep the footer limited to its logo, one-line description, three link groups, and a copyright-only bottom bar. Do not add a founder-credit line.
- Public content queries must use `src/data/fallback/public-content.ts` when the service fails or returns no published rows, and log the original service error.
- `/start` is the project intake: keep it a six-step brief with a local draft, service/idea query prefill, and no fixed prices or package tiers. Its JSONB fields and validation must stay aligned across the client, request Edge Function, SQL, and admin leads.
- Use the shared four-step project timeline on the Services, About, and Process pages.
- Keep mobile navigation as a solid-void gate reveal with numbered routes, focus trapping, Escape/swipe close, visible language/theme controls, and reduced-motion support. The desktop Services menu must remain keyboard-operable and list all six services.
- Keep project-request security checks server-side and never expose the service-role key to browser code.
- Prefer the shared design tokens and components; keep keyboard focus visible, respect reduced motion, and validate both themes and languages.
- Use the shared display-heading scale, generated gate/orbit artwork, and layout-group transitions for portfolio navigation; keep decorative motion transform/opacity-only and disable or simplify it for reduced-motion preferences.
- Keep the home technology marquee localized, accessible to screen readers, and static when reduced motion is enabled; custom cursor behavior must remain desktop-only.
- Validate code changes with `npm run build` and `npm run lint`.
