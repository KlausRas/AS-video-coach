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

Pull Requests mod `main` eller `develop-v0.9.13` starter den samlede `npm run qa`-pakke ved oprettelse, nye commits, genåbning og klar til review. Pakken kører Node.js-, API-, sikkerheds- og regressionstests samt Playwright Chromium og WebKit. Workflowet tester og rapporterer PR'ens aktuelle head-commit. Resultatet vises i en opdateret PR-kommentar og workflowets joboversigt; rapport, logs, screenshots og traces uploades som artifact. Fejlede eller ikke-gennemførte tests giver en fejlet kontrol. En ny kørsel for samme PR erstatter en igangværende forældet kørsel.

Workflowet **SWIM QA** kan også startes manuelt fra GitHub Actions på den valgte gren. Standardgrenens separate workflow **SWIM QA – Manuel test** ændres ikke.

Den separate manuelle workflow **SWIM AI Beta Review** genbruger QA-suiten og genererer en evidensbaseret samlet rapport samt ti simulerede perspektivrapporter som artifact. Testdata og server bindes isoleret i runnerens midlertidige mappe; se [`docs/AI-BETA-REVIEW.md`](docs/AI-BETA-REVIEW.md) for dækningsgrænser og fortolkning.

CI bruger den officielle Playwright-container `v1.66.1-noble`, der indeholder Chromium, WebKit og deres systemafhængigheder. Browserforberedelsen kontrollerer, at den installerede `@playwright/test`-version svarer til containeren, og starter begge browsere; opdater containerens tag og `PLAYWRIGHT_IMAGE_VERSION` sammen med den låste Playwright-version. Browserforberedelsen har højst 5 minutter, hele jobbet 12 minutter, Node-tests 60 sekunder pr. test og Playwright-tests 45 sekunder pr. test. QA-trinnet har 7 minutter, så rapportering normalt kan gennemføres før jobbets tidsgrænse.

Fejler browserforberedelsen, rapporteres en miljøfejl og ikke-gennemførte tests, workflowet fejler, og tilgængelige installations- og browserlogs uploades. Hvis selve containeren ikke kan startes, vises fejlen i Actions' joblog; rapport- og uploadtrin kan da ikke køre.

For at kræve QA før merge skal en repository-administrator konfigurere branch protection eller et ruleset for målgrenen med statuskontrollen **Automated QA and regression suite** fra workflowet **SWIM QA** som required check. Vælg kontrollen fra en vellykket kørsel af dette workflow, så en forældet check med et forkert navn ikke blokerer merges.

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
