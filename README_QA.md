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

Pull Requests mod `develop-v0.9.13` eller `main` starter den samlede `npm run qa`-pakke ved oprettelse, nye commits, genåbning og klar til review. Pakken kører Node.js-, API-, sikkerheds- og regressionstests samt Playwright Chromium og WebKit. Workflowet checker PR'ens aktuelle head-commit ud og tester dermed PR-koden, ikke blot målgrenen. Resultatet vises i en opdateret PR-kommentar og workflowets joboversigt; rapport, logs, screenshots og traces uploades som artifact. Fejlede eller ikke-gennemførte tests giver en fejlet kontrol.

Workflowet **SWIM QA – Manuel test** er fortsat tilgængeligt fra GitHub Actions og kan startes manuelt med en valgt testgren.

### Kør QA på den allerede åbne release-PR #25

Når ændringen af workflowet er landet på `main`, udløses QA for PR #25 ved en ny commit på PR'ens head-gren `develop-v0.9.13`. Hvis der ikke er andre ændringer, kan du fra en checkout af den gren lave og pushe en tom commit:

```bash
git switch develop-v0.9.13
git pull
git commit --allow-empty -m "Trigger SWIM QA for PR #25"
git push
```

Pushen udløser PR'ens `synchronize`-event. Workflowet tester den nye head-commit på PR #25, opdaterer QA-kommentaren og uploader de sædvanlige artifacts. Alternativt kan **SWIM QA – Manuel test** startes med `develop-v0.9.13`, men PR-triggeren rapporterer resultatet direkte på PR'en.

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
