# Lokal backend-prototype (ikke produktionsklar)

Denne Node.js-server bruger kun indbyggede moduler og demonstrerer:
- Svømmerprofil med fornavn, efternavnsinitial, hold og 12-tegns tilfældig kode.
- Træneransøgning, cheftrænergodkendelse og holdtrænergodkendelse af svømmere.
- Login med scrypt-hashede hemmeligheder, HttpOnly-session-cookie og simpel rate limiting.
- Privat lokal videolagring, adgangskontrol på API-ruter, metadata og analyseskrivning.
- Sletning af profil og tilknyttede filer og analyser fra aktivt lager.

## Start (kun på egen computer)

1. Installer Node.js 22+.
2. Sæt miljøvariablen `AS_CHIEF_PASSWORD` til en unik adgangskode på mindst 16 tegn.
3. Kør `node server/server.mjs` fra projektmappen.
4. API kører kun på `http://127.0.0.1:8787`.

API'en har **ikke** endnu en fuldt integreret login- og uploadskærm. `index.html` er stadig den lokale videoanalyseprototype. API'et er et separat udviklingsgrundlag, som skal forbindes med frontend i næste sprint.

## Eksempler på API-ruter

- `POST /api/register/swimmer` med JSON `{ "first":"Emma", "initial":"N", "team":"AS1" }`. Svaret indeholder en engangsvist 12-tegns kode og et profil-ID.
- `POST /api/register/trainer` med `{ "name":"Trænernavn", "team":"AS1", "password":"en-lang-unik-adgangskode" }`.
- `POST /api/login` med `{ "identifier":"profil-ID", "secret":"kode-eller-adgangskode" }`.
- `GET /api/pending`, `POST /api/approve/ID`, `GET /api/swimmers?team=AS1`.
- `POST /api/videos?swimmerId=ID` med rå videobytes og `Content-Type: video/mp4`, `video/webm` eller `video/quicktime` (maks. 150 MB).
- `GET /api/videos`, `GET /api/videos/ID/file`.
- `POST /api/analyses`, `GET /api/analyses`.
- `DELETE /api/swimmers/ID` for svømmeren selv eller cheftræner.

## Før rigtig brug: Vigtige mangler

**Må ikke deployeres som produktionssystem eller eksponeres på internettet.** Der mangler bl.a.:
- Rigtig database med transaktioner og sikker migrations-/backupstrategi. JSON-filen er kun til udvikling.
- HTTPS via korrekt konfigureret reverse proxy, CSRF-beskyttelse, stærkere sessionhåndtering og MFA for trænere.
- Dokumenteret autorisation for klubbens cheftræner, revisionsspor, rate limiting på tværs af instanser, sikker recovery af svømmerkoder.
- Videovalidering på filindhold, streaming-upload og antivirus-/malwarekontrol. `Content-Type` alene er utilstrækkeligt.
- Børne-/forældreadgang, dokumentation af klubbens samtykkeproces og databehandleraftaler.
- Reelt fuld sletning på tværs af backup, cache, afledte filer og logs.
- End-to-end sikkerhedstest og penetrationstest før pilot.

**Data opbevares i `server/private-data/` og må aldrig committes til GitHub.**

## Lokal testside
Åbn `http://127.0.0.1:8787/portal` efter opstart. Siden demonstrerer profiloprettelse, træneransøgning, login, godkendelser, upload, afspilning og sletning med **fiktive data**. Cheftrænerens profil-ID kan findes i den lokale `server/private-data/db.json` efter første opstart. Del aldrig denne fil eller adgangskoder. Dette er endnu ikke koblet til analysefunktionerne i `index.html`.

### Integreret videoanalyse (v0.9)
Efter lokal opstart: log ind via `/portal`, og åbn `/app` for den integrerede videoanalyse. Den offentlige GitHub Pages-side kan ikke køre backend. Brug kun testdata. `server/private-data/` må ikke committes.
