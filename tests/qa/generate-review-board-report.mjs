import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const resultsDir = path.join(root, 'qa-results');
const personaDir = path.join(resultsDir, 'review-board', 'personas');
const screenshotDir = path.join(resultsDir, 'screenshots');
fs.mkdirSync(personaDir, {recursive: true});
fs.rmSync(screenshotDir, {recursive: true, force: true});
fs.mkdirSync(screenshotDir, {recursive: true});

function readJson(filename) {
  try {
    return JSON.parse(fs.readFileSync(path.join(resultsDir, filename), 'utf8'));
  } catch {
    return null;
  }
}

function readText(filename) {
  try {
    return fs.readFileSync(path.join(resultsDir, filename), 'utf8');
  } catch {
    return '';
  }
}

const personas = [
  {
    name: 'Ung konkurrencesvømmer',
    purpose: 'Navigation, videoarkiv, egne analyser, forståelig feedback og mobiloplevelse.',
    browser: [
      'swimmer dashboard exposes a home page and five personal sections',
      'portal and swimmer dashboard fit required screen widths',
      'trainer workflow saves an analysis and swimmers see correct analysis statuses'
    ],
    node: ['swimmer read status transitions, archive and reopen are enforced by server'],
    limits: ['feedbackens kvalitet vurderet af unge brugere', 'fysisk telefonbetjening og faktisk upload fra svømmerprofil']
  },
  {
    name: 'Elitesvømmer',
    purpose: 'Svømmedata, målinger, historisk udvikling, sammenligning og teknisk feedback.',
    browser: ['trainer workflow saves an analysis and swimmers see correct analysis statuses'],
    node: [
      'structured feedback is optional and missing feedback remains readable',
      'server-backed comparison accepts two analyses from same swimmer and rejects mixed swimmers'
    ],
    limits: ['målenøjagtighed mod ground truth', 'langvarig udvikling over flere reelle analyseperioder']
  },
  {
    name: 'Klubtræner',
    purpose: 'Seks-trinsworkflow, effektivitet, svømmedata, stilbilleder og lagring.',
    browser: ['trainer workflow saves an analysis and swimmers see correct analysis statuses'],
    node: [
      'approved trainer can save and reopen an analysis',
      'frame completion resets all frame-specific fields'
    ],
    limits: ['individuel redigering af eksisterende stilbilleder', 'separate nulstillinger gennem browseren', 'gentagen analyse-lagring']
  },
  {
    name: 'Landstræner',
    purpose: 'Målenøjagtighed, reproducerbarhed, startanalyse, breakout, vendinger og teknisk kvalitet.',
    browser: ['trainer workflow saves an analysis and swimmers see correct analysis statuses'],
    node: [
      'rotation settings are isolated per analysis and reject invalid values',
      'server-backed comparison accepts two analyses from same swimmer and rejects mixed swimmers'
    ],
    limits: ['start/breakout/vendingers præcision mod ground truth', 'reproducerbarhed ved gentagen analyse af samme klip']
  },
  {
    name: 'Talentspejder',
    purpose: 'Historiske analyser, dokumenteret udvikling, sammenlignelige målinger og risiko for fejlslutninger.',
    browser: ['trainer workflow saves an analysis and swimmers see correct analysis statuses'],
    node: [
      'server-backed comparison accepts two analyses from same swimmer and rejects mixed swimmers',
      'comparison UI preserves independent image adjustments and displays feedback and measurements'
    ],
    limits: ['longitudinel udvikling baseret på flere browseroprettede analyser', 'risiko for fejlslutninger vurderet af mennesker']
  },
  {
    name: 'Frivillig klubhjælper',
    purpose: 'Brugervenlighed, instruktioner, navigation, fejlmeddelelser og adgangsbegrænsninger.',
    browser: [
      'portal uses the club brand and only shows trainer invitation for trainers',
      'pending trainer registration cannot enter the approved trainer workflow'
    ],
    node: [
      'API errors intended for users are translated or never expose technical internals',
      'isolated API security: swimmers and pending trainers are restricted'
    ],
    limits: ['hjælp-/fejltekster gennem komplette opgaver med nye brugere', 'skærmlæser- og tastaturtest']
  },
  {
    name: 'Forælder',
    purpose: 'Privatliv, beskyttelse af mindreårige, videoadgang, konstruktiv feedback og tryghed.',
    browser: [
      'swimmer dashboard exposes a home page and five personal sections',
      'trainer workflow saves an analysis and swimmers see correct analysis statuses'
    ],
    node: [
      'swimmer can upload and reopen only own video',
      'swimmer cannot open or archive another swimmer analysis',
      'isolated API security: swimmers and pending trainers are restricted'
    ],
    limits: ['forældresamtykke eller særskilt forældreadgang findes ikke i testforløbet', 'ingen reelle mindreårige eller persondata bruges']
  },
  {
    name: 'Holdleder',
    purpose: 'Brugeroprettelse, godkendelser, holdtilknytning, roller og administration.',
    browser: ['pending trainer registration cannot enter the approved trainer workflow'],
    node: [
      'bootstrap approves first trainer and trainer can approve other trainers',
      'swimmer registration, login and duplicate username'
    ],
    limits: ['holdleder-/administratorrolle findes ikke i den aktuelle rolleformular', 'administration via browser i godkendt trænerrolle']
  },
  {
    name: 'Softwareudvikler',
    purpose: 'Stabilitet, dataintegritet, adgangskontrol, API-sikkerhed, fejlhåndtering og testdækning.',
    browser: ['trainer workflow saves an analysis and swimmers see correct analysis statuses'],
    node: [
      'isolated API security: unauthenticated protected routes are denied',
      'migration preserves UUID links and creates a backup only on migration',
      'analysis edit route preserves identity and uses optimistic versioning'
    ],
    limits: ['samtidige sessioner og kapacitet', 'fejlet/gentagen lagring gennem browseren', 'ekstern API- og produktionsmiljøintegration']
  },
  {
    name: 'UX-specialist',
    purpose: 'Visuelt design, responsivt layout, navigation, tilgængelighed og ensartet brugeroplevelse.',
    browser: [
      'portal uses the club brand and only shows trainer invitation for trainers',
      'portal and swimmer dashboard fit required screen widths',
      'trainer workflow saves an analysis and swimmers see correct analysis statuses'
    ],
    node: [
      'mobile and touch requirements are represented in the frontend',
      'portal and app expose the requested role, login and upload experience'
    ],
    limits: ['trænerens analyseworkflow ved alle fire viewportbredder', 'automatisk WCAG-/skærmlæserverifikation', 'før/efter-skyderens browserinteraktion']
  }
];

