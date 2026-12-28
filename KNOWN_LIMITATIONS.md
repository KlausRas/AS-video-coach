# Kendte begrænsninger

## Releaseblokeringer før rigtige svømmere

- En hostet HTTPS-version med drifts- og backupansvar.
- Sikker produktionsdatabase og dokumenteret migration/restore.
- Filindholdsvalidering, streamingbegrænsning og antivirus-/malwarekontrol.
- MFA eller tilsvarende kontroller for administrator-/cheftrænerroller.
- CSRF-, session-, drift- og sikkerhedsrevision.
- Gennemprøvet backup, gendannelse og permanent sletning på tværs af filer, billeder og logge.
- Samtykke, databehandleraftaler og gældende persondatapolitik.
- Fysisk Safari/macOS/iOS-verifikation.

## Tekniske begrænsninger
- Video-navigation bruger tidsbaseret seeking og er ikke garanteret frame-eksakt.
- Kamerametadata fortolkes ikke entydigt ved skiftende orientering.
- Gemte tegninger er gemt som PNG, ikke som redigerbare vektorobjekter.
- Målinger er todimensionelle og påvirkes af kameraets vinkel.
- API'en gemmer JSON i stedet for en produktionsdatabase.
- `AS_DATA_DIR`, testdatabaser og privatedata må ikke publiceres.

## Ikke gennemført som del af udviklings-QA
- Fysisk Safari på Mac.
- Fysisk iPhone/Safari med ægte codecs og touchhardware.
- Produktionspenetrationstest.
- Sikker restoreprøve i et hostet miljø.
