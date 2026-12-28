# SWIM ANALYTICS v1.0.0-beta.1

## Formål
Kontrolleret lokal beta til stabilisering, regressionstest og pilotforberedelse med udelukkende fiktive data. Denne udgave introducerer ikke nye produktfunktioner.

## Funktioner
- Trænerlogin og godkendelse.
- Trinvis trænerworkflow.
- Svømmervalg og privat videoarkiv.
- Videooptagelse eller upload.
- Afspilning, rotation og stilbilleder.
- Hurtig og avanceret analyse.
- Individuelle billedkommentarer og samlet trænerkommentar.
- Strukturere feedback og analysehistorik.
- Sammenligning af analyser og udvikling over tid.
- Svømmerens uploader, analyser, videoer, udvikling og profil.
- Permanent lokal lagring og serverkontrolleret adgang.

## QA
- Automatisk QA: 77 bestået, 0 fejlet, 0 ikke gennemført.
- Testgren: `develop-v0.9.13`.
- Commit: `31d5152`.
- Testdata: isoleret midlertidig mappe og fiktivt bootstrap-token.

## Sikkerhedsstatus
Den serverbaserede adgangskontrol og rolle-/datagrænser er gennemgået af den automatiserede API-QA. Forskellig roller og svømmer-ejerskab afvises i testene.

Denne udgivelse er **ikke godkendt til rigtige svømmerdata**. Se `KNOWN_LIMITATIONS.md`. Kritiske releaseblokeringer omfatter produktionshosting/HTTPS, backup/restore, uploadmalwarekontrol, MFA/revisionskontrol, persondatapolitik og fysisk Safari/iOS-test.

## Begrænsninger
- GitHub Pages kan ikke køre Node.js-backend eller permanent lagring.
- Frame-navigation er ikke garanteret frame-præcis.
- Kameraorientering kan kræve manuel rotation.
- Gemte tegninger genåbnes som PNG.
- Fysisk Safari på Mac og iPhone er ikke gennemført i denne QA-kørsel.

## Betatestplan
1. Start kun den lokale Node.js-server på betatestmaskinen.
2. Opret separate fiktive trænere og svømmere.
3. Brug syntetiske eller frie testvideoer.
4. Gennemfør den dokumenterede rolle-, upload-, analyse-, sammenlignings- og genåbningskontrol.
5. Gem QA-resultater og kendte begrænsninger.
6. Lad ingen rigtige svømmere eller private videofiler deltage, før alle sikkerhedsblokeringer er løst.

## Installation
Se `MAC_SETUP.md` og `TEST_GUIDE.md`.
