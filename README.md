# EPUB Chapter Builder

A small Vite app for pasting chapter text, ordering chapters numerically, and exporting EPUB files in the browser.

## Features

- Add a chapter number and paste its content
- Edit or delete chapters individually
- Keep chapters sorted by chapter number
- Persist chapters in `localStorage` so refreshes do not lose data
- Export the full EPUB or an inclusive chapter range

## Run locally

```bash
npm install
npm run dev
```

## Build

```bash
npm run build
```

The EPUB files are generated client-side in the browser.
