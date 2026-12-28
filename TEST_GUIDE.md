# Testvejledning

## Kriterier
Al QA skal køre med isolerede, fiktive data. Produktionsdata må ikke kopieres ind i testmiljøet.

## Automatisk fuld QA

```bash
npm ci
npx playwright install --with-deps chromium webkit
AS_DATA_DIR=/tmp/swim-qa-data \
AS_BOOTSTRAP_TOKEN=fiktiv-qa-bootstrap-token \
npm run qa
```

Den samlede kommando kører Node.js-regressioner og Chromium/WebKit-browser-tests mod en midlertidig lokal server.

## Rapportering
- Rapporter beståede, fejlede og ikke gennemførte tests separat.
- Brug ikke grøn CI-status som erstatning for en faktisk funktionsgodkendelse.
- Dokumentér fysiske Safari-/Mac-/iPhone-tests særskilt.

## Manuel kontrol
1. Login og adgangskontrol.
2. Trænerens workflow og svømmervalg.
3. Upload og afspilning.
4. Stilbilleder, markeringer og kommentarer.
5. Hurtig og avanceret analyse.
6. Gem, luk og genåbn.
7. Sammenlign to analyser for samme svømmer.
8. Svømmerens personlige områder.
9. Afvis adgang til en anden svømmer.
10. Slet en fiktiv profil og kontroller tilknyttede filer.
11. Safari på Mac og iPhone, hvis betatestindholdet kræver det.
