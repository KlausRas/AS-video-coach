# SWIM ANALYTICS: Prioriteret udviklingsplan

Projekt: Aalborg Svømmeklub · AS1, AS2, AS3, AS4  
Status: v0.3 er lokal prototype; ingen produktionsklar lagring eller autentifikation.

## Principper
- Trænerens arbejdsgang skal være hurtig ved bassinkanten.
- Privatliv for primært mindreårige svømmere prioriteres før reel pilot.
- Godkendte trænere analyserer alle videoer; holdtrænere godkender svømmere, cheftræner godkender trænere.
- Kun fornavn, efternavnsinitial og hold i svømmerprofilen, samt teknisk nødvendige identifikatorer.
- Rigtige videoer og analyser kræver sikker backend, rettighedsstyring og dokumenteret sletning.

## P0: Før pilot med rigtige svømmere (kritisk)
1. **Sikker backend og privat lagring:** kryptering, rollebaserede adgangsregler på serveren, beskyttet videoafspilning, logs og databehandleraftale.
2. **Profilflow:** 12-tegns svømmerkode med begrænsede loginforsøg, holdtræner-godkendelse; cheftræner-godkendelse og stærk autentifikation for trænere; AS1-AS4 og nye hold.
3. **Sletning:** profil, videoer, stilbilleder, kommentarer, analyser og afledte data; backup-livscyklus og dokumenteret sletteprocedure.
4. **Klubbens proces:** dokumentation af behandlingsgrundlag/samtykker uden for appen, informationspligt og håndtering af mindreårige.

## P1: Næste analyseudvikling
1. **Mobiloptimering:** store betjeningsknapper, fingertegning, robust videoimport på iPhone/iPad, test af Safari.
2. **Hurtig vs. avanceret analyse:** enkel femtrinsarbejdsgang som standard; udvidede målinger i separat visning. Inspiration: GoSwim Basic/Pro Data Mode.
3. **Registrér tag-knap:** tryk én gang pr. komplet tagcyklus under afspilning; gem tidsstempler, redigér/fortryd registreringer; vis tagfrekvens over tid og pr. bassinlængde.
4. **Præcisionsmåling:** bedre frame-navigation og kontrol af faktisk fps; test ved 30, 60 og 120 fps; dokumentér usikkerhed.
5. **Trænerfeedback:** 'Afslut analyse' gør den færdige analyse synlig på svømmerens profil uden ekstra deling; ingen offentlig adgang.

## P2: Næste trænerfunktioner
1. **Starter og vendinger:** registrering af start, breakout, vending, målgang, undervandsdistance, breakout-tid og -hastighed, vendingstid og mellemtider.
2. **Bassinlængder:** registrér tagantal og tider pr. længde; vis ændringer under træthed.
3. **Før/efter:** gemte sammenligninger, billedjustering, side om side og skyder med målingsforskel.
4. **Teknisk fokuspunkt:** én konkret anbefaling efter hver analyse, fx 'høj albue' eller 'bedre rotation'.
5. **Historik:** filtrering efter svømmeart, dato, træner, hold og teknikfokus.

## P3: Senere udvikling
1. **Klubbens øvelsesbibliotek:** trænere kobler godkendte øvelser og egne instruktionsvideoer til fokuspunktet.
2. **Anbefalede øvelser:** forslag baseret på trænerens valgte tekniske observation, altid godkendt af træner.
3. **AI-assistance:** genkendelse af cyklusser og tilsvarende bevægelsesfaser med manuel korrektion; validering af fejlrate og bias på forskellige kameravinkler.

## Inspiration fra GoSwim (ikke kopi)
- Videooptagelse/import og automatisk deling mellem svømmer og træner: https://www.goswim.tv/masters
- Manuel registrering af tag, vending og mål samt data: https://www.goswim.tv/courses/226-shorts-using-the-goswim-app
- Breakout, vendinger, tempo og længdedata: https://www.goswim.tv/college
- Personlige tekniklektioner: https://goswim.app/goswim/
- Træningsgrupper og deling: https://www.goswim.tv/faq

GoSwims proprietære videoer, grafiske design og kode må ikke kopieres. Vi udvikler vores egne funktioner og eget øvelsesmateriale.

## Acceptkriterier for næste sprint
- Træner kan registrere og rette mindst 10 tag-tidsstempler i en testvideo.
- Appen beregner korrekt gennemsnitsfrekvens og intervalfrekvens for kontrollerede testsekvenser.
- Funktionerne kan betjenes på iPhone i Safari uden utilsigtet sidescroll under tegning.
- Hurtig analyse kræver højst fem primære handlinger fra valgt video til færdig analyse.
- Ingen rigtige svømmervideoer anvendes før P0 er gennemført.
