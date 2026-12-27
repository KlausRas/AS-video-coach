# AS SWIM ANALYTICS v0.8

Lokal, mobilvenlig prototype til Aalborg Svømmeklub.

## Start
Åbn `index.html` i en moderne browser. På GitHub Pages skal `index.html` og `aalborg-svoemmeklub-logo.jpg` ligge i roden af repositoriet.

## Nyt i v0.8
- Video starter uden lyd, med tydelig knap til at slå lyd til/fra.
- Manuelle rotationsknapper i trin af 90 grader, som kan bruges under afspilning.
- Stilbilleder tages med den aktuelt valgte rotation, mens originalvideoen forbliver uændret.
- Ved skiftende orientering i samme optagelse skal træneren justere rotationen undervejs. Browseren kan ikke altid udlede korrekt retning automatisk fra videofilen.

## Funktioner
- Lokal videoupload, slowmotion, omtrentlig frame-navigation, stilbilleder
- Streger, pile, cirkler, vinkelmåling, farve, zoom og kommentarer
- Hurtig/avanceret analysetilstand
- Registrér, ret og slet tag-tidsstempler; gennemsnitsfrekvens og graf over frekvens pr. cyklus
- Start, breakout, vending og målgang med foreløbige længdetider
- Taglængde og hastighed, når distance kendes over samme tidsinterval
- Midlertidig analysehistorik, side-om-side og før/efter-skyder
- Indbygget hjælp og guidet introduktion

## Sikkerhed
Ingen reel autentifikation, adgangsstyring, serverlagring eller profilsletning. Kun testmateriale uden personoplysninger. Analyser forsvinder ved genindlæsning. GitHub Pages er offentligt, men videoer uploades ikke til GitHub i denne demo.

## Begrænsninger
- Frame-navigation via `currentTime` er ikke garanteret frame-præcis.
- Tagregistrering er manuel; registrér samme punkt i hver komplette cyklus.
- Længdetider er kun retvisende, når start/vending/målgang markeres korrekt, og distance svarer til svømmet længde.
- Undervandsdistance måles ikke automatisk.
- Vinkelmåling er todimensionel og påvirkes af kameravinklen.

Se `BRUGERMANUAL.md` og `ROADMAP.md`.

## Lokal backend under udvikling
Der er nu et særskilt `server/`-projekt med API og lokal testside til svømmeroprettelse, træneransøgning, godkendelse og privat filopbevaring. **Det er endnu ikke forbundet med analysevisningen i `index.html` og må ikke bruges med rigtige svømmerdata.** Se `server/README.md` for test og væsentlige sikkerhedsmangler.

## v0.9: Lokal integration af analyse og backend

Ved lokal drift på Node.js-serveren åbnes `/portal` til login og `/app` til analyse. En godkendt træner kan vælge svømmer, uploade eller åbne privat video og gemme stilbillede, kommentar, målinger og rotationsintervaller til serveren. Backend gemmer analysebilleder separat og kontrollerer adgang. GitHub Pages er fortsat kun en lokal browserdemo uden denne integration.

**Kun testdata:** Backend er en udviklingsprototype, ikke godkendt til rigtige svømmerdata. Mangler bl.a. produktionshosting, HTTPS, sessionsikkerhed, CSRF-beskyttelse, sikker backup og driftstest. Upload aldrig `server/private-data` eller adgangskoder til GitHub.

## v0.9.1
- Gemte analyser vises pr. svømmer med kommentarer og annoterede stilbilleder på den lokale `/app`-side.
- Åbn tilknyttet video og genindlæs rotationsintervaller fra en gemt analyse. Gemte tegninger vises som billede, ikke som redigerbare vektorer.
- Videoer starter uden lyd. Rotation ændrer visningen og ikke originalfilen; videoer med orienteringsskift skal kontrolleres manuelt.
- Backendens adgangskontrol er testet via API; Safari/iPhone-test er endnu ikke udført.

## v0.9.2: Navigation og mobilbetjening
- Tidsbaseret navigation har nu direkte indtastning af sekunder og bekræfter positionen efter browserens `seeked`-hændelse.
- Pointertegning ignorerer ekstra samtidige berøringer og afslutter den aktive berøring sikkert.
- Hjælpetekst forklarer rotation ved skiftende kameraorientering; gemte rotationsregler genindlæses efter videoindlæsning.
- Vigtigt: Frame-eksakt navigation er fortsat ikke garanteret. Safari på Mac/iPhone kræver praktisk afprøvning.
