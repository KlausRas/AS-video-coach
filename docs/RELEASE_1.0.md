# SWIM ANALYTICS 1.0 Beta: Release- og rollbackvejledning

## Ændringer
- Fem-faset trænerworkflow for video/svømmer, stilbilleder, svømmedata, sammenligning og endelig lagring.
- Video-rotation uden ændring af originalfilen.
- Permanent analyse-ID, redigering, optimistisk versionering og idempotent serverlagring.
- Status Ny/Set samt serverkontrolleret beta-træneradgang.
- Rettet frame-kommentarreset og bevarelse af tidligere frameindhold.

## Datakompatibilitet
- AS_DATA_DIR skal fortsat være `/var/data` på Render.
- Eksisterende `db.json`, videoer og analyser læses og normaliseres uden sletting.
- Nye interne felter (`version`, `updatedAt` og idempotency-nøgler) tilføjes additive.
- Ingen automatiske datamigreringer eller dubletsammenlægning er aktiveret.

## Nye miljøvariabler
- `AS_REQUIRE_TRAINER_APPROVAL=true` (standard): kræver manuel trænergodkendelse.
- `AS_REQUIRE_TRAINER_APPROVAL=false`: aktiverer beta-adgangen.
- `AS_BETA_TRAINER_INVITE_CODE=<hemmelig kode>`: kræves for automatisk godkendelse i beta.

Aktivér ikke automatisk træneradgang i produktion uden en stærk, hemmelig kode.

## Render-deployment
1. Verificér at Persistent Disk er monteret og `AS_DATA_DIR=/var/data`.
2. Sæt de nye miljøvariabler i Render.
3. Deploy udviklingsgrenen eller den godkendte release.
4. Kør `/api/health`.
5. Verificér login, videooversigt og en eksisterende analyse i en beta-testprofil.

## Rollback
1. Rul Render-tjenesten tilbage til den foregående release.
2. Bevar det eksisterende `/var/data`-diskmount.
3. Slet ikke `db.json`, backupfiler, `videos/` eller `images/`.
4. Kontroller `/api/health` og en kendt eksisterende profil/analyse.

## QA
Den samlede SWIM QA-kørsel rapporterer beståede, fejlede og ikke-gennemførte tests i `qa-results/SWIM_ANALYTICS_QA_REPORT.md`.
