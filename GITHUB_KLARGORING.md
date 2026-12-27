# GitHub - SWIM ANALYTICS v0.9.8

**Status:** Denne ZIP er en udviklingspakke, ikke en komplet deploybar backend. Bevar eksisterende `server/server.mjs`, `server/client.mjs` og `server/portal.html` i repository. Tag backup/tag af den fungerende version foerst.

1. Aabn https://github.com/KlausRas/AS-video-coach paa Mac og kontroller repository.
2. Opret en ny branch `develop-v0.9.8` i GitHub (ikke direkte main).
3. Upload `index.html`, logo og udviklingsfiler fra pakken til branchen. Overskriv ikke serverfiler, som ikke findes i pakken.
4. Brug `apply_integration.py` **kun i en lokal kopi** med de originale serverfiler; gennemse diff foer commit. Undlad at køre patch direkte paa produktion.
5. Hold `server/private-data/`, .env, kodeord, tokens og videoer helt ude af GitHub. .gitignore er inkluderet.
6. Test lokal backend med fiktive profiler foer merge til main. GitHub Pages kan ikke koere Node-serveren.

Du skal ikke sende login, adgangskode eller personlige adgangstokens i chatten. GitHub Desktop paa din Mac kan bruge din egen sikre login-session til at committe og pushe.
