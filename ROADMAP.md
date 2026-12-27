# Udviklingsplan efter v0.8

## Implementeret som lokal demo
- Lyd fra som standard og manuel rotation af video og stilbilleder samt rotationsintervaller
- Mobiltilpasset trænerskærm og hurtig/avanceret tilstand
- Graf over tagfrekvens pr. cyklus
- Manuelle start-, breakout-, vending- og målgangsmarkeringer
- Videoanalyse, stills, markeringer, kommentarer og sammenligning

## Kritisk før pilot med mindreårige svømmere
1. Sikker backend og privat videoopbevaring, serverbaseret adgangskontrol og kryptering.
2. Svømmerprofiler med fornavn, efternavnsinitial, hold og 12-tegns kode, beskyttet mod brute force.
3. Cheftræner godkender trænere, holdtrænere godkender svømmere; AS1-AS4 og mulighed for flere hold.
4. Dokumenteret fuld sletning af profiler, videoer, stilbilleder og analyser inklusive backup-livscyklus.
5. Aalborg Svømmeklub håndterer samtykke/behandlingsgrundlag, og ansvar, opbevaring og databehandleraftaler afklares.

## Næste tekniske forbedringer
- Browser- og iPhone-test med testvideoer på 30, 60 og 120 fps.
- Mere præcis billednavigation og eventmarkering, samt særskilt manuel måling af undervandsdistance.
- Bedre touch-gestik og justering af før/efter-billeder.
- Sikker lagring af analyser og historik, når backend er klar.
- Senere: klubbens eget teknikøvelsesbibliotek og kontrolleret AI-assistance.

Inspireret af GoSwims funktionelle idéer om hurtig tagregistrering, data og trænerfeedback, uden at kopiere kode eller materiale.

## v0.9 lokal integration
- [x] Loginportal koblet til analysesiden på lokal Node-server.
- [x] Privat videoarkiv og upload fra analysesiden.
- [x] Gem annoteret PNG, kommentarer, målinger og rotationsregler på serveren.
- [ ] Ende-til-ende-test i Safari og på iPhone.
- [ ] Produktionssikker hosting, autentifikation, CSRF-beskyttelse, backup/sletning og databeskyttelsesvurdering.

## v0.9.1
- [x] Liste over gemte analyser pr. svømmer.
- [x] Genåbn tilhørende video og rotationsintervaller.
- [x] Bevar lyd fra som standard og rotationsfunktioner fra v0.9.
- [ ] Browserbaseret ende-til-ende-test i Safari/iPhone, inkl. blandet portræt/landskab.
- [ ] Hærdning af sikkerhed og reel produktionsdrift.

## v0.9.2
- [x] Søg til videoposition i sekunder med seek-bekræftelse.
- [x] Enkelt-touch pointerstyring og forbedret nulstilling ved afbrydelse.
- [x] Indlæs rotationsregler efter arkivvideo er hentet.
- [ ] Ægte frame-eksakt dekodning og browserbaserede Safari-tests.
