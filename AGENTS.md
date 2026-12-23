# ShoeStock

Shoe inventory and sales management UI. All content is in Spanish.

This repo has two versions of the same app:

- `vanilla-version/` — static HTML/CSS/JS, already functional
- `react-version/` — React rewrite in progress (learning project)

## Structure

### vanilla-version
- `html/` — 5 pages: `index.html` (dashboard), `ventas.html`, `inventario.html`, `historial.html`, `configuracion.html`
- `css/styles.css` — shared stylesheet, uses modern CSS nesting
- `js/` — vanilla JS logic per page
- `data/` — JSON files with sample data

### react-version
- Standard React app (Vite + React), uses **pnpm**

## Conventions

- Language: Spanish (`lang="es"`). All UI text, placeholders, and comments should stay in Spanish.
- Icons use inline Tabler SVGs.

## Development Approach

- User is learning React — explain changes in plain terms and follow the simplest path.
- Prefer simple, readable code over clever abstractions.

## Preview

### vanilla-version
Serve from the repo root (CSS uses absolute paths):

    npx serve .          # or
    python -m http.server 8080

### react-version

    cd react-version
    pnpm install
    pnpm dev
