# Ændringslog

## v1.0.0-beta.1 – kontrolleret releasekandidat

- Dokumenterer stabilisering, lokal Node.js-betadrift og GitHub Pages-grænse.
- Registrerer automatiseret udviklings-QA med 77 beståede tests.
- Dokumenterer trænerguide, svømmerguide, Mac-installation og kendte begrænsninger.
- Fastlægger sikkerhedsblokeringer for test med rigtige svømmere.
- Indeholder ingen nye produktfunktioner.

## v0.9.10 - professionelt videoarkiv
- Videotitler kan angives ved upload og redigeres af ejeren eller godkendte trænere.
- Upload uden titel får en dato-/tidbaseret foreslået titel.
- Miniaturebilleder genereres i browseren og gemmes privat sammen med videoen; manglende miniaturebilleder får en neutral pladsholder.
- Arkivet vises som professionelle videokort med titel, svømmer, hold, dato, varighed og adgangskontrol.
- Arkivet kan søges og sorteres efter titel og svømmer samt filtreres efter hold og valgt svømmerprofil.
- Eksisterende videoer og analyser bevares; nye metadata er valgfrie og bagudkompatible.

## v0.9.6 - lokal testkandidat
- Markeringer på stilbilleder beholder deres visuelle størrelse ved zoom.
- Afslut og gem flyttet nederst.
- Hold frem/tilbage inde for gentagne billedspring; enkeltklik bevaret.
- Før/Efter: separate zoomskydere og X/Y-forskydning.
- Stilbillede kan gemmes med kommentar eller markering, men ikke uden begge.
- Serverintegration via finalize.mjs og patchscript. Permanent lagring kræver lokal backend.

- Native video controls removed from rotated video; separate unrotated play/pause, scrubber and time display placed below video.

## v0.9.7 - visual polish
- Unified speed, frame-step, FPS, sound and rotation controls in one toolbar.
- Professional light interface with rounded cards, clear focus/active states, improved button contrast.
- Styling inspired by visible palette cues in the supplied bundled guideline; full guideline content was not extractable as static HTML.

- Moved Capture still into main toolbar before rotation controls. Sound button now follows Reset rotation.

- Foer/efter: zoom, vandret og lodret justering samlet i hver sin tydelige gruppe.

- Removed nonfunctional guided tour button and associated code. Help retained.
## v0.9.11 - struktureret feedback og læsestatus

- Tilføjer de valgfrie felter Det fungerer godt, Det kan forbedres og Fokus til næste træning.
- Tilføjer permanent status Ny, Set og Arkiveret på analyser.
- Viser svømmerens analyseoversigt med feedback, status, videotitel og åbne/arkivér handlinger.
- Udvider serverautorisation og isolerede tests.

## v0.9.12 - sammenligning af analyser over tid

- Sammenligner to gemte analyser fra den samme svømmer på tværs af videoer og datoer.
- Tilføjer side-om-side-visning og en mus-/touch-kompatibel før/efter-skyder.
- Bevarer uafhængig zoom og vandret/lodret forskydning, når visningen skifter.
- Viser feedback og sammenlignelige målinger side om side med tydelig markering af manglende data.
- Håndhæver samme-svømmer og eksisterende serverautorisation i et dedikeret sammenlignings-API.
