# Local backend prototype

The Node.js backend provides a local API for swimmer and trainer registration, approvals, login, video storage and access, and analysis records. It serves the separate demo portal at `/portal`; it does not change or integrate with the video-analysis prototype in the root `index.html`.

## Start locally

With Node.js 22 or later, set `AS_CHIEF_PASSWORD` to a unique value of at least 16 characters, then run this from the repository root:

```sh
node server/server.mjs
```

The API listens on `http://127.0.0.1:8787`. Open `/portal` for the demo page. Local data is stored in `server/private-data/`; do not commit that directory. This prototype is not production-ready and should not be exposed to the internet.
