import { defineConfig } from 'cf/config'

// Nur statische Auslieferung des Frontends, kein Worker-Code (tech-stack.md, Abschnitt 3).
const gemeinsam = {
  // Darf nicht neuer sein als die workerd-Version von @cloudflare/vite-plugin.
  compatibilityDate: '2026-10-12',
  assets: { notFoundHandling: 'single-page-application' as const },
}

export default defineConfig(({ mode }) => {
  // Produktiv gegen Supabase PROD auf https://vereins-os-leipzig.de. Nur über den Workflow „Produktiv ausrollen“
  // (.github/workflows/produktiv-ausrollen.yml); gebaut mit `npm run build -- --mode produktiv`.
  if (mode === 'produktiv') {
    return {
      worker: {
        ...gemeinsam,
        name: 'vereins-os-produktiv',
        workersDev: false,
        previewUrls: false,
        domains: ['vereins-os-leipzig.de'],
      },
    }
  }
  // Testsystem gegen Supabase TEST (https://vereins-os.sektion-leipzig.workers.dev), ausgerollt von Workers Builds bei
  // Merge auf `main` mit `npx cf deploy --prebuilt`; Vorschau je Branch mit `npx cf previews deploy`.
  return { worker: { ...gemeinsam, name: 'vereins-os' } }
})
