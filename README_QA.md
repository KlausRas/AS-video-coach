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

## Automatisk Pull Request-QA

Pull Requests mod `develop-v0.9.13` starter den samlede `npm run qa`-pakke ved oprettelse, nye commits, genåbning og klar til review. Pakken kører Node.js-, API-, sikkerheds- og regressionstests samt Playwright Chromium og WebKit. Workflowet tester og rapporterer PR'ens aktuelle head-commit. Resultatet vises i en opdateret PR-kommentar og workflowets joboversigt; rapport, logs, screenshots og traces uploades som artifact. Fejlede eller ikke-gennemførte tests giver en fejlet kontrol.

Workflowet vedligeholdes på `develop-v0.9.13`. Standardgrenen `main` beholder workflowet **SWIM QA – Manuel test**, som fortsat kan startes fra GitHub Actions. Der kræves ingen ændring af standardgrenen for at aktivere PR-triggeren.

For at kræve QA før merge skal en repository-administrator konfigurere branch protection eller et ruleset for `develop-v0.9.13` med statuskontrollen **Automated QA and regression suite** fra workflowet **SWIM QA** som required check. Vælg kontrollen fra en vellykket kørsel af dette workflow, så en forældet check med et forkert navn ikke blokerer merges.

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
