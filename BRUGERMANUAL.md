# Brugermanual: AS SWIM ANALYTICS v0.8

**Kun til demonstration med ikke-personlige testvideoer.**

1. **Video:** Vælg en demoprofil og en testvideo. Brug 0,25× eller 0,5× og søg til ønsket tidspunkt. Billednavigation er omtrentlig.
2. **Lyd og rotation:** Video starter uden lyd. Brug **Lyd til** hvis lyden er relevant. Tryk **Rotér 90° venstre/højre** under afspilning, hvis svømmeren vender forkert. Du kan ændre rotationen igen, når optagelsen skifter orientering. Stilbilledet følger den valgte rotation. Originalvideoen ændres ikke.
3. **Rotationsintervaller:** Vælg Avanceret analyse. Indstil rotation, find start og tryk Sæt intervalstart. Find slut og tryk Sæt intervalslut og gem. Intervaller må ikke overlappe. Under afspilning anvendes vinklen automatisk inden for intervallet.
4. **Stilbillede:** Tryk Tag stilbillede. Vælg streg, pil eller cirkel og træk med mus/finger. For vinkel: klik første punkt, toppunkt og tredje punkt. Vælg farve og zoom.
3. **Kommentar:** Skriv en konkret observation, og tryk Gem analyse i demo. Analysen forsvinder ved genindlæsning.
4. **Hurtig analyse:** Standardtilstand med tagknap og de vigtigste funktioner. Vælg Avanceret analyse for målinger, graf og løbsmarkeringer.
5. **Tagfrekvens:** Tryk Registrér tag ved samme fase i hver komplette cyklus. To tidsstempler giver ét interval. Gennemsnit = (antal registreringer − 1) × 60 / (sidste tid − første tid). Ret eller slet enkelte tidsstempler ved fejl.
6. **Graf:** I avanceret tilstand vises frekvensen for hvert interval. Den er baseret på manuel registrering og viser cyklusser/minut over videotid.
7. **Starter og vendinger:** Vælg Avanceret analyse. Markér Start, eventuelt Breakout, Vendinger og Målgang i tidsorden. Vælg 25 eller 50 meter bassin. Tider og hastighed beregnes for fulde markerede længder. Undervandsdistance er ikke automatisk målt.
8. **Sammenligning:** Gem to analyser af samme demoprofil, vælg Før og Efter, og brug Side om side eller Før/efter-skyder.
9. **Hjælp:** Åbn Hjælp eller Vis mig hvordan i appens topmenu.

**Vigtigt:** Brug ikke rigtige svømmervideoer før der er etableret sikker backend, trænergodkendelse, privat lagring, sletteprocedure og klubbens behandlingsgrundlag.

## v0.9: Test af sammenkoblet app

Start den lokale backend som beskrevet i `server/README.md`. Log ind på `http://127.0.0.1:8787/portal` og åbn derefter `/app`. Vælg svømmer, upload en testvideo eller vælg en fra arkivet, udfør analysen og gem. Gemte analyser tilhører den valgte svømmer. Denne testfunktion kræver en lokal Node-server og fungerer ikke via GitHub Pages. Brug kun fiktive profiler og videoer.

## Gemte analyser (v0.9.1)
På den lokale `/app`-side: vælg en svømmer og klik **Opdatér analyser**. Tidligere kommentarer og annoterede stilbilleder vises under **Gemte analyser på serveren**. Klik **Åbn video og rotationsregler** for at åbne den tilhørende video og anvende gemte rotationsintervaller. Tidligere tegninger er gemt i PNG og kan ikke redigeres enkeltvis. Brug kun testdata.

## v0.9.2: Find en sekvens præcist
Indtast antal sekunder under **Spring til tidspunkt**, og tryk **Spring til tid**. Alternativt bruges knapperne **Billede** med korrekt FPS. Vent på visningen af den søgte position, før du tager et stilbillede. Navigationen er tidsbaseret og kan afvige fra præcise videoframes. Ved orienteringsskift: åbn **Avanceret analyse**, drej visningen og gem start- og sluttidspunkt for hvert rotationsinterval. Ved tegning på iPhone skal én finger anvendes ad gangen.

## Svømmerens personlige app (1.0 Beta)
Efter login har en godkendt svømmer fire områder: **Upload video**, **Mine analyser**, **Mine videoer** og **Min profil**. Vælg en videofil eller optag fra kameraet, giv videoen en titel, og tryk **Upload video** for at gemme den på din egen profil. Direkte kameraadgang afhænger af browser- og sidetilladelser; brug filvælgeren, hvis kameraet ikke understøttes eller tilladelse mangler.

**Mine analyser** viser gemte træneranalyser. Åbn en analyse for at se samlet kommentar, stilbilleder, markeringer, målinger og sammenligninger. **Mine videoer** viser både analyserede og ikke-analyserede videoer; tryk **Afspil video** for at afspille. **Min profil** viser dine profiloplysninger og en log-ud-knap. Brug kun fiktive profiler og videoer i udviklingsmiljøet.
