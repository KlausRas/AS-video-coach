# Installation på Mac

## Krav
- macOS
- Node.js 22 eller nyere
- Safari, Chrome eller Edge
- Kun fiktive profiler og testvideoer

Kontrollér Node:

```bash
node --version
npm --version
```

## Start den lokale beta

Fra repository-roden:

```bash
npm ci
export AS_CHIEF_PASSWORD='Vælg-en-unik-adgangskode-med-mindst-16-tegn'
node server/server.mjs
```

Åbn `http://127.0.0.1:8787/portal`.

Valgfri port eller datamappe:

```bash
export AS_PORT=8787
export AS_DATA_DIR="$HOME/Library/Application Support/SWIM-Analytics-Beta"
export AS_SECURE_COOKIE=0
```

Lokal HTTP tillader kun loopback-adgang. `AS_SECURE_COOKIE=1` kræver HTTPS og skal ikke bruges på den lokale HTTP-adresse.

## Isoleret test

```bash
mkdir -p /tmp/swim-qa-data
export AS_DATA_DIR=/tmp/swim-qa-data
export AS_BOOTSTRAP_TOKEN=fiktiv-qa-bootstrap-token
npm run qa
```

## Stop og backup

Stop serveren med `Control+C`. Kopier datamappen kun til sikre, private steder og aldrig til GitHub. Der findes endnu ikke en dokumenteret, produktionsklar backup-/gendannelsesprocedure.
