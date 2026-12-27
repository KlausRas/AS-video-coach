# SWIM ANALYTICS: Brugermanual for trænere

**Version:** 0.3, udvidet prototype  
**Samarbejde:** Aalborg Svømmeklub  
**Målgruppe:** Trænere på AS1, AS2, AS3 og AS4

> Denne manual beskriver funktionerne i den lokale prototype. Brug **kun ikke-personlige testvideoer**. Der er endnu ingen login, serverlagring, rollebaseret adgang eller sikker profilsletning.

## 1. Kom i gang

1. Åbn `index.html` i browseren.
2. Vælg en fiktiv demoprofil.
3. Vælg en testvideo fra din telefon eller computer.
4. Afspil videoen med den indbyggede afspiller.
5. Tryk på **❓ Hjælp og manual** for at få korte forklaringer direkte i appen.
6. Tryk på **Vis mig hvordan** for en guidet tur. Knappen **Næste trin** fremhæver den næste funktion.

## 2. Videoafspilning

- **1×**: normal hastighed.
- **0,5×**: halv hastighed.
- **0,25×**: kvart hastighed.
- **Billede frem/tilbage**: flytter videoens tidsposition omtrent 1/fps sekund. Browseren kan søge til nærmeste dekodbare billede, så navigationen er ikke garanteret frame-præcis.
- **Tag stilbillede**: fryser den aktuelle ramme til tegning. Originalvideoen ændres ikke.

## 3. Teknisk markering

1. Tryk på **Tag stilbillede**.
2. Vælg **Streg**, **Pil** eller **Cirkel**. Tryk og træk på billedet.
3. For **Vinkel**: tryk på første punkt, derefter **vinklens toppunkt**, og til sidst tredje punkt. Den indvendige vinkel vises i grader.
4. Vælg farve til næste markering med farvevælgeren.
5. Brug **Fortryd** eller **Ryd markeringer** efter behov.
6. Brug zoomskyderen fra 100 til 300 % for at undersøge detaljer. Zoom sker omkring billedets midte.

**Bemærk:** Vinklen er en todimensionel billedvinkel, ikke nødvendigvis en anatomisk ledvinkel. Kameravinkel og perspektiv påvirker resultatet.

## 4. Kommentarer og gemning

1. Skriv en konkret teknisk kommentar.
2. Tryk **Gem analyse i demo**.
3. Stilbillede med markeringer, svømmerens demonavn, tidspunkt og kommentar vises i historikken.

**Vigtigt:** Gemningen gælder kun den aktuelle browsersession. Genindlæsning fjerner analyserne. Brug ikke funktionen til rigtige svømmerdata.

## 5. Tagfrekvens og svømmedata

1. Find starten på en komplet tagcyklus i videoen.
2. Tryk **Sæt start for tagmåling**.
3. Find afslutningen på et antal komplette tagcyklusser.
4. Tryk **Sæt slut for tagmåling**.
5. Indtast antallet af komplette tagcyklusser.
6. Hvis distance kendes over **samme tidsinterval**, kan den indtastes.

Appen beregner:
- **Tagfrekvens:** cyklusser × 60 / sekunder.
- **Taglængde:** meter / cyklusser.
- **Hastighed:** meter / sekunder.

Eksempel: 5 cyklusser på 8 sekunder = 37,5 cyklusser/minut. Definitionen af en komplet cyklus skal være konsekvent for hver svømmeart.

## 6. Før/efter-sammenligning

1. Gem mindst to analyser fra samme svømmer.
2. Vælg dem i felterne **Før** og **Efter**.
3. Vælg **Side om side** for at se begge stilbilleder samtidigt.
4. Vælg **Før/efter-skyder** for at trække en grænse mellem de to billeder.

Vælg helst samme bevægelsesfase og kameravinkel. Brug skyderne til at flytte efter-billedet vandret og lodret og ændre dets zoom. Justeringen er manuel, og en god sammenligning kræver samme kameravinkel.

## 7. Hvad er endnu ikke klar?

- Oprettelse og godkendelse af rigtige svømmer- og trænerprofiler.
- Sikker autentifikation med personlige koder og cheftrænergodkendelse.
- Permanent privat videolagring, backup- og sletteprocedure.
- Præcis frame-navigation på tværs af alle videofiler.
- Automatisk genkendelse af tagcyklusser og AI-analyse.
- Permanent lagring af frekvensmålinger og sammenligninger. Målinger gemmes kun midlertidigt sammen med den enkelte analyse.

## 8. Privatliv og klubbrug

Aalborg Svømmeklub håndterer de nødvendige samtykkeprocedurer uden for appen. Før pilot med rigtige svømmere skal dataansvar, behandlingsgrundlag, adgangsrettigheder, hosting, sletning og databehandleraftaler være afklaret. Videoer af identificerbare personer kan være personoplysninger, selv når profilerne kun indeholder fornavn og efternavnsinitial.

## 9. Fejlfinding

- **Videoen vises ikke:** Prøv en browserunderstøttet MP4/H.264-testvideo.
- **Stilbillede kan ikke tages:** Vent til videoen er indlæst og et billede vises.
- **Vinklen vises ikke:** Vælg Vinkel og markér tre forskellige punkter.
- **Frekvensen vises ikke:** Kontrollér at sluttidspunktet er senere end starttidspunktet, og at antal cyklusser er positivt.
- **Sammenligning er tom:** Gem to analyser og vælg dem i begge felter.
- **Analyser forsvandt:** Det er forventet i prototypen efter genindlæsning.

---
Manualen skal opdateres ved hver ny kodeversion, så beskrivelserne altid svarer til appens faktiske funktioner.

## Klublogo
Aalborg Svømmeklubs logo vises øverst i appen. Hvis logoet ikke vises, kontrollér at `aalborg-svoemmeklub-logo.jpg` ligger i samme mappe som `index.html`.
