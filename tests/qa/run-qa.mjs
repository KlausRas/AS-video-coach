import {spawn, spawnSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {countIncompleteNodeTests} from './node-results.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const qaDir = path.join(root, 'qa-results');
function createQaDataDir() {
  const configured = process.env.AS_DATA_DIR;
  if (!configured) return fs.mkdtempSync(path.join(os.tmpdir(), 'swim-qa-'));

  const tempRootPath = path.resolve(os.tmpdir());
  const tempRoot = fs.realpathSync(tempRootPath);
  const dataDir = path.resolve(configured);
  const productionDir = path.resolve('/var/data');
  if (dataDir === productionDir || dataDir.startsWith(productionDir + path.sep)
    || !dataDir.startsWith(tempRootPath + path.sep)) {
    throw new Error('AS_DATA_DIR must be a dedicated directory inside the OS temporary directory and outside /var/data.');
  }

  fs.mkdirSync(dataDir, {recursive: true});
  const resolvedDataDir = fs.realpathSync(dataDir);
  if (resolvedDataDir === productionDir || resolvedDataDir.startsWith(productionDir + path.sep)
    || !resolvedDataDir.startsWith(tempRoot + path.sep)) {
    throw new Error('AS_DATA_DIR resolves outside the isolated temporary directory.');
  }
  if (fs.readdirSync(resolvedDataDir).length) {
    throw new Error('AS_DATA_DIR must be empty before starting an isolated QA run.');
  }
  return resolvedDataDir;
}

const dataDir = createQaDataDir();
fs.rmSync(qaDir, {recursive: true, force: true});
fs.mkdirSync(qaDir, {recursive: true});

const commit = spawnSync('git', ['rev-parse', '--short', 'HEAD'], {cwd: root, encoding: 'utf8'}).stdout.trim();
const nodeResult = spawnSync(process.execPath, ['--test', '--test-timeout=60000', '--test-reporter=spec', 'tests/*.test.mjs', 'tests/qa/*.test.mjs'], {
  cwd: root,
  env: {...process.env, AS_DATA_DIR: dataDir, AS_BOOTSTRAP_TOKEN: 'qa-fiktiv-bootstrap-token'},
  encoding: 'utf8'
});
fs.writeFileSync(path.join(qaDir, 'node-tests.json'), nodeResult.stdout);

let nodePassed = 0;
let nodeFailed = 0;
let nodeSkipped = 0;
let nodeCountsComplete = false;
try {
  const nodeOutput = nodeResult.stdout + nodeResult.stderr;
  nodePassed = (nodeOutput.match(/^✔/gm) || []).length;
  nodeFailed = (nodeOutput.match(/^✖/gm) || []).length;
  nodeSkipped = countIncompleteNodeTests(nodeOutput);
  nodeCountsComplete = true;
} catch {}

const server = spawn(process.execPath, ['server/server.mjs'], {
  cwd: root,
  env: {
    ...process.env,
    AS_DATA_DIR: dataDir,
    AS_BOOTSTRAP_TOKEN: 'qa-fiktiv-bootstrap-token',
    AS_HOST: '127.0.0.1',
    PORT: '8787'
  },
  stdio: ['ignore', 'pipe', 'pipe']
});
let serverLog = '';
server.stdout.on('data', chunk => {serverLog += chunk});
server.stderr.on('data', chunk => {serverLog += chunk});

async function waitForServer() {
  for (let i = 0; i < 50; i++) {
    try {
      const response = await fetch('http://127.0.0.1:8787/api/health');
      if (response.ok) return true;
    } catch {}
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  return false;
}

const healthy = await waitForServer();
let browserPassed = 0;
let browserFailed = 0;
let browserSkipped = 0;
let browserJson = '';
if (healthy) {
  const browser = spawnSync(process.execPath, ['./node_modules/@playwright/test/cli.js', 'test'], {
    cwd: root,
    env: {...process.env, AS_DATA_DIR: dataDir, AS_BOOTSTRAP_TOKEN: 'qa-fiktiv-bootstrap-token'},
    encoding: 'utf8',
    maxBuffer: 20 * 1024 * 1024
  });
  fs.writeFileSync(path.join(qaDir, 'playwright.log'), browser.stdout + browser.stderr);
  const playwrightPath = path.join(qaDir, 'playwright.json');
  browserJson = fs.existsSync(playwrightPath) ? fs.readFileSync(playwrightPath, 'utf8') : '';
  try {
    const report = JSON.parse(browserJson);
      function walkSuite(suite) {
        for (const spec of suite.specs || []) {
          for (const test of spec.tests || []) {
            const result = test.results?.at(-1);
            if (!result) continue;
            if (result.status === 'passed') browserPassed++;
            else if (result.status === 'failed' || result.status === 'timedOut') browserFailed++;
            else if (result.status === 'skipped') browserSkipped++;
          }
        }
        for (const child of suite.suites || []) walkSuite(child);
    }
      for (const suite of report.suites || []) walkSuite(suite);
  } catch {}
} else {
  fs.writeFileSync(path.join(qaDir, 'server.log'), serverLog);
  browserFailed = 2;
  browserJson = '{"suites":[],"error":"Server could not start"}';
}

server.kill('SIGTERM');
await new Promise(resolve => setTimeout(resolve, 200));
fs.writeFileSync(path.join(qaDir, 'server.log'), serverLog);

const passed = nodePassed + browserPassed;
const failed = nodeFailed + browserFailed;
const skipped = nodeSkipped + browserSkipped;
const critical = failed > 0 ? 1 : 0;
const report = `# SWIM ANALYTICS – QA TEST REPORT

- **Testdato:** ${new Date().toISOString()}
- **Git-commit:** ${commit || 'ukendt'}
- **Testmiljø:** Node.js ${process.version}, temp-mappe ${dataDir}, Chromium, Playwright WebKit
- **Beståede:** ${passed}
- **Fejlede:** ${failed}
- **Ikke gennemførte:** ${skipped}
- **Kritiske:** ${critical}

## Status

${failed ? 'Der blev identificeret fejl. Se detaljer i JSON-, test- og serverlogs.' : 'Ingen registrerede testfejl i den gennemførte QA-kørsel.'}

## Fejlklassifikation

- **Kritisk:** API- eller loginfejl, privatdatabrud eller test, der viser adgang til andres data.
- **Høj:** Træner- eller svømmerworkflows, lagring og videoafspilning.
- **Mellem:** Begrænsede UI-, navigation- eller sammenligningsfejl.
- **Lav:** Kosmetiske eller ikke-blokerende UI-afvigelser.

## Screenshots og logs

- Screenshots ved fejl: \`qa-results/test-results/\`
- Playwright-resultat: \`qa-results/playwright.json\`
- Browserlog: \`qa-results/playwright.log\`
- Serverlog: \`qa-results/server.log\`
- Node.js JSON-resultat: \`qa-results/node-tests.json\`

## Manuel Safari/iPhone-verifikation

Fysisk Safari og iPhone afprøvning kræver manuel kørsel på macOS/iOS. WebKit i CI dækker Safari-lignende kompatibilitet, men kan ikke attestere fysiske WebKit-/iOS-codecs eller touchhardware.
`;
fs.writeFileSync(path.join(qaDir, 'SWIM_ANALYTICS_QA_REPORT.md'), report);
fs.writeFileSync(path.join(qaDir, 'summary.json'), JSON.stringify({
  date: new Date().toISOString(), commit, passed, failed, skipped, dataDir, browserJson: Boolean(browserJson)
}, null, 2));

console.log(report);
const tempRoot = fs.realpathSync(os.tmpdir());
const resolvedDataDir = fs.realpathSync(dataDir);
if (resolvedDataDir.startsWith(tempRoot + path.sep)
  && !resolvedDataDir.startsWith(path.resolve('/var/data') + path.sep)
  && resolvedDataDir !== path.resolve('/var/data')) {
  fs.rmSync(resolvedDataDir, {recursive: true, force: true});
} else {
  throw new Error('Refusing to remove QA data outside the isolated temporary directory.');
}
process.exitCode = failed > 0 || !healthy || !nodeCountsComplete || nodeResult.status !== 0 ? 1 : 0;
