# SWIM ANALYTICS v0.9.8 - udviklingspakke

Udgangspunkt: v0.9.7 uden guide. UI, videoanalyse, zoom og sammenligning bevaret.

## Foerste integrationstrin
- Tydelig afslutningsinformation og v0.9.8 versionsnavn.
- `server/finalize.mjs` fra v0.9.7 anvender eksisterende `/api/analyses` og kontrollerer valgt svommer/video.
- Der maa ikke nulstilles uden serverbekraeftelse.

## Ikke faerdig
Denne ZIP indeholder ikke komplette `server/client.mjs` eller `server/server.mjs`.
`apply_integration.py` kraever disse eksisterende filer i samme mappe.
Der er endnu ikke gennemfoert end-to-end-test med fiktiv profil og lokal Node-server.
Arkivet lagrer endnu ikke alle maalinger og sammenligningsindstillinger struktureret.
Brug kun fiktive testdata, ikke rigtige mindreaariges videoer.

## Lokal UI-test
Pak ud, aabn index.html i Safari. Permanent arkivlagring kraever den lokale backend.
GitHub er ikke aendret.

Automated mock tests: node tests/test_finalize.cjs server/finalize.mjs
Both save success and server failure cases passed. This is NOT an end-to-end backend test.
