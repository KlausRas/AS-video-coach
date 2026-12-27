# Lokal backend-prototype (ikke produktionsklar)

Denne Node.js-server bruger kun indbyggede moduler:
- Fælles profiloprettelse for svømmere og trænere med brugernavn og scrypt-hash.
- Login med brugernavn/adgangskode, HttpOnly-session-cookie og rate limiting.
- Godkendte trænere godkender svømmere og andre trænere; ingen bruger kan godkende sig selv.
- Privat lokal videolagring, serverautorisation, metadata og analyseskrivning.
- Migration med backup, stabile interne UUID'er og tilknytning af data.

## Start (kun på egen computer)

1. Installer Node.js 22+.
2. Sæt miljøvariablen `AS_CHIEF_PASSWORD` til en unik adgangskode på mindst 16 tegn.
3. Kør `node server/server.mjs` fra projektmappen.
4. API kører kun på `http://127.0.0.1:8787`.

API'en har **ikke** endnu en fuldt integreret login- og uploadskærm. `index.html` er stadig den lokale videoanalyseprototype. API'et er et separat udviklingsgrundlag, som skal forbindes med frontend i næste sprint.

## Eksempler på API-ruter

- `POST /api/register` med `{ "first":"Emma", "initial":"N", "username":"emma_test", "password":"mindst-12-tegn", "role":"swimmer", "team":"AS1" }`.
- `POST /api/login` med `{ "username":"emma_test", "password":"mindst-12-tegn" }`.
- `GET /api/pending`, `POST /api/approve/REF`, `GET /api/swimmers?team=AS1`.
- `POST /api/videos?swimmerRef=REF` med rå videobytes og `Content-Type: video/mp4`, `video/webm` eller `video/quicktime` (maks. 150 MB).
- `GET /api/videos`, `GET /api/videos/REF/file`.
- `POST /api/analyses`, `GET /api/analyses`.
- `DELETE /api/swimmers/REF` for den tilhørende svømmer.

## Før rigtig brug: Vigtige mangler

**Må ikke deployeres som produktionssystem eller eksponeres på internettet.** Der mangler bl.a.:
- Rigtig database med transaktioner og sikker migrations-/backupstrategi. JSON-filen er kun til udvikling.
- HTTPS via korrekt konfigureret reverse proxy, CSRF-beskyttelse, stærkere sessionhåndtering og MFA for trænere.
- Revisionsspor, rate limiting på tværs af instanser og sikker recovery af adgangskoder.
- Videovalidering på filindhold, streaming-upload og antivirus-/malwarekontrol. `Content-Type` alene er utilstrækkeligt.
- Børne-/forældreadgang, dokumentation af klubbens samtykkeproces og databehandleraftaler.
- Reelt fuld sletning på tværs af backup, cache, afledte filer og logs.
- End-to-end sikkerhedstest og penetrationstest før pilot.

**Data opbevares i `server/private-data/` og må aldrig committes til GitHub.**

## Lokal testside
Åbn `http://127.0.0.1:8787/portal` efter opstart. Siden demonstrerer fælles profiloprettelse, login, godkendelser, upload og afspilning med **fiktive data**. Trænergodkendelser kræver enten en godkendt træner eller den særskilte første-træner-bootstrap. Del aldrig lokale databaser eller adgangskoder.

### Integreret videoanalyse (v0.9)
Efter lokal opstart: log ind via `/portal`, og åbn `/app` for den integrerede videoanalyse. Den offentlige GitHub Pages-side kan ikke køre backend. Brug kun testdata. `server/private-data/` må ikke committes.

## Migration og første træner

Ved første læsning af en eksisterende `db.json` oprettes automatisk en tidsstemplet `db.json.backup-...json`-backup, hvis databasen allerede findes. Eksisterende bruger-ID'er, video-ID'er, svømmertilknytninger og analyser bevares. Konti uden brugernavn kan claim'e ét brugernavn via `POST /api/migrate/claim-username` med det eksisterende hemmelige login og en ny adgangskode på mindst 12 tegn. CLI-migrationen kører med miljøvariablerne `AS_MIGRATION_LEGACY_ID`, `AS_MIGRATION_LEGACY_SECRET`, `AS_MIGRATION_USERNAME` og `AS_MIGRATION_PASSWORD`; den kræver `AS_DATA_DIR` kun ved ikke-standard lager.

Den første godkendte træner godkendes via `POST /api/bootstrap/approve-first-trainer/REF` med `x-bootstrap-token`. Token skal være sat som `AS_BOOTSTRAP_TOKEN`, og bootstrapdeaktiveres automatisk, når én træner allerede er godkendt. Nøglen må aldrig lægges i GitHub eller UI.
