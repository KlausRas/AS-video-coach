# SWIM ANALYTICS – beta-klarhed

## Status

| Funktion | Status |
|---|---|
| Profiloprettelse og login | Klar til kontrolleret lokal beta |
| Trænergodkendelse | Klar til kontrolleret lokal beta |
| Upload med titel og miniature | Klar til kontrolleret lokal beta |
| Videoarkiv, søgning og sortering | Klar til kontrolleret lokal beta |
| Videoafspilning og navigation | Klar til kontrolleret lokal beta |
| Tegning og vinkelmåling | Klar til kontrolleret lokal beta |
| Målinger og struktureret feedback | Klar til kontrolleret lokal beta |
| Gemning og reset ved serverbekræftelse | Klar til kontrolleret lokal beta |
| Svømmerens læsestatus | Klar til kontrolleret lokal beta |
| Sammenligning over tid | Klar til kontrolleret lokal beta |
| Mobil Safari på iPhone/iPad | Kræver fysisk enhedstest; kode er optimeret til touch og 320 px |

## Kendte begrænsninger

- Appen er fortsat en lokal prototype og må ikke bruges som offentlig tjeneste.
- Ingen rigtig hosting, backup-infrastruktur eller produktionsovervågning er inkluderet.
- Fysiske Apple-enheder er ikke en del af den automatiske testmaskine.
- Browserstøtte for direkte kameroptagelse kan afhænge af iOS-version og Safari-indstillinger.
- Store uploads gemmes i hukommelsen under behandlingen og kan være sårbare over for korte afbrudte forbindelser.
- Tekniske målinger og 2D-vinkler afhænger af kamera- og rotationsvinkel.
- Feedback skal altid verificeres af den ansvarlige træner.

## Mangler før brug med rigtige svømmere

- Drift på HTTPS via godkendt hosting med stabil, låst adgang.
- Eksternt håndteret backup af database og videofiler samt dokumenteret gendannelse.
- Databeskyttelsesvurdering, samtykke, opbevaringspolitik og sletningsprocedure.
- Roller og rettigheder skal gennemgås juridisk og teknisk uden ændringer i den nuværende model.
- Produktionsgodkendelse af uploads, filscanning, sessionstyring og overvågning.
- Offentlig logning, fjernelse af intern ID-data fra alle eksport- og debugpunkter.
- Forberedelse af backup før enhver databasemigration.
- Fysisk test på de udvalgte iPhone/iPad-modeller og understøttet Safari-version.
- Aftalt supportaftale, hændelsesrespons og kritisk backup uden identifikationsdata.
