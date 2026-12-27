# AS SWIM ANALYTICS v0.9.6 - lokal test

## Mac / Windows - brugerfladetest uden server
1. Pak ZIP ud i en ny mappe.
2. Åbn `index.html` i Safari (Mac), Edge/Chrome (Windows) eller Firefox.
3. Vælg en **syntetisk** testvideo med filvælgeren. Ingen reelle svømmere.
4. Test markeringers størrelse ved 100%, 200% og 300% zoom.
5. Test enkeltklik og hold knapperne Billede frem/tilbage nede i mindst 0,4 sekunder.
6. Gem to stilbilleder og prøv zoom samt X/Y-forskydning i Før/Efter og skyder.
7. Kontrollér at den grønne Afslut og gem ligger nederst.

## Serverbaseret lagring (kræver eksisterende lokal backend)
Denne pakke er en **opdatering**, ikke en komplet serverinstallation. Behold de eksisterende `server/server.mjs`, `server/client.mjs` og `server/portal.html` i projektet.
1. Kopiér `index.html` til projektets hovedmappe og `server/finalize.mjs` til `server/`.
2. Kør `python3 apply_integration.py` fra projektmappen. Lav backup først.
3. Kontroller `node --check server/server.mjs`, `node --check server/client.mjs`, `node --check server/finalize.mjs`.
4. Start serveren som beskrevet i din eksisterende `server/README.md`, og åbn `http://127.0.0.1:8787/portal`.
5. Log ind med fiktiv godkendt træner, opret/godkend fiktiv svømmer, upload en syntetisk testvideo.
6. Gem et stilbillede med kun markering, afslut og gem. Kontrollér at serveren svarer, felter nulstilles og arkivet opdateres.
7. Gentag med kun kommentar og derefter med ingen af delene (skal afvises).
8. Simulér netværksfejl og kontrollér at felterne ikke nulstilles.

## Kendte begrænsninger
- GitHub Pages kører ikke Node-serveren; permanent lagring fungerer ikke fra den offentlige demoside.
- Backend gemmer i denne version kommentar, PNG-stilbillede og rotation. Alle strukturerede svømmedata og sammenligningsjusteringer gemmes endnu ikke.
- Funktionerne er syntakskontrolleret, men **ikke** gennemtestet i Safari, Edge, Chrome eller på fysiske telefoner.
- Brug ikke rigtige svømmere eller mindreåriges data i denne udviklingsversion.

Test rotation at 0/90/180/270 degrees: playback bar should stay horizontal below video. Test play/pause, seeking and muted audio.

Check v0.9.7 toolbar speed, frame step and rotation controls on Mac and mobile. Test light theme contrast and focus states.
