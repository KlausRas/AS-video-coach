# SWIM ANALYTICS v1.0.0-beta.1 – isoleret QA

**Testgren:** `develop-v0.9.13`  
**Commit:** `31d5152`  
**Testdato:** 2026-12-28  
**Testmiljø:** Node.js 26.13.1, Chromium og WebKit via Playwright  

## Resultat

- Beståede: **77**
- Fejlede: **0**
- Ikke gennemførte: **0**
- Kritiske fejl: **0**

QA blev kørt med `AS_DATA_DIR` i en midlertidig isoleret mappe og et fiktivt bootstrap-token. Den automatiserede suite dækkede Node.js- og browserregressioner, API-sikkerhed, roller, upload, lagring, genåbning, sammenligning og udviklingsdata.

## Ikke gennemført manuelt

Fysisk Safari på Mac og iPhone er ikke gennemført i dette miljø. Frame-præcision, faktiske iOS-codecs og fysisk touchhardware kræver manuel betatest.

## Kendte begrænsninger

Se `KNOWN_LIMITATIONS.md`. Ingen testfejl er nu registreret i den automatiserede udviklings-QA. Real-data-test er blokeret af manglende hostet HTTPS, produktionsbackup/restore, antivirusuploadkontrol, MFA og drifts-/persondatasikkerhed.

---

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
