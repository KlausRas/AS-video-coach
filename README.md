# SWIM ANALYTICS v0.3

Prototype til Aalborg Svømmeklub.

## Start
Åbn `index.html` i browseren, eller publicér filen i roden af GitHub Pages-repositoriet.

## Nyt i v0.3
- Tagfrekvens og eventuel hastighed gemmes sammen med analysen i den aktuelle session
- Sammenligning tillader kun samme svømmer og har manuel vandret/lodret justering og zoom af efter-billedet
- Justering er visuel og ændrer ikke den gemte original

## Udvidet i denne udgave
- Start/slut-markører direkte i videoen til tidsmåling af komplette tagcyklusser
- Automatisk overførsel af intervallets varighed til frekvensberegneren
- Sammenligning af to gemte analyser side om side eller med interaktiv før/efter-skyder
- Billedsammenligning gælder kun stilbilleder i den aktuelle browsersession

## Nyt i v0.2
- Vinkelmåling med tre klik (første punkt, toppunkt, sidste punkt)
- Cirkler, streger og pile i valgfri farve
- Zoom 100-300 % på stilbillede og markeringer
- Gem annoteret stilbillede uden zoom sammen med kommentar i midlertidig analysehistorik

## Bevaret fra v0.1
- Lokal videoupload, afspilning, slowmotion og omtrentlig billednavigation
- Udtræk af stilbillede og manuel beregning af tagfrekvens, taglængde og hastighed
- Demoprofiler for AS1-AS4

## Begrænsninger
Kun lokal demo uden server, login, godkendelser, permanent lagring eller sikker profilsletning. Brug ikke personoplysninger eller optagelser af rigtige svømmere. Billednavigation er tidsbaseret og ikke garanteret frame-præcis. Vinkelmålinger er todimensionelle og afhænger af kameravinklen.

## Næste udvikling
- Markering af tagcyklusser direkte på videoens tidslinje
- Før/efter-sammenligning med skyder
- Sikker backend, roller, godkendelser og sletning inden brug med rigtige svømmere

## Hjælp og brugermanual
- Hjælp-panelet åbnes direkte i appen via **❓ Hjælp og manual**.
- **Vis mig hvordan** starter en guidet introduktion med fremhævede kontroller.
- Den separate fil `BRUGERMANUAL.md` beskriver alle aktuelle funktioner og begrænsninger.

## Klublogo
Det originale logo er indsat i appens header og som favicon fra filen `aalborg-svoemmeklub-logo.jpg`. Logoet er leveret af projektets bruger og skal kun anvendes med klubbens tilladelse. Filen skal uploades sammen med `index.html` til samme mappe.

## Prioriteret plan
Se `ROADMAP.md` for de kommende udviklingsfaser og de konkrete GoSwim-inspirerede forbedringer. Inspirationen er funktionel; vi kopierer ikke GoSwims kode, videoer eller design.
