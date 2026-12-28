# SWIM QA AGENT

## Manuel start

1. Installer Node.js 22+ og afhængigheder:

   ```bash
   npm install
   npx playwright install chromium webkit
   ```

2. Start den samlede QA-kørsel:

   ```bash
   npm run qa
   ```

Alle testprocesser bruger en ny midlertidig mappe via `AS_DATA_DIR`. `server/private-data/` og `beta-test-data` bruges ikke.

## Individuelle checks

```bash
npm run test:node
npm run test:browser:chromium
npm run test:browser:webkit
```

## Rapport

Efter kørsel findes:

- `qa-results/SWIM_ANALYTICS_QA_REPORT.md`
- `qa-results/summary.json`
- `qa-results/node-tests.json`
- `qa-results/playwright.json`
- screenshots og traces i `qa-results/test-results/`
- server- og browserlogs i `qa-results/`

### Kritik

Workflowet fejler ved kritiske eller andre registrerede testfejl. Manglende browser-/codec-support rapporteres som ikke gennemført og bliver ikke talt som bestået.

## Manuel Safari/iPhone-verifikation

Kør `npx playwright test --project=webkit` på en macOS-maskine, hvis projektet skal afprøves i Safari-lignende mode, og åbne derefter applikationen på en fysisk iPhone via en lokal HTTPS-/tunnelløsning godkendt af teamet. Kontroller videoformat, touch, billedefrem/tilbage, rotation og filupload. Denne manuel kørsel kan ikke erstattes af WebKit i CI.