const playwright = readJson('playwright.json');
const browserTests = [];
const projects = new Set();
const browserRunErrors = Array.isArray(playwright?.errors) ? playwright.errors : [];
function visit(suite) {
  for (const spec of suite?.specs || []) {
    for (const test of spec.tests || []) {
      const result = test.results?.at(-1);
      const environmentFailure = (result?.errors || []).some(error =>
        /browserType\.launch|Executable doesn't exist|Host system is missing dependencies/i.test(error.message || '')
      );
      const status = result?.status === 'passed' && test.status !== 'flaky' ? 'Bestået'
        : environmentFailure ? 'Miljøfejl'
        : ['failed', 'timedOut', 'interrupted'].includes(result?.status) || test.status === 'flaky' ? 'Fejlet'
          : result?.status === 'skipped' ? 'Sprunget over' : 'Ikke gennemført';
      if (test.projectName) projects.add(test.projectName);
      browserTests.push({
        name: spec.title,
        project: test.projectName || 'ukendt',
        status,
        environmentFailure,
        errors: result?.errors || [],
        attachments: result?.attachments || []
      });
    }
  }
  for (const child of suite?.suites || []) visit(child);
}
if (Array.isArray(playwright?.suites)) {
  for (const suite of playwright.suites) visit(suite);
}

