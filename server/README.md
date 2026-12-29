# Backend-prototype (ikke produktionsklar)

Denne backend er til SWIM ANALYTICS v1.0.0-beta.1 og må kun bruges med fiktive data. GitHub Pages kan ikke starte eller hoste denne Node.js-server.

Denne Node.js-server bruger kun indbyggede moduler:
- Fælles profiloprettelse for svømmere og trænere med brugernavn og scrypt-hash.
- Login med brugernavn/adgangskode, HttpOnly-session-cookie og rate limiting.
- Godkendte trænere godkender svømmere og andre trænere; ingen bruger kan godkende sig selv.
- Privat lokal videolagring, serverautorisation, metadata og analyseskrivning.
- Migration med backup, stabile interne UUID'er og tilknytning af data.

## Lokal start

1. Installer Node.js 22+.
2. Sæt miljøvariablen `AS_CHIEF_PASSWORD` til en unik adgangskode på mindst 16 tegn.
3. Kør `node server/server.mjs` fra projektmappen.
4. Uden `PORT` lytter API'et lokalt på `http://127.0.0.1:8787`.

## Render Free (kun fiktive testdata)

Render angiver `PORT` ved deployment; serveren bruger den port og lytter på `0.0.0.0`. Sæt `AS_SECURE_COOKIE=1`, så sessions- og CSRF-cookies får `Secure`-flaget via Render HTTPS. Uden denne værdi bevares lokal udvikling uden `Secure`-cookies.

Konfigurer `AS_BOOTSTRAP_TOKEN` som en hemmelig miljøvariabel i Render-dashboardet. Generér en unik, tilfældig værdi lokalt (for eksempel `openssl rand -hex 32`), og indsæt den direkte i dashboardets secret-felt. Læg aldrig tokenet i repositoryet, kildekode, URL'er eller logs. Fjern miljøvariablen, når den første træner er godkendt.

Render Free har ikke permanent lokal fillagring; databasen og uploadede filer kan forsvinde ved genstart eller redeploy. Brug kun fiktive testprofiler og syntetiske eller frie testvideoer. **Ingen rigtige svømmere eller private videoer må bruges i dette miljø.** Render Free-deployment er ikke produktionshosting.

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

**Må ikke bruges som produktionssystem.** Et Render Free-deployment er offentligt tilgængeligt og må kun bruges med fiktive testdata. Der mangler bl.a.:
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

Serverstart opretter ikke længere automatiske backups. Eksisterende data normaliseres uden slettelse: interne bruger-, video- og analyse-ID'er bevares, og manglende offentlige `ref`-værdier tilføjes.

API-migration opretter en verificerbar `db.json.backup-<tid>.json`-kopi før én konto får brugernavn og adgangskode. Almindelige brugere sender ikke et internt bruger-ID; de sender `legacySecret`, `username` og den nye adgangskode til `POST /api/migrate/claim-username`. Migration afvises medmindre hemmeligheden entydigt identificerer én konto og brugernavnet er ledigt.

Den administrative CLI-migration kræver stadig det valgte interne `AS_MIGRATION_LEGACY_ID` sammen med `AS_MIGRATION_LEGACY_SECRET`, `AS_MIGRATION_USERNAME` og `AS_MIGRATION_PASSWORD`. Sæt `AS_DATA_DIR` ved ikke-standard lager. CLI'en verificerer backupstien og filrettighederne før overskrivning.

For at gendanne, stop serveren og kopier den valgte backupfil over `db.json` i datamappen. Kontroller derefter, at mappen og filen kun er læsbare af ejeren (`chmod 700` på datamappen og `chmod 600` på backup/`db.json`) før genstart.

Den første godkendte træner godkendes via `POST /api/bootstrap/approve-first-trainer/REF` med `x-bootstrap-token`. Token skal være sat som `AS_BOOTSTRAP_TOKEN`, og bootstrapdeaktiveres automatisk, når én træner allerede er godkendt. Nøglen må aldrig lægges i GitHub eller UI.
