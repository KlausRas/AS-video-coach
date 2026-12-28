# SWIM ANALYTICS v1.0.0-beta.1

**Lokal Node.js-beta til kontrolleret test med fiktive data.**

SWIM ANALYTICS er en rollebaseret svømmeanalyseapplikation til godkendte trænere og svømmere. Den integrerer login, videoarkiv, videoanalyse, permanent lagring og udvikling over tid.

## Hurtig start på Mac

Se [MAC_SETUP.md](MAC_SETUP.md). Kort fortalt:

1. Installer Node.js 22+.
2. Kør `AS_CHIEF_PASSWORD="<unik adgangskode på mindst 16 tegn>" node server/server.mjs`.
3. Åbn `http://127.0.0.1:8787/portal`.
4. Brug kun fiktive profiler og syntetiske eller frie testvideoer.

## Kørselstyper

| Miljø | Backend | Backend-data | Egnet til |
|---|---|---|---|
| Lokal Node.js-testserver | Ja | Lokal `AS_DATA_DIR` | Kontrolleret beta-test |
| GitHub Pages | Nej | Ingen | Kun statisk demovisning uden login/lagring |
| Render Free | Ja | Flygtig lokal fillagring | Kun fiktive testdata; aldrig rigtige svømmere eller private videoer |

**GitHub Pages kan ikke køre den eksisterende Node.js-backend.** En Pages-side kan derfor ikke levere login, adgangskontrol, video-upload eller permanent lagring.

## Funktioner

### Træner
- Login, godkendelse og rollebaseret adgang.
- Trinvis trænerworkflow.
- Svømmervalg og videoarkiv.
- Optagelse eller upload af video.
- Videoafspilning og rotation.
- Hurtig og avanceret analyse.
- Flere stilbilleder i én analyse.
- Individuelle billedkommentarer.
- Sammenligning og før/efter-visning.
- Samlet trænerkommentar og struktureret feedback.
- Serverlagring, genåbning og historik.
- Udviklingsgrafer og sammenligning over tid.

### Svømmer
- Upload af egen video.
- Mine analyser.
- Mine videoer.
- Min udvikling.
- Min profil.

Se [TRÆNER_GUIDE.md](TRÆNER_GUIDE.md), [SVØMMER_GUIDE.md](SVØMMER_GUIDE.md) og den eksisterende [BRUGERMANUAL.md](BRUGERMANUAL.md).

## Sikkerhed og datastatus

Denne udgave må kun bruges til fiktive testdata. Lokalt lager gemmes i `server/private-data/` eller den mappe, der angives via `AS_DATA_DIR`.

Kritiske begrænsninger:
- Ingen produktionsgodkendt hosting eller datalagring. Render Free kan bruges til teknisk afprøvning, men den lokale fillagring er ikke permanent, og data kan gå tabt ved genstart eller redeploy.
- Render Free-miljøet må kun indeholde fiktive testprofiler og syntetiske eller frie testvideoer. Brug aldrig rigtige svømmere eller private videoer.
- Ingen sikker backup-/gendannelsesdrift.
- Ingen antivirus-/malwareanalyse af uploads.
- Ingen revisionslog eller MFA.
- Uploadindholdet valideres kun delvist; `Content-Type` er ikke filindholdsgodkendelse.
- Browser-/iOS-/Safari-fysisk test er ikke tilstrækkeligt dokumenteret.

Se [KNOWN_LIMITATIONS.md](KNOWN_LIMITATIONS.md) og `server/README.md`.

## QA

Kør den fuldt isolerede testpakke:

```bash
AS_DATA_DIR=/tmp/swim-qa-data \
AS_BOOTSTRAP_TOKEN=fiktiv-qa-bootstrap-token \
npm run qa
```

Seneste registrerede udviklingsgrenskørsel: **77 bestået, 0 fejlet, 0 ikke gennemført** på commit `31d5152`. Se [TEST_GUIDE.md](TEST_GUIDE.md) og [TESTRAPPORT.md](TESTRAPPORT.md).