let screenshotCount = 0;
function safeFilename(value) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'screenshot';
}
for (const test of browserTests) {
  test.attachments = test.attachments.map((attachment, index) => {
    if (attachment.contentType !== 'image/png' || typeof attachment.body !== 'string') return attachment;
    const filename = [
      safeFilename(test.project),
      safeFilename(test.name),
      safeFilename(path.basename(attachment.name, '.png')),
      index + 1
    ].join('-') + '.png';
    const image = Buffer.from(attachment.body, 'base64');
    if (image.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a') {
      throw new Error(`Screenshot attachment is not a PNG: ${attachment.name}`);
    }
    fs.writeFileSync(path.join(screenshotDir, filename), image);
    screenshotCount += 1;
    return {...attachment, path: `screenshots/${filename}`};
  });
}

const nodeLog = readText('node-tests.json');
const nodeTests = [];
for (const line of nodeLog.split(/\r?\n/)) {
  const match = line.match(/^\s*([✔✖])\s+(.+?)(?:\s+\(\d+(?:\.\d+)?(?:ms|s)\))?\s*$/u);
  if (match) nodeTests.push({name: match[2], status: match[1] === '✔' ? 'Bestået' : 'Fejlet'});
}
const nodeCounts = Object.fromEntries(
  ['tests', 'pass', 'fail', 'cancelled', 'skipped', 'todo'].map(name => {
    const match = nodeLog.match(new RegExp(`^ℹ ${name} (\\d+)$`, 'm'));
    return [name, match ? Number(match[1]) : null];
  })
);

const browserByTitle = title => browserTests.filter(test => test.name === title);
const nodeByTitle = title => nodeTests.filter(test => test.name.includes(title));
const failures = [
  ...browserTests.filter(test => test.status === 'Fejlet').map(test => `${test.name} (${test.project})`),
  ...nodeTests.filter(test => test.status === 'Fejlet').map(test => test.name)
];
const incompleteBrowser = browserTests.filter(test => ['Ikke gennemført', 'Sprunget over', 'Miljøfejl'].includes(test.status));
const nodeComplete = nodeCounts.tests !== null
  && nodeCounts.tests === nodeCounts.pass + nodeCounts.fail + nodeCounts.cancelled + nodeCounts.skipped + nodeCounts.todo;
const browserComplete = browserTests.length > 0
  && projects.has('chromium') && projects.has('webkit')
  && incompleteBrowser.length === 0 && browserRunErrors.length === 0;
const missingEvidence = personas.flatMap(persona => [
  ...persona.browser.filter(title => {
    const matches = browserByTitle(title);
    return !matches.some(test => ['chromium', 'webkit'].includes(test.project))
      || !['chromium', 'webkit'].every(project => matches.some(test => test.project === project));
  }).map(title => `Browser: ${title} (Chromium + WebKit)`),
  ...persona.node.filter(title => !nodeByTitle(title).length).map(title => `Node-test: ${title}`)
]);
const nodeIncomplete = nodeCounts.cancelled === null
  ? null
  : nodeCounts.cancelled + nodeCounts.skipped + nodeCounts.todo;
const qaOutcome = process.env.QA_OUTCOME || 'not-reported';
const browserOutcome = process.env.BROWSER_OUTCOME || 'not-reported';
const generatedAt = new Date().toISOString();
const git = spawnSync('git', ['rev-parse', '--short', 'HEAD'], {cwd: root, encoding: 'utf8'});
const commit = git.status === 0 ? git.stdout.trim() : 'ukendt';

function getEvidence(title, kind) {
  const matches = kind === 'browser' ? browserByTitle(title) : nodeByTitle(title);
  return matches.map(test => ({...test, kind}));
}

