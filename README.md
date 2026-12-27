# SWIM ANALYTICS

**Videoanalyse af svømmeteknik, udviklet i samarbejde med Aalborg Svømmeklub.**

> **Status:** Projektet er i opstartsfasen. Beskrivelserne nedenfor er krav og planlagte funktioner, ikke dokumentation for færdig implementering.

## Formål

SWIM ANALYTICS skal give svømmetrænere et enkelt, mobilvenligt værktøj til at analysere træningsvideoer, markere tekniske detaljer og følge den enkelte svømmers udvikling over tid. Appen skal fungere på telefon, tablet og computer.

## Brugere og adgang

- **Svømmer:** Opretter en profil med fornavn, første bogstav i efternavnet og hold. Får en tilfældigt genereret personlig adgangskode på 12 tegn. Kan efter godkendelse uploade egne videoer og se egne analyser.
- **Træner:** Ansøger om træneradgang og skal godkendes af cheftræneren. Godkendte trænere kan analysere alle svømmeres videoer, filtrere efter hold og oprette nye hold.
- **Cheftræner:** Godkender og administrerer træneradgange.
- **Holdtræner:** Godkender nye svømmerprofiler på sit hold, inden de får adgang.

De fire første hold er **AS1, AS2, AS3 og AS4**. Flere hold skal kunne oprettes senere.

## Planlagte funktioner

### Videoanalyse

- Upload fra svømmer eller træner til svømmerens profil.
- Afspilning i normal hastighed og slowmotion.
- Navigation billede for billede, så præcist som videoformat og afspiller tillader.
- Frys og gem et stilbillede med tidsreference til originalvideoen.
- Tegn streger, pile, cirkler og vinkler på stilbilleder.
- Tilføj kommentarer og gem flere analyser fra samme video.
- Bevar originalvideoen uændret.

### Målinger

- **Tagfrekvens:** Antal komplette tagcyklusser × 60 / målt tid i sekunder.
- **Taglængde:** Målt distance / antal komplette tagcyklusser.
- **Svømmehastighed:** Målt distance / målt tid.
- Træneren markerer start og slut på videoens tidslinje og angiver antallet af cyklusser.
- Distance er valgfri og skal vedrøre samme tidsinterval som cyklusmålingen.
- Definitionen af en tagcyklus skal være tydelig og ensartet inden for den valgte svømmeart.

### Sammenligning og historik

- Sammenlign to stilbilleder side om side.
- Før/efter-skyder med overlejrede billeder.
- Juster placering, zoom, rotation og gennemsigtighed for en retvisende sammenligning.
- Gem sammenligninger, kommentarer og målinger i svømmerens analysehistorik.
- Filtrer historik efter svømmeart, dato, træner og analysetype.

### Senere mulighed: AI

Automatisk genkendelse af tagcyklusser og bevægelsesfaser kan undersøges, når den manuelle analyse fungerer pålideligt. AI-resultater skal kunne kontrolleres og korrigeres af træneren.

## Privatliv og sikkerhed

Appen er primært rettet mod svømmere under 18 år. Privatliv og sikkerhed skal derfor indbygges fra starten:

- Gem kun nødvendige profiloplysninger.
- Brug sikker autentifikation, beskyttelse mod gentagne loginforsøg og særskilt godkendelse af trænere.
- Håndhæv adgangsrettigheder på serveren, ikke kun i brugergrænsefladen.
- Gør aldrig videoer eller analyser offentligt tilgængelige som standard.
- Ved profilsletning skal tilknyttede videoer, stilbilleder og analyser slettes reelt, inklusive håndtering af kopier og backup efter en dokumenteret procedure.
- Aalborg Svømmeklub håndterer samtykke til analyseværktøjet sammen med klubbens øvrige samtykkeprocedurer. Appens ansvarlige skal stadig sikre korrekt information, behandlingsgrundlag og dokumentation.
- Selv begrænsede navneoplysninger, videooptagelser og analyser kan være personoplysninger. Projektet må **ikke** beskrives som persondatafrit.

**Inden pilot med rigtige svømmere:** Afklar dataansvar, databehandleraftaler, opbevaringsfrister, sletning, adgangskontrol, sikker hosting og klubbens godkendelsesproces.

## Prioriteret udviklingsplan

1. **Videoafspiller og stilbilleder:** Upload, afspilning, pause, slowmotion, billednavigation og udtræk af stills.
2. **Tegneværktøj:** Markeringer, vinkler, kommentarer og lagring af analyser.
3. **Svømmedata:** Tagfrekvens, taglængde, hastighed og historiske målinger.
4. **Sammenligning:** Side om side, før/efter-skyder og billedjustering.
5. **Analysehistorik:** Samlet overblik på svømmerprofilerne.
6. **AI-forsøg:** Mulig automatisk analyse med trænerkontrol.

**Parallelt fra første fase:** Sikker backend, rollebaseret adgang, godkendelsesflow, privat lagring og sletning.

## Foreslået projektstruktur

```text
swim-analytics/
├── README.md
├── .gitignore
├── src/                 # Appens kildekode
├── public/              # Offentlige, ikke-personlige assets
├── tests/               # Automatiske tests
└── docs/                # Arkitektur og databeskyttelse
```

Strukturen er et forslag og tilpasses, når teknologistakken vælges. **Rigtige svømmervideoer, adgangskoder og hemmelige nøgler må ikke lægges i GitHub-repositoriet.**

## Udviklingsprincip

Udvikling og prototyper laves i Microsoft Copilot. Koden versionsstyres i GitHub. Hver ny version skal bygge videre på den eksisterende kodebase og testes, før den overføres til repositoriet.

## Næste milepæl

En samlet, mobilvenlig prototype af fase 1, hvor en træner kan vælge en svømmer, åbne en lokal testvideo, afspille den i slowmotion og gemme et stilbillede. Rigtig serverlagring og adgangsstyring skal være på plads før brug med personoplysninger.
