# SWIM ANALYTICS – beta-testvejledning

## Kort introduktion

SWIM ANALYTICS er en lokal prototype, hvor træneren kan vælge en svømmer, åbne en video, tage et stilbillede, markere teknikken, registrere målinger og gemme struktureret feedback. Svømmeren kan åbne analyserne og ændre læsestatus.

**Betaen må kun afprøves med fiktive profiler og syntetiske testvideoer. Brug aldrig videoer, billeder eller navne med identificerbare personer.**

## Opret profil og log ind

1. Åbn `/portal` på den lokale server.
2. Vælg **Opret profil**.
3. Opret en fiktiv svømmer- eller trænerprofil med et testbrugernavn og en testadgangskode på mindst 12 tegn.
4. Trænerprofiler skal godkendes, før de får adgang til svømmerlister og analyser.
5. Log ind på `/portal`, og åbn derefter videoanalysen.
6. Brug **Log ud**, når testen er færdig.

## Upload og analyse

1. Vælg svømmerprofilen.
2. Vælg en testvideo fra kamerarullen eller optag direkte med kameraet på iPhone/iPad.
3. Sæt en kort, forståelig videotitel.
4. Afspil eller søg i videoen. Brug roteringsknapperne, hvis billedet vender.
5. Stop på det ønskede øjeblik, og vælg **Tag stilbillede**.
6. Vælg streg, pil, cirkel eller vinkel.
7. Tilføj teknisk kommentar samt eventuelt det, der fungerer godt, forbedringsområder og næste fokus.
8. Registrér tag og eventuelle løbsmarkeringer.
9. Vælg **Afslut og gem analyse**. Vent på serverbekræftelsen, før du går videre.

Ved serverfejl må data ikke nulstilles. Kopiér eller gem arbejdsindholdet, og prøv at gemme igen, når serveren er tilgængelig.

## Sammenlign analyser

1. Åbn **Analysehistorik og før/efter**.
2. Vælg to gemte analyser for samme svømmer.
3. Brug side-om-side eller før/efter-skyderen.
4. Justér zoom og vandret/lodret forskydning enkeltvist for før- og efterbilledet.
5. Sammenlign også feedback og målinger.

## Hvad trænerne skal teste

- Opstart, login, log ud og godkendelse.
- Upload fra kamerarulle og direkte kamera på iPhone/iPad.
- Stående og liggende format fra 320 px bredde og op.
- Touch på knapper, tegning, vinkelmåling, zoom, skyder og billednavigation.
- Søgning og sortering i videoarkiv.
- Rotation og navigation i videoer i forskellige orienteringer.
- Gemning, dobbeltklik/dobbeltlagring og adfærd ved en afbrudt forbindelse.
- Læsestatus **Ny**, **Set** og **Arkiveret** på svømmerprofilen.
- Dansk tekst, tydelige fejlmeddelelser, kontrast og tastaturfokus.

## Feedback

Beskriv dato, enhed, browser, skærmretning, handling, forventet resultat og faktisk resultat. Ved fejl: noter om markering, video eller upload var involveret, og vedlæg ikke personidentificerbare data. Brug en kort testprofil eller en dummyprofil.