function failureDetail(test) {
  if (!Array.isArray(test.errors)) return 'Se Node-testloggen for fejldetaljer.';
  const message = String(test.errors[0]?.message || '').replace(/\u001b\[[0-9;]*m/g, '');
  const expected = message.match(/Expected substring:\s*"([^"]+)"/)?.[1];
  const actualText = message.match(/Received string:\s*"([^"]*)"/)?.[1] || '';
  const actual = actualText.match(/Status: (?:NY|Set|Arkiveret)/)?.[0];
  return expected
    ? `Forventet \`${expected}\`${actual ? `, modtaget \`${actual}\`` : ''}. Se Playwright-resultatet for reproduktion.`
    : 'Se Playwright-resultatet for fejldetaljer og reproduktion.';
}

const personaLinks = [];
for (const [index, persona] of personas.entries()) {
  const id = String(index + 1).padStart(2, '0');
  const evidence = [
    ...persona.browser.flatMap(title => getEvidence(title, 'browser')),
    ...persona.node.flatMap(title => getEvidence(title, 'node'))
  ];
  const notRun = [
    ...persona.browser.filter(title => !browserByTitle(title).length).map(title => `Browser: ${title}`),
    ...persona.node.filter(title => !nodeByTitle(title).length).map(title => `Node-test: ${title}`)
  ];
  const confirmedFailures = evidence.filter(test => test.status === 'Fejlet');
  const screenshots = evidence.flatMap(test => test.kind === 'browser'
    ? test.attachments.filter(file => file.contentType === 'image/png')
    : []);
  const filename = `agent-${id}.md`;
  personaLinks.push(`- [${id}. ${persona.name}](review-board/personas/${filename})`);

  const lines = [
    `# Perspektiv ${id}: ${persona.name}`,
    '',
    '> Simuleret perspektiv baseret på automatiserede testresultater. Dette er ikke en uafhængig AI-agent eller en menneskelig brugerundersøgelse.',
    '',
    '## 1. Perspektiv og testformål',
    '',
    persona.purpose,
    '',
    '## 2. Relevante testforløb',
    '',
    ...(evidence.length
      ? evidence.map(test => `- ${test.kind === 'browser' ? 'Browserhandling' : 'Node-test (ikke browser)'}: \`${test.name}\` — **${test.status}**${test.kind === 'browser' ? ` (${test.project})` : ''}.`)
      : ['Ingen tilknyttede tests kunne bekræftes i resultatfilerne.']),
    '',
    '## 3. Dokumenterede observationer',
    '',
    ...(evidence.some(test => test.status === 'Bestået')
      ? evidence.filter(test => test.status === 'Bestået').map(test => `- \`${test.name}\` blev registreret bestået${test.kind === 'browser' ? ` i ${test.project}` : ''}; det bekræfter kun testens konkrete assertions.`)
      : ['Ingen beståede, relevante tests er dokumenteret.']),
    '',
    '## 4. Bekræftede fejl',
    '',
    ...(confirmedFailures.length
      ? confirmedFailures.map(test => `- **Høj — bekræftet testfejl:** \`${test.name}\` (${test.kind}${test.project ? `, ${test.project}` : ''}). ${failureDetail(test)}`)
      : ['Ingen bekræftede fejl i de tilknyttede testresultater. Manglende testdækning er ikke en bekræftet fejl.']),
    ...(evidence.some(test => test.status === 'Miljøfejl')
      ? ['', '### Miljøfejl', ...evidence.filter(test => test.status === 'Miljøfejl').map(test => `- \`${test.name}\` (${test.project}): browsermiljøet forhindrede testen i at køre.`)]
      : []),
    '',
    '## 5. Brugeroplevelsesproblemer',
    '',
    'Ingen yderligere UX-problemer er konkluderet ud over eksplicit fejlede assertions. Automatiserede tests kan ikke erstatte observationer fra virkelige brugere.',
    '',
    '## 6. Forslag til forbedringer',
    '',
    `- **Mellem — hypotese, ikke bekræftet fejl:** udvid målrettede tests for perspektivets fokus (${persona.purpose.toLowerCase()}) og fastlæg målbare forventninger før en ændring vurderes.`,
    '',
    '## 7. Prioritering',
    '',
    confirmedFailures.length
      ? 'Bekræftede fejl: Høj. Hypotetiske forbedringsforslag: Mellem.'
      : 'Ingen bekræftede fejl. Hypotetiske forbedringsforslag: Mellem; efterprøv før de behandles som produktproblemer.',
    '',
    '## 8. Henvisninger til resultater og skærmbilleder',
    '',
    '- [Playwright JSON](../../playwright.json), [Node-tests](../../node-tests.json), [QA-log](../../qa-run.log).',
    ...(screenshots.length
      ? screenshots.map(file => `- Screenshot, ${file.name}: [${file.path}](../../${file.path}).`)
      : ['- Ingen relevante screenshots blev registreret for dette perspektiv.']),
    '',
    '### Ikke evalueret af de tilknyttede forløb',
    ...persona.limits.map(item => `- ${item}.`),
    ...(notRun.length ? ['', '### Ikke gennemført eller ikke fundet', ...notRun.map(name => `- ${name}`)] : []),
    ''
  ];
  fs.writeFileSync(path.join(personaDir, filename), lines.join('\n'));
}

