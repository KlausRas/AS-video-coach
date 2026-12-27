# SWIM ANALYTICS v0.9.1 – videoafspiller, teknisk test

## Udført
- Kodeinspektion af lyd, rotation, intervalstyring, stilbilleder, tidsbaseret navigation og pointer-events.
- Genereret tre syntetiske MP4-testvideoer med FFmpeg: 360×640 portræt, 640×360 landskab og 360×640 med rotationsmetadata. FFprobe bekræftede billeddimensionerne; dette er **ikke** en Safari-afspilningstest.
- `node --check` af server- og klient-JavaScript samt indlejret script.
- Lokal API-regression: login, godkendelse, video upload/hentning, analyse PNG og sletning bestod.

## Rettet efter kodegennemgang
- Lyd slås nu fra, også når en arkiveret video indlæses og ved metadataindlæsning.
- Gamle rotationsregler ryddes ved skift til anden arkiveret video, så indstillinger ikke følger forkert video.
- Afbrudt touch/pointer-tegning håndteres også ved `lostpointercapture`.

## Begrænsninger og åbne tests
- Ingen faktisk Safari/WebKit, macOS eller iPhone er tilgængelig i testmiljøet. Derfor er afspilning, iOS-video-codecs, orienteringsmetadata, canvas-udtræk og fingerbetjening **ikke verificeret på disse enheder**.
- Billede-for-billede bruger tidsbaseret seeking med brugerangivet FPS og er ikke garanteret frame-eksakt.
- Ved rotation inde i én optagelse kræves manuel markering af tidsintervaller. Browseren kan selv fortolke kamerametadata; visningen skal kontrolleres med ægte iPhone-optagelser.
- Test på Mac Safari og iPhone Safari: lyd fra ved start og efter videoskift, 0/90/180/270 graders rotation, tidsintervaller med seeking og afspilning, stilbilleder efter rotation, portræt/landskab, langsom afspilning, touch-tegning og sammenligning.

**Kun testdata**. Backend er ikke produktionssikker.