const status = failures.length ? 'FEJLET'
  : qaOutcome !== 'success' || browserOutcome !== 'success' || !nodeComplete || !browserComplete || nodeIncomplete !== 0 || missingEvidence.length > 0
    ? 'IKKE FULDT GENNEMFØRT'
    : 'BESTÅET';
const browserPassed = browserTests.filter(test => test.status === 'Bestået').length;
const browserFailed = browserTests.filter(test => test.status === 'Fejlet').length;
const recommendations = [
  ['Høj', 'Mål målingers præcision og reproducerbarhed med ground-truth-klip; de syntetiske browserforløb bekræfter ikke målenøjagtighed.'],
  ['Mellem', 'Tilføj browserforløb for separat nulstilling af tag/løbshændelser, fejlet/gentagen lagring og samtidige sessioner.'],
  ['Mellem', 'Udvid browserkontrol af tværgående brugertilgange og godkendelsesflow på både Chromium og WebKit.'],
  ['Lav', 'Indsaml menneskelig UX-/tilgængelighedsfeedback og fysisk iOS/Safari-videoafspilning; WebKit CI er ikke en fysisk enhedstest.']
];
const report = [
  '# SWIM ANALYTICS 1.0 Beta: Expert Review Report',
  '',
  `- **Samlet resultat:** ${status}`,
  `- **Genereret:** ${generatedAt}`,
  `- **Commit:** \`${commit}\``,
  `- **Node.js:** ${process.version}`,
  `- **Browserprojekter fundet:** ${[...projects].sort().join(', ') || 'ingen'}`,
  '- **Isolering:** GitHub Actions runner-tempdatamappe og QA-runnerens unikke OS-tempmappe; ingen /var/data, produktionsdatabase, produktions-API eller produktionslager bruges.',
  '- **Testdata:** eksisterende syntetiske FFmpeg-testvideoer (oprindelse dokumenteret i `TESTRAPPORT.md`) og fiktive profiler/feedback.',
  '- **Uafhængige AI-agenter:** ingen. De ti rapporter er simulerede perspektiver baseret på testresultater; anbefalinger er markeret som hypoteser.',
  '',
  '## 1. Resumé',
  '',
  status === 'BESTÅET'
    ? 'Alle påkrævede automatiserede checks blev gennemført uden testfejl. Dette er ikke en produktionsgodkendelse eller dokumentation for funktioner uden dækkende assertions.'
    : 'Kørslen er fejlet eller ufuldstændig. Kun eksplicit udførte checks tælles; ukendte, manglende eller ikke gennemførte tests tælles aldrig som bestået.',
  '',
  '## 2. Testmiljø og testversion',
  '',
  '- Workflowen bruger Playwright-container v1.66.1, Node.js 22, lokal loopback-server og runner-tempdata.',
  `- Workflowstatus: QA \`${qaOutcome}\`; browserforberedelse \`${browserOutcome}\`.`,
  '- Browserne kontrolleres mod den låste Playwright-version; browserdownloads i testjobbet undgås.',
  '',
  '## 3. Gennemførte testforløb',
  '',
  ...(browserTests.length
    ? browserTests.map(test => `- ${test.status}: \`${test.name}\` (${test.project}).`)
    : ['- Ingen Playwright-tests kunne bekræftes i resultatfilen.']),
  ...nodeTests.map(test => `- Node-test, ikke browser: ${test.status}: \`${test.name}\`.`),
  '',
  '## 4. Beståede tests',
  '',
  `- Playwright: ${browserPassed}.`,
  `- Node: ${nodeCounts.pass ?? 'ukendt'} beståede af ${nodeCounts.tests ?? 'ukendt'} registrerede.`,
  '',
  '## 5. Fejlede tests',
  '',
  ...(failures.length
    ? [...browserTests.filter(test => test.status === 'Fejlet').map(test => `- **Høj:** \`${test.name}\` (${test.project}). ${failureDetail(test)}`),
      ...nodeTests.filter(test => test.status === 'Fejlet').map(test => `- **Høj:** \`${test.name}\`. ${failureDetail({...test, kind: 'node'})}`)]
    : ['Ingen bekræftede testfejl.']),
  '',
  '## 6. Tests, der ikke kunne gennemføres',
  '',
  `- Browser: ${incompleteBrowser.length}; manglende projekter: ${['chromium', 'webkit'].filter(name => !projects.has(name)).join(', ') || 'ingen'}.`,
  `- Node: ${nodeIncomplete ?? 'ukendt (resultatfil eller optælling mangler)'}.`,
  ...(missingEvidence.length ? [`- Forventet perspektivevidens mangler: ${missingEvidence.length}.`, ...missingEvidence.map(item => `  - ${item}`)] : ['- Alle foruddefinerede evidensscenarier er fundet.']),
  '- Fysisk iPhone/Safari, rigtige svømmerdata, ground-truth-måling og produktionslignende tjenester var ikke del af denne test.',
  '- Browseren tester ikke svømmerens videoupload, separate tag-/løbshændelsesnulstillinger, individuel stilbilledredigering, før/efter-skyder, fejlet/gentagen lagring, genindlæsning midt i analyse eller samtidige sessioner.',
  '- Responsive pixelkontrol ved 320/375/768/1440 px dækker portal og svømmerdashboard. Trænerens fulde analyseworkflow gennemføres i standard desktopstørrelse, ikke ved alle fire bredder.',
  '',
  '## 7. De ti perspektivers vurderinger',
  '',
  ...personaLinks,
  '',
  '## 8. Fælles konklusioner',
  '',
  '- Browserforløb dækker login, trænerworkflow, upload/afspilning af testvideo, stilbilleder, sammenligning, lagring og svømmerens feedback/status.',
  '- API-/Node-tests dækker dele af ejerskab og roller, men er ikke browserbaserede brugersimulationer.',
  '- Områder uden eksplicit beståede assertions er ikke verificeret, selv om appen viser tilhørende kontroller.',
  '',
  '## 9. Uenigheder',
  '',
  'Ingen uafhængige ekspertvurderinger blev foretaget; derfor rapporteres ingen kunstige faglige uenigheder. Perspektiverne deler samme evidens, og anbefalingerne er hypotetiske.',
  '',
  '## 10. Prioriterede anbefalinger',
  '',
  ...recommendations.map(([priority, text]) => `- **${priority} — hypotese:** ${text}`),
  '',
  '## Artifact-indhold',
  '',
  '- Individuelle perspektivrapporter: `review-board/personas/`.',
  `- Playwright screenshots: \`screenshots/\` (${screenshotCount} PNG-filer).`,
  '- Playwright-råresultater: `playwright.json`.',
  '- Browserresultater: `playwright.json`; Node-resultater: `node-tests.json`.',
  '- Test-, server- og browserlogs ligger under `qa-results/`.',
  '- Tests uden resultat markeres ikke som bestået.',
  ''
].join('\n');

fs.writeFileSync(path.join(resultsDir, 'SWIM_ANALYTICS_BETA_EXPERT_REVIEW_REPORT.md'), report);
fs.writeFileSync(path.join(resultsDir, 'review-board', 'summary.json'), JSON.stringify({
  status, generatedAt, commit, qaOutcome, browserOutcome,
  browser: {passed: browserPassed, failed: browserFailed, incomplete: incompleteBrowser.length, projects: [...projects].sort()},
  node: nodeCounts,
  personaCount: personas.length,
  screenshotCount,
  missingEvidence,
  confirmedFailures: failures
}, null, 2));
console.log(`Expert review report: ${status}`);
