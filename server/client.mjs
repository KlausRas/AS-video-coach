// SWIM ANALYTICS v0.9.11
// Client for the authenticated local backend.

if (location.pathname === '/app') {
  const $ = id => document.getElementById(id);

  let me = null;
  let videoId = null;
  let swimmers = [];
  let archiveVideos = [];
  let savedAnalyses = [];
  let loadedUrl = null;
  let activeSwimmerRef = null;
  let trainerDevelopmentPanel = null;
  let trainerWorkflowStep = 1;
  let cameraStream = null;
  let cameraRecorder = null;
  let cameraChunks = [];
  let cameraRecordedFile = null;
  let editingAnalysisRef = null;
  let editingBaseVersion = 0;
  const completedTrainerSteps = new Set();

  window.asSelectedVideoId = () => videoId;

  const say = message => {
    $('syncStatus').textContent = message;
  };

  async function api(route, options = {}) {
    const csrfMatch = /(?:^|;\s*)as_csrf=([^;]+)/.exec(document.cookie);
    const csrf = csrfMatch ? decodeURIComponent(csrfMatch[1]) : '';
    const method = String(options.method || 'GET').toUpperCase();
    const headers = new Headers(options.headers || {});
    if (!['GET', 'HEAD', 'OPTIONS'].includes(method) && csrf) {
      headers.set('X-CSRF-Token', csrf);
    }
    const response = await fetch(route, {
      credentials: 'same-origin',
      ...options,
      method,
      headers
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(data.error || 'Serverfejl');
    }

    return data;
  }

  function formatDate(value) {
    if (!value) return 'Ukendt dato';

    const date = new Date(value);

    return Number.isNaN(date.getTime())
      ? 'Ukendt dato'
      : date.toLocaleString('da-DK');
  }

  function createElement(tag, text, className) {
    const element = document.createElement(tag);

    if (text !== undefined) {
      element.textContent = text;
    }

    if (className) {
      element.className = className;
    }

    return element;
  }

  const personSelect = $('person');

  function currentSwimmerName() {
    return swimmers.find(swimmer => swimmer.ref === activeSwimmerRef)?.name
      || swimmers.find(swimmer => swimmer.ref === personSelect.value)?.name
      || 'Ingen svømmer valgt';
  }

  function updateTrainerProgress() {
    const nav = $('trainerProgress');
    if (!nav) return;
    nav.querySelectorAll('[data-step]').forEach(button => {
      const step = Number(button.dataset.step);
      button.classList.toggle('completed', completedTrainerSteps.has(step));
      if (step === trainerWorkflowStep) {
        button.setAttribute('aria-current', 'step');
      } else {
        button.removeAttribute('aria-current');
      }
    });
  }

  function showTrainerStudio() {
    if ((window.asLatestAnalysis?.() || window.asHasUnsavedWork?.())
      && !confirm('Der er analysearbejde, der ikke er gemt. Vend tilbage til startskærmen alligevel?')) {
      return false;
    }

    activeSwimmerRef = null;
    videoId = null;
    window.asResetAfterSave?.();
    if ($('person')) $('person').value = '';
    if ($('switchSwimmer')) $('switchSwimmer').hidden = true;
    if ($('swimmerStatusLine')) $('swimmerStatusLine').hidden = true;
    persistTrainerWorkflowState();
    const video = $('video');
    video?.pause();
    video?.removeAttribute('src');
    video?.load();

    const ids = [
      'accountPanel', 'videoChoiceSection', 'uploadSection',
      'videoSection', 'drawSection', 'measureSection',
      'saveStep', 'trainerArchiveSection', 'trainerAnalysisCompare',
      'legacyAnalysisCompare', 'swimmerDevelopmentPanel', 'quickAnalysisMode',
      'testStatusSection'
    ];
    for (const id of ids) {
      const element = $(id);
      if (element) element.hidden = true;
    }
    $('trainerProgress').hidden = true;
    $('trainerFloatingNav').hidden = true;
    $('trainerStudioSelection').hidden = false;
    document.body.classList.remove(
      'sa-trainer-step-1', 'sa-trainer-step-2', 'sa-trainer-step-3',
      'sa-trainer-step-4', 'sa-trainer-step-5', 'sa-trainer-step-6'
    );
    document.body.classList.add('sa-trainer', 'sa-trainer-studio');
    if ($('personalHeading')) $('personalHeading').textContent = 'Trænerens arbejdsområde';
    if (location.hash !== '#studio') history.pushState({trainerStudio: true}, '', '#studio');
    say('Vælg Coach Studio eller se AI Studio.');
    return true;
  }

  function renderSaveSummary() {
    const host = $('saveSummary');
    if (!host) return;
    const swimmer = swimmers.find(item => item.ref === activeSwimmerRef);
    const video = archiveVideos.find(item => item.ref === videoId);
    const analysis = window.asLatestAnalysis?.();
    const metrics = analysis?.metrics;
    const strokes = Array.isArray(analysis?.strokes) ? analysis.strokes : [];
    const events = Array.isArray(analysis?.events) ? analysis.events : [];
    const tagCount = strokes.length;
    const averageTagFrequency = tagCount >= 2
      ? (tagCount - 1) * 60 / (strokes[tagCount - 1] - strokes[0])
      : null;
    const fields = [
      ['Svømmer', swimmer?.name || personSelect.options[personSelect.selectedIndex]?.text || 'Ikke valgt'],
      ['Hold', swimmer?.team || 'Ikke angivet'],
      ['Video', video?.title || 'Ikke valgt'],
      ['Videodato', video ? formatDate(video.createdAt) : 'Ikke angivet'],
      ['Tag', tagCount ? `${tagCount} registreringer` : 'Ingen tag'],
      ['Tagfrekvens', metrics?.rate !== undefined
        ? `${metrics.rate.toFixed(2)} cyklusser/min`
        : averageTagFrequency !== null && Number.isFinite(averageTagFrequency)
          ? `${averageTagFrequency.toFixed(2)} cyklusser/min`
          : 'Ikke målt'],
      ['Taglængde', metrics?.length !== null && metrics?.length !== undefined
        ? `${metrics.length.toFixed(2)} m/cyklus` : 'Ikke målt'],
      ['Hastighed', metrics?.speed !== null && metrics?.speed !== undefined
        ? `${metrics.speed.toFixed(2)} m/s` : 'Ikke målt'],
      ['Start', events.find(event => event.type === 'start') ? `${events.find(event => event.type === 'start').t.toFixed(2)} s` : 'Ikke registreret'],
      ['Breakout', events.find(event => event.type === 'breakout') ? `${events.find(event => event.type === 'breakout').t.toFixed(2)} s` : 'Ikke registreret'],
      ['Vendinger', events.filter(event => event.type === 'turn').map(event => `${event.t.toFixed(2)} s`).join(', ') || 'Ingen'],
      ['Indslag', events.find(event => event.type === 'finish') ? `${events.find(event => event.type === 'finish').t.toFixed(2)} s` : 'Ikke registreret'],
      ['Markeringer', String((analysis?.frames || []).reduce((sum, frame) => sum + (frame.marks?.length || 0), 0))],
      ['Stilbilleder', String(analysis?.frames?.length || 0)],
      ['Sammenligninger', String(analysis?.comparisons?.length || 0)],
      ['Samlet trænerbemærkning', analysis?.overallComment || 'Ingen samlet kommentar']
    ];
    const dl = document.createElement('dl');
    for (const [label, value] of fields) {
      dl.append(createElement('dt', label), createElement('dd', value));
    }
    host.replaceChildren(dl);
    if (Array.isArray(analysis?.frames)) {
      const heading = createElement('h3', 'Stilbilleder');
      host.append(heading);
      const grid = createElement('div', undefined, 'analysis-card-grid');
      analysis.frames.forEach((frame, index) => {
        const card = createElement('article', undefined, 'analysis-card');
        if (frame.image) {
          const image = document.createElement('img');
          image.src = frame.image;
          image.alt = `Stilbillede ${index + 1}`;
          card.append(image);
        }
        const body = createElement('div', undefined, 'analysis-card-body');
        body.append(
          createElement('h4', `Stilbillede ${index + 1}${frame.time !== null ? ` · ${Number(frame.time).toFixed(2)} s` : ''}`),
          createElement('p', frame.comment || 'Ingen individuel kommentar'),
          createElement('p', `Markeringer: ${frame.marks?.length || 0} · Vinkelmålinger: ${(frame.marks || []).filter(mark => mark.kind === 'angle').length}`)
        );
        card.append(body);
        grid.append(card);
      });
      host.append(grid);
    }
    if (Array.isArray(analysis?.comparisons) && analysis.comparisons.length) {
      host.append(createElement('h3', 'Sammenligninger'));
      const grid = createElement('div', undefined, 'analysis-card-grid');
      analysis.comparisons.forEach((comparison, index) => {
        const card = createElement('article', undefined, 'analysis-card');
        const body = createElement('div', undefined, 'analysis-card-body');
        const images = createElement('div', undefined, 'compare-images');
        if (comparison.beforeImage) {
          const before = document.createElement('img');
          before.src = comparison.beforeImage;
          before.alt = `Første billede til sammenligning ${index + 1}`;
          images.append(before);
        }
        if (comparison.afterImage) {
          const after = document.createElement('img');
          after.src = comparison.afterImage;
          after.alt = `Andet billede til sammenligning ${index + 1}`;
          images.append(after);
        }
        if (images.children.length) card.append(images);
        body.append(
          createElement('h4', `Sammenligning ${index + 1}`),
          createElement('p', comparison.comment || 'Ingen sammenligningskommentar')
        );
        card.append(body);
        grid.append(card);
      });
      host.append(grid);
    }
  }

  function trainerWorkflowStorageKey() {
    return `as-trainer-workflow:${me.ref}`;
  }

  function persistTrainerWorkflowState() {
    if (me?.role !== 'trainer' || !me.approved) return;
    try {
      localStorage.setItem(trainerWorkflowStorageKey(), JSON.stringify({
        swimmerRef: activeSwimmerRef,
        videoRef: videoId,
        step: trainerWorkflowStep,
        completedSteps: [...completedTrainerSteps]
      }));
    } catch (error) {
      say('Navigationsstatus kunne ikke gemmes: ' + error.message);
    }
  }

  function readTrainerWorkflowState() {
    const hashStep = Number(location.hash.match(/step-(\d+)/)?.[1]);
    const fallback = {
      swimmerRef: null,
      videoRef: null,
      step: Number.isInteger(hashStep) && hashStep >= 1 && hashStep <= 6 ? hashStep : 1,
      completedSteps: []
    };
    try {
      const stored = localStorage.getItem(trainerWorkflowStorageKey());
      if (!stored) return fallback;
      const state = JSON.parse(stored);
      if (!state || typeof state !== 'object') throw new Error('Ugyldigt format');
      return {
        swimmerRef: typeof state.swimmerRef === 'string' ? state.swimmerRef : null,
        videoRef: typeof state.videoRef === 'string' ? state.videoRef : null,
        step: Number.isInteger(state.step) && state.step >= 1 && state.step <= 6
          ? state.step : fallback.step,
        completedSteps: Array.isArray(state.completedSteps)
          ? state.completedSteps.filter(step => Number.isInteger(step) && step >= 1 && step <= 6)
          : []
      };
    } catch (error) {
      say('Gemt navigationsstatus kunne ikke læses: ' + error.message);
      return fallback;
    }
  }

  function showTrainerStep(step, pushHistory = true) {
    if (!me || me.role !== 'trainer' || !me.approved) return;
    if (!Number.isInteger(step) || step < 1 || step > 6) step = 1;
    if (step > 1 && !activeSwimmerRef) step = 1;
    if (step > 2 && !videoId) step = 2;
    if (step === 6) completedTrainerSteps.add(5);

    trainerWorkflowStep = step;
    $('trainerStudioSelection').hidden = true;
    $('trainerProgress').hidden = false;
    $('quickAnalysisMode').hidden = false;
    $('testStatusSection').hidden = false;
    document.body.classList.remove('sa-trainer-studio');
    document.body.classList.add('sa-trainer', `sa-trainer-step-${step}`);
    for (let index = 1; index <= 6; index++) {
      if (index !== step) document.body.classList.remove(`sa-trainer-step-${index}`);
    }
    const floating = $('trainerFloatingNav');
    if (floating) {
      floating.hidden = false;
      const next = $('trainerFloatingNavNext');
      const back = $('trainerFloatingNavBack');
      const labels = {
        1: 'Vælg svømmer',
        2: 'Gem og gå videre til svømmedata',
        3: 'Gem og gå videre til stilbilleder',
        4: 'Gem og gå videre til sammenligning',
        5: 'Gennemse samlet analyse',
        6: 'Gem og afslut analyse'
      };
      if (next) next.textContent = labels[step];
      if (back) {
        back.hidden = false;
        back.textContent = step === 1 ? 'Til startskærmen' : 'Tilbage';
      }
    }
    const ids = [
      'accountPanel', 'videoChoiceSection', 'uploadSection',
      'videoSection', 'drawSection', 'measureSection',
      'saveStep', 'trainerArchiveSection', 'trainerAnalysisCompare',
      'legacyAnalysisCompare', 'swimmerDevelopmentPanel'
    ];
    for (const id of ids) {
      const element = $(id);
      if (element) element.hidden = true;
    }

    if (step === 1) {
      $('accountPanel').hidden = false;
      if ($('accountHeading')) $('accountHeading').textContent = 'Vælg svømmer';
      $('swimmerChooser').hidden = false;
      $('archiveControls').hidden = true;
      $('videoCards').hidden = true;
      $('savedAnalysesPanel').hidden = true;
      $('videoChoiceSection').hidden = true;
      $('uploadSection').hidden = true;
    }
    if (step === 2) {
      $('accountPanel').hidden = false;
      if ($('accountHeading')) $('accountHeading').textContent =
        `Aktuel svømmer: ${currentSwimmerName()}`;
      $('swimmerChooser').hidden = true;
      $('archiveControls').hidden = false;
      $('videoCards').hidden = false;
      $('savedAnalysesPanel').hidden = true;
      $('videoChoiceSection').hidden = false;
      $('uploadSection').hidden = false;
      $('freeze').hidden = true;
    }
    if (step === 3) {
      $('videoSection').hidden = false;
      $('measureSection').hidden = false;
      $('drawSection').hidden = true;
      $('freeze').hidden = true;
      $('drawingTools').hidden = true;
      ['tap','raceStart','breakout','turn','finish','undoEvent'].forEach(id => {
        if ($(id)) $(id).hidden = false;
      });
    }
    if (step === 4) {
      $('videoSection').hidden = false;
      $('measureSection').hidden = true;
      $('drawSection').hidden = false;
      $('freeze').hidden = false;
      $('drawingTools').hidden = false;
      if ($('video')) {
        $('video').pause();
        try { $('video').currentTime = 0; } catch {}
      }
      ['tap','raceStart','breakout','turn','finish','undoEvent'].forEach(id => {
        if ($(id)) $(id).hidden = true;
      });
    }
    if (step === 5) {
      const comparison = ensureComparisonUI?.();
      comparison?.refreshComparisonOptions?.();
      if (comparison) comparison.hidden = false;
    }
    if (step === 6) {
      $('saveStep').hidden = false;
      renderSaveSummary();
    }

    if (activeSwimmerRef) {
      $('swimmerStatusLine').hidden = false;
      $('activeSwimmerStatus').textContent =
        `${currentSwimmerName()} · ${swimmers.find(item => item.ref === activeSwimmerRef)?.team || 'Intet hold'}`;
    } else {
      $('swimmerStatusLine').hidden = true;
    }

    updateTrainerProgress();
    persistTrainerWorkflowState();
    if (pushHistory) {
      const hash = `#step-${step}`;
      if (location.hash !== hash) history.pushState({trainerStep: step}, '', hash);
    }
  }

  function renderSwimmers() {
    const previous = personSelect.value;
    const matches = swimmers
      .sort((a, b) =>
        a.name.localeCompare(b.name, 'da-DK')
      );

    personSelect.replaceChildren();

    for (const swimmer of matches) {
      personSelect.add(
        new Option(
          `${swimmer.name} · ${swimmer.team || 'Intet hold'}`,
          swimmer.ref
        )
      );
    }

    if (matches.some(swimmer => swimmer.ref === previous)) {
      personSelect.value = previous;
    }

    if (!matches.length) say('Ingen svømmere på det valgte hold.');
  }

  // Professional video archive.

  const archiveControls = $('archiveControls');
  archiveControls.style.cssText =
    'display:flex;flex-wrap:wrap;gap:12px;margin:12px 0';

  const videoSort = document.createElement('select');
  videoSort.id = 'videoSort';
  [
    ['newest', 'Nyeste videoer først'],
    ['oldest', 'Ældste videoer først']
  ].forEach(([value, label]) => {
    videoSort.add(new Option(label, value));
  });
  const videoSortLabel = createElement('label', 'Sortér videoarkiv');
  videoSortLabel.append(videoSort);

  archiveControls.append(videoSortLabel);

  const archiveSummary = createElement('p', '', 'note');
  archiveControls.after(archiveSummary);

  function swimmerName(id) {
    return swimmers.find(swimmer => swimmer.ref === id)?.name
      || 'Svømmer';
  }

  function renderArchive() {
    const selected = $('archive').value;
    const selectedPerson = activeSwimmerRef || (me?.role === 'swimmer' ? me.ref : '');

    const visible = archiveVideos
      .filter(video => {
        if (selectedPerson && video.swimmerRef !== selectedPerson) return false;
        return Boolean(selectedPerson);
      })
      .sort((a, b) => {
        const direction = videoSort.value === 'oldest' ? 1 : -1;
        return direction * (
          new Date(a.createdAt).getTime()
          - new Date(b.createdAt).getTime()
        );
      });

    $('archive').replaceChildren(
      new Option('Vælg video', '')
    );
    if ($('analysisVideo')) {
      $('analysisVideo').replaceChildren(new Option('Vælg video', ''));
    }

    for (const video of visible) {
      $('archive').add(
        new Option(video.title || 'Video uden titel', video.ref)
      );
      if ($('analysisVideo')) {
        const date = formatDate(video.createdAt).split(' ')[0];
        $('analysisVideo').add(
          new Option(`${video.title || 'Video uden titel'} · ${date}`, video.ref)
        );
      }
    }

    if (visible.some(video => video.ref === selected)) {
      $('archive').value = selected;
    }

    const cards = $('videoCards');
    cards.replaceChildren();
    for (const video of visible) {
      const card = createElement('article', undefined, 'video-card');
      const image = document.createElement('img');
      image.src = '/api/videos/' + encodeURIComponent(video.ref) + '/thumbnail';
      image.alt = `Miniature: ${video.title || 'Video'}`;
      image.loading = 'lazy';

      const body = createElement('div', undefined, 'video-card-body');
      const title = createElement('h3', video.title || 'Video uden titel');
      const details = document.createElement('dl');
      const addDetail = (label, value) => {
        details.append(createElement('dt', label), createElement('dd', value));
      };
      addDetail('Svømmer', swimmerName(video.swimmerRef));
      addDetail('Hold', video.team || 'Ikke angivet');
      addDetail('Upload', formatDate(video.createdAt));
      if (video.duration) {
        const minutes = Math.floor(video.duration / 60);
        const seconds = Math.round(video.duration % 60).toString().padStart(2, '0');
        addDetail('Varighed', `${minutes}:${seconds}`);
      }

      const open = createElement('button', me.role === 'swimmer' ? 'Afspil video' : 'Åbn video');
      open.type = 'button';
      open.addEventListener('click', () => {
        $('archive').value = video.ref;
        $('archive').dispatchEvent(new Event('change'));
        if (me.role === 'swimmer') {
          $('videoSection').hidden = false;
          $('swimmerVideosTab').click();
        }
      });
      body.append(title, details, open);

      const canEdit = me.role === 'trainer' && me.approved
        || (me.role === 'trainer' && video.ownerRef === me.ref);
      const hasAnalysis = savedAnalyses.some(analysis => analysis.videoRef === video.ref);
      if (me.role === 'swimmer') {
        addDetail('Analyse', hasAnalysis ? 'Analyse tilgængelig' : 'Ikke analyseret endnu');
      }
      const refreshThumb = createElement('button', 'Opdater miniature');
      refreshThumb.type = 'button';
      refreshThumb.style.marginTop = '8px';
      refreshThumb.addEventListener('click', async () => {
        try {
          refreshThumb.disabled = true;
          refreshThumb.textContent = 'Opdaterer…';
          const response = await fetch('/api/videos/' + encodeURIComponent(video.ref) + '/file', {credentials: 'same-origin'});
          if (!response.ok) throw new Error('Videofilen kunne ikke åbnes.');
          const blob = await response.blob();
          await generateAndSaveThumbnail(blob, video.ref);
          await loadArchive();
          say('Miniaturebilledet er opdateret.');
        } catch (error) {
          say(error.message);
        } finally {
          refreshThumb.disabled = false;
          refreshThumb.textContent = 'Opdaterer miniature';
        }
      });
      if (me.role !== 'swimmer') body.append(refreshThumb);
      if (canEdit) {
        const edit = document.createElement('div');
        edit.className = 'video-card-title-edit';
        const input = document.createElement('input');
        input.value = video.title || '';
        input.minLength = 3;
        input.maxLength = 100;
        input.setAttribute('aria-label', 'Redigér videotitel');
        const save = createElement('button', 'Gem titel');
        save.type = 'button';
        save.addEventListener('click', async () => {
          try {
            await api('/api/videos/' + encodeURIComponent(video.ref), {
              method: 'PATCH',
              headers: {'Content-Type': 'application/json'},
              body: JSON.stringify({title: input.value})
            });
            await loadArchive();
            say('Videotitel opdateret.');
          } catch (error) {
            say(error.message);
          }
        });
        edit.append(input, save);
        body.append(edit);
      }
      card.append(image, body);
      cards.append(card);
    }
  }

  async function loadSwimmers() {
    if (me.role === 'swimmer') return;

    const team = $('teamFilter').value;
    const route = '/api/swimmers' +
      (team ? '?team=' + encodeURIComponent(team) : '');

    swimmers = (await api(route)).swimmers;

    renderSwimmers();
    renderArchive();
    renderSaved();
  }

  async function loadArchive() {
    archiveVideos = (await api('/api/videos')).videos;
    renderArchive();
  }

  // Analysis history for the selected swimmer.

  function renderSaved() {
    const host = $('savedAnalyses');
    host.replaceChildren();
    const statusLabel = status => ({
      Ny: 'NY',
      Set: 'Set',
      Arkiveret: 'Arkiveret'
    })[status] || 'Ukendt';
    const selected = me.role === 'swimmer' ? me.ref : $('person').value;
    const rows = savedAnalyses
      .filter(analysis => analysis.swimmerRef === selected)
      .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));

    const startEditing = analysis => {
      if (me.role !== 'trainer' || !me.approved) return;
      editingAnalysisRef = analysis.ref;
      editingBaseVersion = Number.isInteger(analysis.version) ? analysis.version : 1;
      activeSwimmerRef = analysis.swimmerRef;
      if ($('person')) $('person').value = analysis.swimmerRef || '';
      videoId = analysis.videoRef || null;
      const fields = {
        comment: analysis.frames?.[0]?.comment || analysis.comment || '',
        worksWell: analysis.worksWell || '',
        improve: analysis.improve || '',
        nextFocus: analysis.nextFocus || '',
        overallComment: analysis.overallComment || ''
      };
      for (const [id, value] of Object.entries(fields)) {
        if ($(id)) $(id).value = value;
      }
      if (typeof window.asSetEditingAnalysis === 'function') {
        window.asSetEditingAnalysis(analysis);
      }
      say('Redigerer eksisterende analyse. Gem analyse opdaterer den samme analyse-ID.');
      showTrainerStep(2);
    };

    const openDetail = async analysis => {
      if (me.role === 'swimmer' && analysis.status === 'Ny') {
        try {
          const result = await api('/api/analyses/' + encodeURIComponent(analysis.ref) + '/open', {method: 'POST'});
          Object.assign(analysis, result.analysis);
          const newCount = savedAnalyses.filter(item => item.status === 'Ny').length;
          const homeCount = $('swimmerNewAnalysisCount');
          if (homeCount) homeCount.textContent = `${newCount} nye analyser fra træneren.`;
        } catch (error) {
          say(error.message);
          return;
        }
      }

      host.replaceChildren();
      const detail = createElement('article', undefined, 'analysis-detail');
      detail.append(createElement('h3', analysis.videoTitle || 'Analyse'));
      detail.append(createElement('p', `Analysetdato: ${formatDate(analysis.createdAt)} · Træner: ${analysis.trainerName || 'Ukendt træner'} · Status: ${statusLabel(analysis.status)}`, 'analysis-detail-status'));
      if (analysis.videoRef) {
        const video = document.createElement('video');
        video.className = 'analysis-detail-video';
        video.controls = true;
        video.playsInline = true;
        video.preload = 'metadata';
        video.src = '/api/videos/' + encodeURIComponent(analysis.videoRef) + '/file';
        video.setAttribute('aria-label', 'Video til trænerens analyse');
        detail.append(video);
      }
      const measurements = analysis.measurements || {};
      const metricCards = [
        ['Tagfrekvens', Number.isFinite(measurements.rate) ? `${measurements.rate.toLocaleString('da-DK', {maximumFractionDigits: 2})} tag/min` : 'Ikke registreret'],
        ['Taglængde', Number.isFinite(measurements.length) ? `${measurements.length.toLocaleString('da-DK', {maximumFractionDigits: 2})} m/tag` : 'Ikke registreret'],
        ['Hastighed', Number.isFinite(measurements.speed) ? `${measurements.speed.toLocaleString('da-DK', {maximumFractionDigits: 2})} m/s` : 'Ikke registreret'],
        ['Registrerede tag', Number.isInteger(analysis.strokeCount) ? String(analysis.strokeCount) : 'Ikke registreret'],
        ['Breakout', Number.isFinite(analysis.breakoutTime) ? `${analysis.breakoutTime.toLocaleString('da-DK', {maximumFractionDigits: 2})} s efter start` : 'Ikke registreret'],
        ['Indslag', Number.isFinite(analysis.raceTime) ? `${analysis.raceTime.toLocaleString('da-DK', {maximumFractionDigits: 2})} s efter start` : 'Ikke registreret']
      ];
      const metricGrid = createElement('div', undefined, 'feedback-metrics');
      for (const [label, value] of metricCards) {
        const card = createElement('article', undefined, 'feedback-metric');
        card.append(createElement('span', label), createElement('strong', value));
        metricGrid.append(card);
      }
      detail.append(createElement('h4', 'Svømmedata'));
      detail.append(metricGrid);
      if (analysis.overallComment) {
        const overallHeading = createElement('h4', 'Samlet trænerkommentar:');
        overallHeading.style.fontWeight = '700';
        detail.append(overallHeading);
        detail.append(createElement('p', analysis.overallComment));
      }

      if (Array.isArray(analysis.frames)) {
        for (let index = 0; index < analysis.frames.length; index++) {
          const frame = analysis.frames[index];
          detail.append(createElement('h4', `Stilbillede ${index + 1}${frame.time !== null ? ` · ${Number(frame.time).toFixed(2)} s` : ''}`));
          if (frame.hasImage) {
            const image = document.createElement('img');
            image.src = '/api/analyses/' + encodeURIComponent(analysis.ref) + '/frames/' + (index + 1);
            image.alt = `Stilbillede ${index + 1}`;
            detail.append(image);
          }
          if (frame.comment) {
            detail.append(createElement('h5', 'Trænerens kommentar:'));
            detail.append(createElement('p', frame.comment));
          }
          for (const [label, value] of [
            ['Det fungerer godt', frame.worksWell],
            ['Det kan forbedres', frame.improve],
            ['Fokus til næste træning', frame.nextFocus]
          ]) {
            if (value) detail.append(createElement('p', `${label}: ${value}`));
          }
          if (Array.isArray(frame.marks) && frame.marks.length) {
            detail.append(createElement('p', `Markeringer: ${frame.marks.length}`));
          }
          if (frame.measurements) detail.append(createElement('p', `Målinger: ${JSON.stringify(frame.measurements)}`));
        }
      }

      if (analysis.hasImage && (!Array.isArray(analysis.frames) || analysis.frames.length === 0)) {
        const image = document.createElement('img');
        image.src = '/api/analyses/' + encodeURIComponent(analysis.ref) + '/image';
        image.alt = 'Fuldt annoteret stilbillede';
        detail.append(image);
      }

      const fields = [
        ['Trænerens kommentar:', analysis.comment],
        ['Det fungerer godt', analysis.worksWell],
        ['Det kan forbedres', analysis.improve],
        ['Fokus til næste træning', analysis.nextFocus]
      ];
      for (const [label, value] of fields) {
        if (value) {
          const row = document.createElement('p');
          row.append(createElement('strong', label), document.createTextNode(' ' + value));
          detail.append(row);
        }
      }
      if (analysis.measurements) {
        detail.append(createElement('p', `Målinger: ${JSON.stringify(analysis.measurements, null, 2)}`));
      }
      if (Array.isArray(analysis.comparisons)) {
        for (const comparison of analysis.comparisons) {
          detail.append(createElement('h4', 'Sammenligning'));
          const images = createElement('div', undefined, 'compare-images');
          const comparisonIndex = analysis.comparisons.indexOf(comparison) + 1;
          for (const side of ['before', 'after']) {
            const image = document.createElement('img');
            image.src = `/api/analyses/${encodeURIComponent(analysis.ref)}/comparisons/${comparisonIndex}/${side}`;
            image.alt = side === 'before' ? 'FØR stilbillede' : 'EFTER stilbillede';
            images.append(image);
          }
          detail.append(images);
          if (comparison.comment) {
            detail.append(createElement('h5', 'Trænerens kommentar:'));
            detail.append(createElement('p', comparison.comment));
          }
        }
      }
      const back = createElement('button', 'Tilbage til analyser');
      back.type = 'button';
      back.addEventListener('click', renderSaved);
      detail.append(back);
      if (me.role === 'trainer' && me.approved) {
        const edit = createElement('button', 'Rediger analyse');
        edit.type = 'button';
        edit.addEventListener('click', () => startEditing(analysis));
        detail.append(edit);
      }
      host.append(detail);
    };
    window.asOpenSavedAnalysis = openDetail;

    const renderGroup = (title, groupRows, emptyText) => {
      const section = createElement('section');
      section.append(createElement('h3', title));
      if (!groupRows.length) {
        section.append(createElement('p', emptyText, 'note'));
      } else {
        const grid = createElement('div', undefined, 'analysis-card-grid');
        for (const analysis of groupRows) {
          const card = createElement('article', undefined, 'analysis-card' + (analysis.status === 'Ny' ? ' analysis-card-new' : ''));
          card.dataset.analysisRef = analysis.ref;
          if (analysis.videoRef || analysis.hasImage) {
            const image = document.createElement('img');
            image.src = analysis.videoRef
              ? '/api/videos/' + encodeURIComponent(analysis.videoRef) + '/thumbnail'
              : '/api/analyses/' + encodeURIComponent(analysis.ref) + '/image';
            image.alt = analysis.videoRef ? 'Videominiature' : 'Annoteret stilbillede';
            image.loading = 'lazy';
            card.append(image);
          }
          const body = createElement('div', undefined, 'analysis-card-body');
          body.append(createElement('h3', analysis.videoTitle || 'Video uden titel'));
          body.append(createElement('p', `${formatDate(analysis.createdAt)} · ${analysis.trainerName || 'Ukendt træner'}`, 'note'));
          body.append(createElement(
            'p',
            `Status: ${statusLabel(analysis.status)}`,
            'analysis-status ' + (analysis.status === 'Ny' ? 'analysis-status-new' : analysis.status === 'Set' ? 'analysis-status-seen' : 'analysis-status-archived')
          ));
          const excerpt = String(analysis.comment || analysis.worksWell || analysis.improve || analysis.nextFocus || 'Ingen feedback registreret.');
          body.append(createElement('p', excerpt.length > 120 ? excerpt.slice(0, 117) + '…' : excerpt));
          const open = createElement('button', 'Åbn analyse');
          open.type = 'button';
          open.addEventListener('click', () => openDetail(analysis));
          body.append(open);
          if (me.role === 'trainer' && me.approved) {
            const edit = createElement('button', 'Rediger analyse');
            edit.type = 'button';
            edit.addEventListener('click', () => startEditing(analysis));
            body.append(edit);
          }
          card.append(body);
          grid.append(card);
        }
        section.append(grid);
      }
      host.append(section);
    };

    if (!rows.length) {
      host.textContent = me.role === 'swimmer'
        ? 'Du har endnu ikke modtaget nogen analyser fra din træner.'
        : 'Ingen gemte analyser for denne svømmer.';
      return;
    }

    const newRows = rows.filter(analysis => analysis.status === 'Ny');
    const previousRows = rows.filter(analysis => analysis.status !== 'Ny');
    renderGroup('Mine nye analyser', newRows, 'Ingen nye analyser.');
    renderGroup('Tidligere analyser', previousRows, 'Ingen tidligere analyser.');

    if (me.role === 'trainer' && me.approved) {
      const comparison = ensureComparisonUI();
      comparison.refreshComparisonOptions();
    }
  }

  // Server-backed analysis comparison for the selected swimmer.
  function ensureComparisonUI() {
    if ($('trainerAnalysisCompare')) return $('trainerAnalysisCompare');

    const style = document.createElement('style');
    style.textContent = `
      #trainerAnalysisCompare{margin-top:18px;border-top:1px solid #d7d4cc;padding-top:16px}
      .compare-selectors{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
      .compare-selectors label{margin:0}
      .compare-mode{display:flex;gap:8px;flex-wrap:wrap;margin:12px 0}
      .compare-images{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
      .compare-frame{position:relative;height:280px;border-radius:12px;overflow:hidden;background:#091d2d;border:1px solid #d7d4cc}
      .compare-frame h3{position:absolute;z-index:5;left:10px;top:8px;margin:0;padding:5px 8px;border-radius:7px;background:rgba(9,29,45,.88);color:#fff}
      .compare-frame img,.compare-overlay img{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;transform-origin:center;pointer-events:none}
      .compare-overlay{position:relative;height:330px;overflow:hidden;border-radius:12px;background:#091d2d;border:1px solid #d7d4cc;touch-action:pan-y}
      .compare-overlay h3{position:absolute;z-index:8;margin:0;left:10px;top:8px;padding:5px 8px;border-radius:7px;background:rgba(9,29,45,.88);color:#fff}
      .compare-overlay .after-layer{position:absolute;inset:0;overflow:hidden;clip-path:inset(0 50% 0 0)}
      .compare-adjustments{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin:12px 0}
      .compare-adjustment{border:1px solid #d7d4cc;border-radius:12px;padding:10px}
      .compare-adjustment label{display:grid;grid-template-columns:62px 1fr 56px;align-items:center;gap:6px}
      .compare-feedback,.compare-measurements{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin-top:14px}
      .compare-feedback article,.compare-measurement-row,.compare-meta{border:1px solid #d7d4cc;border-radius:12px;padding:12px}
      .compare-meta{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin-top:12px}
      .compare-measurement-row{display:grid;grid-template-columns:1fr auto auto;gap:8px}
      .missing-data{color:#65625d;font-style:italic}
      @media(max-width:640px){.compare-selectors,.compare-images,.compare-feedback,.compare-measurements,.compare-meta,.compare-adjustments{grid-template-columns:1fr}.compare-frame{height:220px}}
    `;
    document.head.append(style);

    const panel = createElement('section', undefined, '');
    panel.id = 'trainerAnalysisCompare';
    panel.append(createElement('h3', 'Sammenligning af stilbilleder'));

    const comparisonModes = createElement('div', undefined, 'compare-mode');
    const currentMode = createElement('button', 'Fra aktuel analyse');
    currentMode.id = 'comparisonModeCurrent';
    currentMode.className = 'active';
    const previousMode = createElement('button', 'Fra tidligere analyse');
    previousMode.id = 'comparisonModePrevious';
    comparisonModes.append(currentMode, previousMode);
    panel.append(comparisonModes);

    const beforeSelect = document.createElement('select');
    beforeSelect.id = 'compareBefore';
    beforeSelect.hidden = true;
    const afterSelect = document.createElement('select');
    afterSelect.id = 'compareAfter';
    afterSelect.hidden = true;
    panel.append(beforeSelect, afterSelect);

    const currentSection = createElement('div');
    const currentSelectors = createElement('div', undefined, 'compare-selectors');
    const currentBeforeLabel = createElement('label', 'Første stilbillede');
    const currentBeforeSelect = document.createElement('select');
    currentBeforeSelect.id = 'currentComparisonBefore';
    currentBeforeLabel.append(currentBeforeSelect);
    const currentAfterLabel = createElement('label', 'Andet stilbillede');
    const currentAfterSelect = document.createElement('select');
    currentAfterSelect.id = 'currentComparisonAfter';
    currentAfterLabel.append(currentAfterSelect);
    currentSelectors.append(currentBeforeLabel, currentAfterLabel);
    currentSection.append(currentSelectors);
    panel.append(currentSection);

    const previousSection = createElement('div');
    previousSection.hidden = true;
    const previousSelectors = createElement('div', undefined, 'compare-selectors');
    const previousAnalysisLabel = createElement('label', 'Tidligere analyse');
    const previousAnalysisSelect = document.createElement('select');
    previousAnalysisSelect.id = 'previousComparisonAnalysis';
    previousAnalysisLabel.append(previousAnalysisSelect);
    const previousFrameLabel = createElement('label', 'Stilbillede fra tidligere analyse');
    const previousFrameSelect = document.createElement('select');
    previousFrameSelect.id = 'previousComparisonFrame';
    previousFrameLabel.append(previousFrameSelect);
    previousSelectors.append(previousAnalysisLabel, previousFrameLabel);
    previousSection.append(previousSelectors);
    panel.append(previousSection);

    const sourcePicker = createElement('div', undefined, 'compare-source-picker');
    for (const [imageNumber, title] of [[1, 'Første stilbillede'], [2, 'Andet stilbillede']]) {
      const fieldset = document.createElement('fieldset');
      fieldset.append(createElement('legend', title));
      const current = createElement('button', 'Fra aktuel analyse');
      current.type = 'button';
      current.dataset.imageSource = String(imageNumber);
      current.dataset.source = 'current';
      const previous = createElement('button', 'Fra tidligere analyse');
      previous.type = 'button';
      previous.dataset.imageSource = String(imageNumber);
      previous.dataset.source = 'previous';
      const select = document.createElement('select');
      select.id = `comparisonImage${imageNumber}Select`;
      select.setAttribute('aria-label', title);
      select.add(new Option(`Vælg ${title.toLowerCase()}`, ''));
      fieldset.append(current, previous, select);
      sourcePicker.append(fieldset);
    }
    panel.append(sourcePicker);

    const imageSources = {1: 'current', 2: 'current'};
    function refreshImageSelect(imageNumber) {
      const select = $(`comparisonImage${imageNumber}Select`);
      if (!select) return;
      select.replaceChildren(new Option(
        `Vælg ${imageNumber === 1 ? 'første' : 'andet'} stilbillede`,
        ''
      ));
      if (imageSources[imageNumber] === 'current') {
        const frames = window.asLatestAnalysis?.()?.frames || [];
        frames.forEach((frame, index) => select.add(new Option(
          `Stilbillede ${index + 1} · ${Number(frame.time).toFixed(2)} s`,
          `current:${index}`
        )));
      } else {
        const rows = savedAnalyses
          .filter(analysis => analysis.swimmerRef === activeSwimmerRef)
          .sort((a, b) => String(a.createdAt || '').localeCompare(String(b.createdAt || '')));
        rows.forEach(analysis => {
          (analysis.frames || []).forEach((frame, index) => select.add(new Option(
            `${analysis.videoTitle || 'Tidligere analyse'} · Stilbillede ${index + 1}`,
            `previous:${analysis.ref}:${frame.ref}`
          )));
        });
      }
    }
    panel.querySelectorAll('[data-image-source]').forEach(button => {
      button.addEventListener('click', () => {
        const imageNumber = Number(button.dataset.imageSource);
        imageSources[imageNumber] = button.dataset.source;
        button.parentElement.querySelectorAll('[data-image-source]').forEach(peer => peer.classList.remove('active'));
        button.classList.add('active');
        refreshImageSelect(imageNumber);
        renderComparison();
      });
    });

    const mode = createElement('div', undefined, 'compare-mode');
    const sideButton = createElement('button', 'Side om side');
    sideButton.id = 'compareSide';
    sideButton.className = 'active';
    const overlayButton = createElement('button', 'Før/efter-skyder');
    overlayButton.id = 'compareOverlay';
    mode.append(sideButton, overlayButton);
    panel.append(mode);

    const comparisonCommentLabel = createElement('label', 'Trænerens kommentar til sammenligningen');
    const comparisonComment = document.createElement('textarea');
    comparisonComment.id = 'comparisonComment';
    comparisonComment.rows = 3;
    comparisonComment.maxLength = 2000;
    comparisonCommentLabel.append(comparisonComment);
    panel.append(comparisonCommentLabel);
    const comparisonList = createElement('div', undefined, 'comparison-added-list');
    comparisonList.id = 'comparisonAddedList';
    panel.append(comparisonList);
    const addComparison = createElement('button', 'Tilføj sammenligning til analyse');
    addComparison.type = 'button';
    function renderAddedComparisons() {
      comparisonList.replaceChildren();
      const comparisons = Array.isArray(window.asCurrentComparisons) ? window.asCurrentComparisons : [];
      if (!comparisons.length) {
        comparisonList.append(createElement('p', 'Ingen sammenligninger tilføjet endnu.', 'note'));
        return;
      }
      comparisons.forEach((comparison, index) => {
        const card = createElement('article', undefined, 'compare-meta');
        card.append(createElement('h4', `Sammenligning ${index + 1}`));
        const comment = document.createElement('textarea');
        comment.rows = 3;
        comment.maxLength = 2000;
        comment.value = comparison.comment || '';
        comment.addEventListener('change', () => {
          comparisons[index].comment = comment.value.trim();
        });
        card.append(createElement('label', 'Trænerens kommentar til sammenligningen'));
        card.lastElementChild.append(comment);
        const remove = createElement('button', 'Fjern sammenligning');
        remove.type = 'button';
        remove.addEventListener('click', () => {
          comparisons.splice(index, 1);
          renderAddedComparisons();
          say('Sammenligningen er fjernet.');
        });
        card.append(remove);
        comparisonList.append(card);
      });
    }
    renderAddedComparisons();
    addComparison.addEventListener('click', () => {
      window.asCurrentComparisons = Array.isArray(window.asCurrentComparisons)
        ? window.asCurrentComparisons
        : [];
      const latest = window.asLatestAnalysis?.();
      if (!latest || !Array.isArray(latest.frames) || !latest.frames.length) {
        say('Tilføj først stilbilleder til den aktuelle analyse.');
        return;
      }

      const firstSelection = $('comparisonImage1Select')?.value || '';
      const secondSelection = $('comparisonImage2Select')?.value || '';
      if (firstSelection && secondSelection) {
        const resolve = value => {
          const [source, ref, frameRef] = value.split(':');
          if (source === 'current') return latest.frames[Number(ref)]?.image || null;
          if (source === 'previous') {
            const analysis = savedAnalyses.find(item => item.ref === ref);
            const frameIndex = analysis?.frames?.findIndex(frame => frame.ref === frameRef);
            return analysis && frameIndex >= 0
              ? `/api/analyses/${encodeURIComponent(ref)}/frames/${frameIndex + 1}`
              : null;
          }
          return null;
        };
        const beforeImage = resolve(firstSelection);
        const afterImage = resolve(secondSelection);
        if (!beforeImage || !afterImage) {
          say('Vælg begge stilbilleder fra de valgte kilder.');
          return;
        }
        if (beforeImage === afterImage) {
          say('Det samme stilbillede må ikke vælges på begge sider.');
          return;
        }
        window.asCurrentComparisons.push({
          kind: 'frames',
          previousAnalysisRef: null,
          afterAnalysisRef: null,
          beforeFrameRef: null,
          afterFrameRef: null,
          comment: comparisonComment.value.trim(),
          beforeImage,
          afterImage
        });
        renderAddedComparisons();
        say('Sammenligningen er tilføjet til den aktuelle analyse.');
        comparisonComment.value = '';
        return;
      }

      if (comparisonMode === 'current') {
        const beforeIndex = Number(currentBeforeSelect.value);
        const afterIndex = Number(currentAfterSelect.value);
        if (!Number.isInteger(beforeIndex) || !Number.isInteger(afterIndex)) {
          say('Vælg to stilbilleder fra den aktuelle analyse.');
          return;
        }
        if (beforeIndex === afterIndex) {
          say('Det samme stilbillede må ikke vælges på begge sider.');
          return;
        }
        window.asCurrentComparisons.push({
          kind: 'frames',
          previousAnalysisRef: null,
          afterAnalysisRef: null,
          beforeFrameRef: null,
          afterFrameRef: null,
          comment: comparisonComment.value.trim(),
          beforeImage: latest.frames[beforeIndex].image,
          afterImage: latest.frames[afterIndex].image
        });
      } else {
        const beforeIndex = Number(currentBeforeSelect.value);
        const previousAnalysisRef = previousAnalysisSelect.value;
        const previousFrameRef = previousFrameSelect.value;
        if (!Number.isInteger(beforeIndex) || !previousAnalysisRef || !previousFrameRef) {
          say('Vælg et stilbillede fra den aktuelle analyse, en tidligere analyse og dens stilbillede.');
          return;
        }
        const previousAnalysis = savedAnalyses.find(item => item.ref === previousAnalysisRef);
        if (!previousAnalysis || previousAnalysis.swimmerRef !== activeSwimmerRef) {
          say('Sammenligning må kun bruges mellem analyser for den valgte svømmer.');
          return;
        }
        window.asCurrentComparisons.push({
          kind: 'previous',
          previousAnalysisRef,
          afterAnalysisRef: null,
          beforeFrameRef: null,
          afterFrameRef: previousFrameRef,
          comment: comparisonComment.value.trim(),
          beforeImage: latest.frames[beforeIndex].image,
          afterImage: `/api/analyses/${encodeURIComponent(previousAnalysisRef)}/frames/${previousAnalysis.frames.findIndex(frame => frame.ref === previousFrameRef) + 1}`
        });
      }
      renderAddedComparisons();
      say('Sammenligningen er tilføjet til den aktuelle analyse.');
      comparisonComment.value = '';
    });
    panel.append(addComparison);

    const continueToSave = createElement('button', 'Fortsæt til gem analyse');
    continueToSave.type = 'button';
    continueToSave.addEventListener('click', () => {
      completedTrainerSteps.add(4);
      showTrainerStep(5);
    });
    panel.append(continueToSave);

    const result = createElement('div');
    result.id = 'compareResult';
    panel.append(result);
    $('savedAnalyses').after(panel);

    const state = {
      mode: 'side',
      before: {zoom: 100, x: 0, y: 0},
      after: {zoom: 100, x: 0, y: 0},
      split: 50,
      data: null
    };
    panel._compareState = state;

    function rowsForSelected() {
      const selected = $('person').value;
      return savedAnalyses
        .filter(a => a.swimmerRef === selected)
        .sort((a, b) => String(a.createdAt || '').localeCompare(String(b.createdAt || '')));
    }

    function refreshOptions() {
      const rows = rowsForSelected();
      const currentFrames = window.asLatestAnalysis?.()?.frames || [];
      refreshImageSelect(1);
      refreshImageSelect(2);
      currentBeforeSelect.replaceChildren(new Option('Vælg stilbillede', ''));
      currentAfterSelect.replaceChildren(new Option('Vælg stilbillede', ''));
      currentFrames.forEach((frame, index) => {
        const label = `Stilbillede ${index + 1} · ${Number(frame.time).toFixed(2)} s`;
        currentBeforeSelect.add(new Option(label, String(index)));
        currentAfterSelect.add(new Option(label, String(index)));
      });

      previousAnalysisSelect.replaceChildren(new Option('Vælg tidligere analyse', ''));
      for (const analysis of rows) {
        previousAnalysisSelect.add(new Option(
          `${formatDate(analysis.createdAt)} · ${analysis.videoTitle || 'Video uden titel'}`,
          analysis.ref
        ));
      }
      refreshPreviousFrames();

    }

    function refreshPreviousFrames() {
      previousFrameSelect.replaceChildren(new Option('Vælg stilbillede', ''));
      const analysis = savedAnalyses.find(item => item.ref === previousAnalysisSelect.value);
      if (!analysis || !Array.isArray(analysis.frames)) return;
      analysis.frames.forEach((frame, index) => {
        previousFrameSelect.add(new Option(
          `Stilbillede ${index + 1} · ${frame.time !== null ? `${Number(frame.time).toFixed(2)} s` : 'Tid ikke angivet'}`,
          frame.ref
        ));
      });
    }

    let comparisonMode = 'current';
    currentMode.addEventListener('click', () => {
      comparisonMode = 'current';
      currentMode.classList.add('active');
      previousMode.classList.remove('active');
      currentSection.hidden = false;
      currentAfterSelect.closest('label').hidden = false;
      previousSection.hidden = true;
      renderComparison();
    });
    previousMode.addEventListener('click', () => {
      comparisonMode = 'previous';
      previousMode.classList.add('active');
      currentMode.classList.remove('active');
      currentSection.hidden = false;
      currentAfterSelect.closest('label').hidden = true;
      previousSection.hidden = false;
      refreshPreviousFrames();
      renderComparison();
    });
    previousAnalysisSelect.addEventListener('change', () => {
      refreshPreviousFrames();
      renderComparison();
    });
    previousFrameSelect.addEventListener('change', renderComparison);
    currentBeforeSelect.addEventListener('change', renderComparison);
    currentAfterSelect.addEventListener('change', renderComparison);
    $('comparisonImage1Select')?.addEventListener('change', renderComparison);
    $('comparisonImage2Select')?.addEventListener('change', renderComparison);

    function applyTransforms() {
      const resultHost = $('compareResult');
      for (const side of ['before', 'after']) {
        const s = state[side];
        resultHost.querySelectorAll(`[data-compare-side="${side}"], [data-compare-side="${side}"] img`).forEach(img => {
          img.style.transform = `translate(${s.x}px, ${s.y}px) scale(${s.zoom / 100})`;
        });
      }
      const overlayAfter = resultHost.querySelector('.compare-overlay .after-layer');
      if (overlayAfter) {
        overlayAfter.style.clipPath = `inset(0 ${100 - state.split}% 0 0)`;
      }
    }

    function resetAdjustments() {
      state.before = {zoom: 100, x: 0, y: 0};
      state.after = {zoom: 100, x: 0, y: 0};
      state.split = 50;
      panel.querySelectorAll('[data-adjust-side]').forEach(slider => {
        slider.value = slider.dataset.kind === 'zoom' ? '100' : '0';
        const output = slider.parentElement.querySelector('output');
        if (output) output.textContent = slider.dataset.kind === 'zoom' ? '100%' : '0 px';
      });
      const split = panel.querySelector('#compareSplit');
      if (split) split.value = '50';
      applyTransforms();
    }

    function createAdjustment(sideName, sideKey) {
      const box = createElement('section', undefined, 'compare-adjustment');
      box.append(createElement('h4', sideName));
      for (const [kind, label, min, max, step] of [
        ['zoom', 'Zoom', 50, 400, 5],
        ['x', 'Vandret', -240, 240, 1],
        ['y', 'Lodret', -240, 240, 1]
      ]) {
        const labelEl = createElement('label', label);
        const slider = document.createElement('input');
        slider.type = 'range';
        slider.min = String(min);
        slider.max = String(max);
        slider.step = String(step);
        slider.value = kind === 'zoom' ? '100' : '0';
        slider.dataset.adjustSide = sideKey;
        slider.dataset.kind = kind;
        const output = document.createElement('output');
        output.textContent = kind === 'zoom' ? '100%' : '0 px';
        slider.addEventListener('input', () => {
          state[sideKey][kind] = Number(slider.value);
          output.textContent = kind === 'zoom' ? `${slider.value}%` : `${slider.value} px`;
          applyTransforms();
        });
        labelEl.append(slider, output);
        box.append(labelEl);
      }
      return box;
    }

    function metricRow(label, beforeValue, afterValue, unit, formatter) {
      const beforeText = beforeValue === null || beforeValue === undefined || Number.isNaN(beforeValue)
        ? 'Mangler' : `${formatter(beforeValue)} ${unit}`;
      const afterText = afterValue === null || afterValue === undefined || Number.isNaN(afterValue)
        ? 'Mangler' : `${formatter(afterValue)} ${unit}`;
      let diff = 'Ikke sammenlignelig';
      if (beforeValue !== null && afterValue !== null
        && Number.isFinite(beforeValue) && Number.isFinite(afterValue)) {
        const delta = afterValue - beforeValue;
        diff = `${delta > 0 ? '+' : ''}${formatter(delta)} ${unit}`;
      }
      const row = createElement('div', undefined, 'compare-measurement-row');
      row.append(
        createElement('strong', label),
        createElement('span', `Før: ${beforeText}`),
        createElement('span', `Efter: ${afterText} · Forskel: ${diff}`)
      );
      if (beforeText === 'Mangler' || afterText === 'Mangler') row.classList.add('missing-data');
      return row;
    }

    async function renderComparison() {
      if (comparisonMode === 'current' || comparisonMode === 'previous') {
        const latest = window.asLatestAnalysis?.();
        const host = $('compareResult');
        host.replaceChildren();
        if (!latest || !Array.isArray(latest.frames) || !latest.frames.length) {
          host.append(createElement('p', 'Tilføj stilbilleder for at se sammenligningen.', 'missing-data'));
          return;
        }
        let beforeImage = null;
        let afterImage = null;
        let beforeLabel = 'FØR';
        let afterLabel = 'EFTER';
        const independentBefore = $('comparisonImage1Select')?.value || '';
        const independentAfter = $('comparisonImage2Select')?.value || '';
        if (independentBefore && independentAfter) {
          const resolveSelection = value => {
            const [source, ref, frameRef] = value.split(':');
            if (source === 'current') {
              return latest.frames[Number(ref)]?.image || null;
            }
            if (source === 'previous') {
              const analysis = savedAnalyses.find(item => item.ref === ref);
              const frameIndex = analysis?.frames?.findIndex(frame => frame.ref === frameRef);
              return analysis && frameIndex >= 0
                ? `/api/analyses/${encodeURIComponent(ref)}/frames/${frameIndex + 1}`
                : null;
            }
            return null;
          };
          beforeImage = resolveSelection(independentBefore);
          afterImage = resolveSelection(independentAfter);
        }
        if (!beforeImage || !afterImage) {
        if (comparisonMode === 'current') {
          const beforeIndex = Number(currentBeforeSelect.value);
          const afterIndex = Number(currentAfterSelect.value);
          if (!Number.isInteger(beforeIndex) || !Number.isInteger(afterIndex) || beforeIndex === afterIndex) return;
          beforeImage = latest.frames[beforeIndex]?.image;
          afterImage = latest.frames[afterIndex]?.image;
        } else {
          const beforeIndex = Number(currentBeforeSelect.value);
          const frameRef = previousFrameSelect.value;
          const analysisRef = previousAnalysisSelect.value;
          const previous = savedAnalyses.find(item => item.ref === analysisRef);
          const frameIndex = previous?.frames?.findIndex(frame => frame.ref === frameRef);
          if (!Number.isInteger(beforeIndex) || frameIndex === undefined || frameIndex < 0) return;
          beforeImage = latest.frames[beforeIndex]?.image;
          afterImage = `/api/analyses/${encodeURIComponent(analysisRef)}/frames/${frameIndex + 1}`;
        }
        if (!beforeImage || !afterImage) return;
        }

        const adjustmentTabs = createElement('div', undefined, 'compare-adjustment-tabs');
        const image1Tab = createElement('button', 'Billede 1');
        const image2Tab = createElement('button', 'Billede 2');
        image1Tab.type = image2Tab.type = 'button';
        image1Tab.className = 'active';
        adjustmentTabs.append(image1Tab, image2Tab);
        const adjustments = createElement('div', undefined, 'compare-adjustments');
        const beforeAdjustment = createAdjustment('Billede 1', 'before');
        const afterAdjustment = createAdjustment('Billede 2', 'after');
        afterAdjustment.hidden = true;
        image1Tab.addEventListener('click', () => {
          image1Tab.classList.add('active'); image2Tab.classList.remove('active');
          beforeAdjustment.hidden = false; afterAdjustment.hidden = true;
        });
        image2Tab.addEventListener('click', () => {
          image2Tab.classList.add('active'); image1Tab.classList.remove('active');
          beforeAdjustment.hidden = true; afterAdjustment.hidden = false;
        });
        adjustments.append(beforeAdjustment, afterAdjustment);
        host.append(adjustmentTabs);
        host.append(adjustments);
        const resetButton = createElement('button', 'Nulstil zoom og position');
        resetButton.type = 'button';
        resetButton.addEventListener('click', resetAdjustments);
        host.append(resetButton);
        if (state.mode === 'side') {
          const images = createElement('div', undefined, 'compare-images');
          for (const [title, side, source] of [[beforeLabel, 'before', beforeImage], [afterLabel, 'after', afterImage]]) {
            const frame = createElement('div', undefined, 'compare-frame');
            frame.append(createElement('h3', title));
            const img = document.createElement('img');
            img.dataset.compareSide = side;
            img.src = source;
            img.alt = `${title} stilbillede`;
            frame.append(img);
            images.append(frame);
          }
          host.append(images);
        } else {
          const overlay = createElement('div', undefined, 'compare-overlay');
          overlay.append(createElement('h3', 'FØR'));
          const beforeImg = document.createElement('img');
          beforeImg.src = beforeImage;
          beforeImg.dataset.compareSide = 'before';
          overlay.append(beforeImg);
          const afterLayer = createElement('div', undefined, 'after-layer');
          const afterImg = document.createElement('img');
          afterImg.src = afterImage;
          afterImg.dataset.compareSide = 'after';
          afterLayer.append(afterImg);
          overlay.append(afterLayer);
          host.append(overlay);
          const sliderLabel = createElement('label', 'Efter-billede synligt');
          const split = document.createElement('input');
          split.type = 'range';
          split.min = '0';
          split.max = '100';
          split.value = String(state.split);
          split.addEventListener('input', () => {
            state.split = Number(split.value);
            applyTransforms();
          });
          sliderLabel.append(split);
          host.append(sliderLabel);
        }
        applyTransforms();
        return;
      }

      const beforeRef = beforeSelect.value;
      const afterRef = afterSelect.value;
      const host = $('compareResult');
      host.replaceChildren();
      if (!beforeRef || !afterRef) {
        host.append(createElement('p', 'Vælg to gemte analyser for at sammenligne.', 'missing-data'));
        return;
      }
      if (beforeRef === afterRef) {
        host.append(createElement('p', 'Den samme analyse kan ikke vælges som både FØR og EFTER. Vælg to forskellige analyser.', 'missing-data'));
        return;
      }
      try {
        const data = await api('/api/analyses/compare', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({beforeRef, afterRef})
        });
        state.data = data;
        const meta = createElement('div', undefined, 'compare-meta');
        for (const [title, analysis] of [['FØR', data.before], ['EFTER', data.after]]) {
          const card = createElement('article');
          card.append(
            createElement('strong', title),
            createElement('p', `Dato: ${formatDate(analysis.createdAt)}`),
            createElement('p', `Video: ${analysis.videoTitle || 'Video uden titel'}`),
            createElement('p', `Svømmer: ${analysis.swimmerName || 'Ikke angivet'}`)
          );
          meta.append(card);
        }
        host.append(meta);

        const adjustments = createElement('div', undefined, 'compare-adjustments');
        adjustments.append(createAdjustment('FØR', 'before'), createAdjustment('EFTER', 'after'));
        host.append(adjustments);

        const resetButton = createElement('button', 'Nulstil zoom og position');
        resetButton.type = 'button';
        resetButton.addEventListener('click', resetAdjustments);
        host.append(resetButton);

        if (state.mode === 'side') {
          const images = createElement('div', undefined, 'compare-images');
          for (const [title, side, analysis] of [['FØR', 'before', data.before], ['EFTER', 'after', data.after]]) {
            const frame = createElement('div', undefined, 'compare-frame');
            frame.append(createElement('h3', title));
            const img = document.createElement('img');
            img.dataset.compareSide = side;
            img.src = `/api/analyses/${encodeURIComponent(analysis.ref)}/image`;
            img.alt = `${title} – ${analysis.videoTitle || 'gemt stilbillede'}`;
            frame.append(img);
            images.append(frame);
          }
          host.append(images);
        } else {
          const overlay = createElement('div', undefined, 'compare-overlay');
          overlay.append(createElement('h3', 'FØR'));
          const beforeImg = document.createElement('img');
          beforeImg.src = `/api/analyses/${encodeURIComponent(data.before.ref)}/image`;
          beforeImg.alt = 'FØR stilbillede';
          beforeImg.setAttribute('data-compare-side', 'before');
          overlay.append(beforeImg);
          const afterLayer = createElement('div', undefined, 'after-layer');
          const afterImg = document.createElement('img');
          afterImg.src = `/api/analyses/${encodeURIComponent(data.after.ref)}/image`;
          afterImg.alt = 'EFTER stilbillede';
          afterImg.setAttribute('data-compare-side', 'after');
          afterLayer.append(afterImg);
          overlay.append(afterLayer);
          host.append(overlay);

          const sliderLabel = createElement('label', 'Efter-billede synligt');
          const split = document.createElement('input');
          split.type = 'range';
          split.id = 'compareSplit';
          split.min = '0';
          split.max = '100';
          split.value = String(state.split);
          split.addEventListener('input', () => {
            state.split = Number(split.value);
            applyTransforms();
          });
          sliderLabel.append(split);
          host.append(sliderLabel);
        }

        const feedback = createElement('div', undefined, 'compare-feedback');
        for (const [title, analysis] of [['FØR', data.before], ['EFTER', data.after]]) {
          const card = createElement('article');
          card.append(createElement('h3', title));
          const fields = [
            ['Teknisk kommentar', analysis.comment],
            ['Det fungerer godt', analysis.worksWell],
            ['Det kan forbedres', analysis.improve],
            ['Fokus til næste træning', analysis.nextFocus]
          ];
          for (const [label, value] of fields) {
            card.append(createElement('p', `${label}: ${value && value.trim() ? value : 'Ingen oplysning'}`));
          }
          feedback.append(card);
        }
        host.append(feedback);

        const measurements = createElement('div', undefined, 'compare-measurements');
        const before = data.before.measurements;
        const after = data.after.measurements;
        measurements.append(
          metricRow('Tagfrekvens', before?.rate, after?.rate, 'cyklusser/min', n => Number(n).toFixed(2)),
          metricRow('Taglængde', before?.length, after?.length, 'm/cyklus', n => Number(n).toFixed(2)),
          metricRow('Hastighed', before?.speed, after?.speed, 'm/s', n => Number(n).toFixed(2)),
          metricRow('Antal registrerede tag', data.before.strokeCount, data.after.strokeCount, 'tag', n => String(n)),
          metricRow('Breakout-tid', data.before.breakoutTime, data.after.breakoutTime, 's', n => Number(n).toFixed(2)),
          metricRow('Relevante løbstider', data.before.raceTime, data.after.raceTime, 's', n => Number(n).toFixed(2))
        );
        if (!before && !after) {
          measurements.append(createElement('p', 'Målinger mangler for begge analyser.', 'missing-data'));
        }
        host.append(measurements);
        applyTransforms();
      } catch (error) {
        host.append(createElement('p', error.message, 'missing-data'));
      }
    }

    sideButton.addEventListener('click', () => {
      state.mode = 'side';
      sideButton.classList.add('active');
      overlayButton.classList.remove('active');
      renderComparison();
    });
    overlayButton.addEventListener('click', () => {
      state.mode = 'overlay';
      overlayButton.classList.add('active');
      sideButton.classList.remove('active');
      renderComparison();
    });
    beforeSelect.addEventListener('change', renderComparison);
    afterSelect.addEventListener('change', renderComparison);

    panel.refreshComparisonOptions = refreshOptions;
    panel.renderComparison = renderComparison;
    refreshOptions();
    return panel;
  }

  async function loadSaved() {
    savedAnalyses = (await api('/api/analyses')).analyses;
    renderSaved();
  }

  async function openArchiveVideo(pushHistory = true) {
    const id = $('archive').value;
    if (!id) return;
    if (videoId && videoId !== id &&
      (window.asLatestAnalysis?.() || window.asHasUnsavedWork?.()) &&
      !confirm('Der er analysearbejde, der ikke er gemt. Åbn den nye video alligevel?')) return;
    if (videoId && videoId !== id) {
      window.asResetAfterSave?.();
    }
    try {
      const video = $('video');
      video.pause();
      video.removeAttribute('src');
      video.load();
      video.src = '/api/videos/' + encodeURIComponent(id) + '/file';
      video.muted = true;
      video.playsInline = true;
      video.preload = 'metadata';
      video.load();
      video.setAttribute('aria-label', 'Afspiller valgt video');
      video.onerror = () => say('Videoen kunne ikke åbnes. Prøv igen eller vælg en ny video.');

      $('sound').textContent = '🔇 Lyd fra';
      $('sound').setAttribute('aria-pressed', 'false');

      window.asRestoreRotation?.(
        window.asPendingRotationRules || [],
        window.asPendingManualRotation || 0
      );

      window.asPendingRotationRules = null;
      window.asPendingManualRotation = null;

      videoId = id;
      persistTrainerWorkflowState();

      const entry = archiveVideos.find(item => item.ref === id);

      if (entry) {
        if ($('analysisVideoHeader')) {
          $('analysisVideoHeader').textContent =
            `${currentSwimmerName()} · ${entry.title || 'Video uden titel'} · ${formatDate(entry.createdAt)}`
        }
        const option = [...$('person').options].find(
          item => item.value === entry.swimmerRef
        );

        if (option) {
          $('person').value = entry.swimmerRef;
          renderSaved();
        }
      }

      if (me.role === 'swimmer' || (me.role === 'trainer' && !me.approved)) {
        document.body.classList.add('swimmer-player-only');
      }
      if (me.role === 'trainer' && me.approved) {
        $('videoChoiceSection').hidden = false;
        $('videoSection').hidden = false;
        $('drawSection').hidden = false;
        $('measureSection').hidden = false;
        completedTrainerSteps.add(1);
        completedTrainerSteps.add(2);
        showTrainerStep(3, pushHistory);
      }
      say(me.role === 'trainer' && me.approved
        ? 'Video klar til analyse.'
        : 'Video klar til afspilning.');
    } catch (error) {
      say(error.message);
    }
  }

  async function generateAndSaveThumbnail(source, videoRef) {
    const sourceUrl = URL.createObjectURL(source);
    const probe = document.createElement('video');
    probe.preload = 'auto';
    probe.muted = true;
    probe.playsInline = true;
    probe.src = sourceUrl;

    try {
      await new Promise((resolve, reject) => {
        const timeout = setTimeout(resolve, 4000);
        probe.addEventListener('loadeddata', () => {
          clearTimeout(timeout);
          resolve();
        }, {once: true});
        probe.addEventListener('error', () => {
          clearTimeout(timeout);
          reject(new Error('Miniaturegenerering mislykkedes.'));
        }, {once: true});
        probe.load();
      });

      if (!probe.videoWidth || !probe.videoHeight) {
        throw new Error('Videobilledet er ikke tilgængeligt.');
      }

      let duration = Number.isFinite(probe.duration) ? probe.duration : 0;
      const seekTime = duration > 0
        ? (duration < 1 ? Math.max(0, duration * 0.5) : Math.min(3, duration * 0.05))
        : 0;

      if (seekTime > 0) {
        await new Promise(resolve => {
          let settled = false;
          const finish = () => {
            if (settled) return;
            settled = true;
            resolve();
          };
          probe.addEventListener('seeked', finish, {once: true});
          probe.currentTime = Math.min(seekTime, Math.max(0, duration - 0.01));
          setTimeout(finish, 4000);
        });
      }

      const canvas = document.createElement('canvas');
      canvas.width = 640;
      canvas.height = 360;
      const context = canvas.getContext('2d');
      if (!context) throw new Error('Miniaturebilledet kunne ikke tegnes.');
      context.fillStyle = '#091d2d';
      context.fillRect(0, 0, 640, 360);
      const scale = Math.min(640 / probe.videoWidth, 360 / probe.videoHeight);
      const width = probe.videoWidth * scale;
      const height = probe.videoHeight * scale;
      context.drawImage(probe, (640 - width) / 2, (360 - height) / 2, width, height);

      await api('/api/videos/' + encodeURIComponent(videoRef) + '/thumbnail', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({image: canvas.toDataURL('image/png')})
      });
    } finally {
      probe.removeAttribute('src');
      probe.load();
      URL.revokeObjectURL(sourceUrl);
    }
  }

  async function uploadVideo(event) {
    const file = ($('file').files?.[0] || cameraRecordedFile || $('fileCamera')?.files?.[0]);
    const swimmerRef = me.role === 'swimmer' || me.role === 'trainer'
      ? (me.role === 'trainer' && me.approved ? $('person').value : me.ref)
      : $('person').value;

    if (!file) {
      $('uploadStatus').textContent = 'Vælg eller optag en video først.';
      return;
    }
    if (videoId &&
      (window.asLatestAnalysis?.() || window.asHasUnsavedWork?.()) &&
      !confirm('Der er analysearbejde, der ikke er gemt. Upload en ny video alligevel?')) return;
    if (me.role === 'trainer' && me.approved && !swimmerRef) {
      $('uploadStatus').textContent = 'Vælg først en svømmer.';
      return;
    }
    if (me.role === 'trainer' && me.approved) {
      // Approved trainers upload to the chosen swimmer.
    } else if (me.role === 'swimmer' || me.role === 'trainer') {
      // Swimmers and pending trainers upload only to their private profile.
    }
    const uploadInputs = [$('file'), $('fileCamera')].filter(Boolean);
    uploadInputs.forEach(input => input.disabled = true);
    $('uploadStatus').textContent = 'Uploader video og opretter miniature…';
    const titleInput = $('videoTitle');
    const title = titleInput.value.trim();
    if (title && (title.length < 3 || title.length > 100)) {
      $('uploadStatus').textContent = 'Videotitlen skal være på 3-100 tegn.';
      uploadInputs.forEach(input => input.disabled = false);
      return;
    }

    videoId = null;
    let uploadSucceeded = false;

    try {
      let duration = null;
      try {
        const probeUrl = URL.createObjectURL(file);
        const probe = document.createElement('video');
        probe.preload = 'metadata';
        probe.src = probeUrl;
        await new Promise(resolve => {
          probe.onloadedmetadata = resolve;
          probe.onerror = resolve;
          setTimeout(resolve, 3000);
        });
        if (Number.isFinite(probe.duration) && probe.duration > 0) {
          duration = probe.duration;
        }
        URL.revokeObjectURL(probeUrl);
      } catch {}

      const result = await api(
        '/api/videos?swimmerRef=' + encodeURIComponent(swimmerRef)
          + (title ? '&title=' + encodeURIComponent(title) : '')
          + (duration ? '&duration=' + encodeURIComponent(duration) : ''),
        {
          method: 'POST',
          headers: {
            'Content-Type': file.type
          },
          body: file
        }
      );

      videoId = result.video.ref;

      try {
        await generateAndSaveThumbnail(file, videoId);
      } catch {
        // Thumbnail generation is optional and must not invalidate the upload.
      }

      await loadArchive();

      $('videoTitle').value = '';
      $('selectedUploadFile').textContent = 'Ingen videofil valgt.';
      $('uploadStatus').textContent = 'Videoen er gemt i videoarkivet.';
      uploadSucceeded = true;
      cameraRecordedFile = null;
      window.asResetAfterSave?.();
      $('archive').value = videoId;
      $('analysisVideo').value = videoId;
      if (me.role !== 'swimmer') await openArchiveVideo();
    } catch (error) {
      $('uploadStatus').textContent = 'Uploadfejl: ' + error.message + ' Fil og titel er bevaret. Prøv igen.';
    } finally {
      [$('file'), $('fileCamera')].filter(Boolean).forEach(input => {
        input.disabled = false;
        if (uploadSucceeded) input.value = '';
      });
    }
  }

  // Retain the existing demo-save integration.

  async function saveAnalysis() {
    if (
      !videoId ||
      !me ||
      me.role !== 'trainer' ||
      !me.approved
    ) return;

    const analysis = window.asLatestAnalysis?.();

    if (!analysis) return;

    const entry = archiveVideos.find(
      video => video.ref === videoId
    );

    if (
      entry &&
      entry.swimmerRef !== $('person').value
    ) {
      say('Video og svømmerprofil stemmer ikke overens.');
      return;
    }

    try {
      const payload = {
        videoRef: videoId,
        comment: analysis.comment || '',
        overallComment: analysis.overallComment || '',
        worksWell: analysis.worksWell || '',
        improve: analysis.improve || '',
        nextFocus: analysis.nextFocus || '',
        rotationRules: analysis.rotationRules || [],
        manualRotation: analysis.manualRotation || 0,
        measurements: analysis.metrics || null,
        strokes: analysis.strokes || [],
        events: analysis.events || [],
        frames: analysis.frames || [],
        comparisons: analysis.comparisons || [],
        baseVersion: editingBaseVersion,
        preserveExistingFrames: Boolean(editingAnalysisRef),
        image: analysis.image
      };
      if (!window.asSaveIdempotencyKey) {
        window.asSaveIdempotencyKey = crypto.randomUUID();
      }
      const isEdit = Boolean(editingAnalysisRef);
      const route = isEdit
        ? `/api/analyses/${encodeURIComponent(editingAnalysisRef)}`
        : '/api/analyses';
      const result = await api(route, {
        method: isEdit ? 'PUT' : 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': window.asSaveIdempotencyKey
        },
        body: JSON.stringify(payload)
      });

      say(
        'Analyse gemt på serveren: ' +
        result.analysis.ref.slice(0, 8)
      );

      await loadSaved();
      editingAnalysisRef = null;
      editingBaseVersion = 0;
      window.asSaveIdempotencyKey = null;
      return {saved: true, analysis: result.analysis};
    } catch (error) {
      say('Analysen blev ikke gemt: ' + error.message);
      throw error;
    }
  }

  window.addEventListener('swim:save-final', async event => {
    try {
      const result = await saveAnalysis();
      if (result?.saved) event.detail.resolve(result);
      else event.detail.reject(new Error('Analysen blev ikke gemt.'));
    } catch (error) {
      event.detail.reject(error);
    }
  });

  function buildProgressPanel(swimmerRef, titleSuffix = '') {
    const swimmer = swimmers.find(item => item.ref === swimmerRef) || me;
    const panel = createElement('section', undefined, 'card wide swimmer-progress');
    panel.id = 'swimmerDevelopmentPanel';
    panel.setAttribute('aria-label', 'Min udvikling');
    panel.hidden = true;

    panel.append(createElement('h2', 'Min udvikling'));
    panel.append(createElement('p', `${swimmer.name} · ${swimmer.team || 'Intet hold'}${titleSuffix}`, 'note'));

    const period = createElement('label', 'Tidsperiode');
    const periodSelect = createElement('select');
    periodSelect.id = 'progressPeriod';
    for (const [value, label] of [['all', 'Alle analyser'], ['3', 'Seneste 3 måneder'], ['6', 'Seneste 6 måneder'], ['12', 'Seneste 12 måneder']]) {
      periodSelect.add(new Option(label, value));
    }
    period.append(periodSelect);
    panel.append(period);

    const summary = createElement('div');
    summary.id = 'progressSummary';
    panel.append(summary);

    const graphGrid = createElement('div');
    graphGrid.className = 'progress-graphs';
    const graphSpecs = [
      ['progressStrokeRate', 'Tagfrekvens', 'Tag pr. minut'],
      ['progressStrokeLength', 'Taglængde', 'Meter pr. tag'],
      ['progressSpeed', 'Hastighed', 'Meter pr. sekund']
    ];
    for (const [id, title, unit] of graphSpecs) {
      const card = createElement('section', undefined, 'progress-chart card');
      card.append(createElement('h3', title), createElement('p', unit, 'note'));
      const canvas = createElement('canvas');
      canvas.id = id;
      canvas.width = 720;
      canvas.height = 260;
      canvas.setAttribute('role', 'img');
      canvas.setAttribute('aria-label', `${title} – ${unit}`);
      card.append(canvas);
      graphGrid.append(card);
    }
    panel.append(graphGrid);

    const history = createElement('section');
    history.append(createElement('h3', 'Analysehistorik'));
    const historyHost = createElement('div');
    historyHost.id = 'progressHistory';
    history.append(historyHost);
    panel.append(history);

    const compare = createElement('section');
    compare.append(createElement('h3', 'Sammenlign to analyser'));
    const compareRow = createElement('div', undefined, 'progress-compare-row');
    const first = createElement('select');
    const second = createElement('select');
    first.id = 'progressCompareFirst';
    second.id = 'progressCompareSecond';
    compareRow.append(createElement('label', 'Første analyse').append(first), createElement('label', 'Anden analyse').append(second));
    compare.append(compareRow);
    const compareHost = createElement('div');
    compareHost.id = 'progressCompareTable';
    compare.append(compareHost);
    panel.append(compare);

    const style = document.createElement('style');
    style.textContent = `
      .progress-graphs{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:12px}
      .progress-chart{margin:0!important;padding:10px!important}
      .progress-chart canvas{width:100%;height:auto;background:#092437;border-radius:8px}
      .progress-compare-row{display:flex;gap:10px;flex-wrap:wrap}
      .progress-compare-row label{flex:1 1 220px}
      .progress-compare-row select{width:100%}
      #progressCompareTable{overflow-x:auto;margin-top:10px}
      #progressCompareTable table{width:100%;border-collapse:collapse}
      #progressCompareTable th,#progressCompareTable td{border:1px solid #d7d4cc;padding:8px;text-align:left}
      .progress-history-item{border-top:1px solid #d7d4cc;padding:10px 0}
      @media(max-width:700px){.progress-graphs{grid-template-columns:1fr}}
    `;
    document.head.append(style);

    const formatValue = value => value === null || value === undefined || !Number.isFinite(Number(value))
      ? 'Ingen data'
      : String(Number(value));
    const formatDateTime = value => value ? new Date(value).toLocaleString('da-DK', {dateStyle: 'medium', timeStyle: 'short'}) : 'Ukendt dato';

    function filteredRows() {
      const rows = savedAnalyses.filter(a => a.swimmerRef === swimmerRef).sort((a, b) =>
        String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
      const months = periodSelect.value === 'all' ? null : Number(periodSelect.value);
      if (!months) return rows;
      const cutoff = new Date();
      cutoff.setMonth(cutoff.getMonth() - months);
      return rows.filter(a => a.createdAt && new Date(a.createdAt) >= cutoff);
    }

    function drawGraph(canvasId, field, unit) {
      const canvas = $(canvasId);
      if (!canvas) return;
      const context = canvas.getContext('2d');
      context.clearRect(0, 0, canvas.width, canvas.height);
      context.fillStyle = '#092437';
      context.fillRect(0, 0, canvas.width, canvas.height);
      const rows = filteredRows();
      const points = rows.map(a => ({date: new Date(a.createdAt), value: Number(a.measurements?.[field])}))
        .filter(p => p.value !== null && Number.isFinite(p.value))
        .sort((a, b) => a.date - b.date);
      context.fillStyle = '#e9f7ff';
      context.font = '14px system-ui';
      if (!points.length) {
        context.fillText('Ingen data endnu', 20, 40);
        return;
      }
      if (points.length === 1) {
        context.beginPath();
        context.arc(360, 155, 7, 0, 2 * Math.PI);
        context.fillStyle = '#f9d45b';
        context.fill();
        context.fillStyle = '#e9f7ff';
        context.fillText(formatValue(points[0].value) + ' ' + unit, 370, 160);
        context.fillText(points[0].date.toLocaleDateString('da-DK'), 325, 225);
        return;
      }
      const values = points.map(p => p.value);
      const min = Math.min(...values);
      const max = Math.max(...values);
      const span = max - min || 1;
      const x = index => 55 + (index / (points.length - 1)) * 625;
      const y = value => 225 - ((value - min) / span) * 185;
      context.strokeStyle = '#8daebe';
      context.lineWidth = 1;
      context.beginPath();
      context.moveTo(55, 25);
      context.lineTo(55, 225);
      context.lineTo(680, 225);
      context.stroke();
      context.fillText(unit, 60, 20);
      context.fillText(formatValue(min), 12, 225);
      context.fillText(formatValue(max), 12, 40);
      context.fillText(points[0].date.toLocaleDateString('da-DK'), 55, 248);
      context.fillText(points[points.length - 1].date.toLocaleDateString('da-DK'), 560, 248);
      context.strokeStyle = '#f9d45b';
      context.lineWidth = 3;
      context.beginPath();
      points.forEach((point, index) => {
        if (index) context.lineTo(x(index), y(point.value));
        else context.moveTo(x(index), y(point.value));
      });
      context.stroke();
      context.fillStyle = '#f9d45b';
      points.forEach((point, index) => {
        context.beginPath();
        context.arc(x(index), y(point.value), 5, 0, 2 * Math.PI);
        context.fill();
      });
    }

    function renderCompare() {
      const host = $('progressCompareTable');
      if (!host) return;
      host.replaceChildren();
      const before = savedAnalyses.find(a => a.ref === first.value);
      const after = savedAnalyses.find(a => a.ref === second.value);
      if (!before || !after) {
        host.textContent = 'Vælg to analyser.';
        return;
      }
      const table = document.createElement('table');
      table.innerHTML = '<thead><tr><th>Måling</th><th>Første analyse</th><th>Anden analyse</th><th>Forskel</th></tr></thead>';
      const body = document.createElement('tbody');
      const specs = [
        ['Tagfrekvens', 'rate', ' tag/min'],
        ['Taglængde', 'length', ' m/tag'],
        ['Hastighed', 'speed', ' m/s']
      ];
      for (const [label, field, unit] of specs) {
        const firstValue = before.measurements && Number.isFinite(Number(before.measurements[field])) ? Number(before.measurements[field]) : null;
        const secondValue = after.measurements && Number.isFinite(Number(after.measurements[field])) ? Number(after.measurements[field]) : null;
        let difference = 'Ingen data';
        if (firstValue !== null && secondValue !== null) {
          const absolute = secondValue - firstValue;
          difference = `${absolute >= 0 ? '+' : ''}${String(absolute)}${unit}`;
          if (firstValue !== 0) {
            const percent = (absolute / Math.abs(firstValue)) * 100;
            difference += ` (${percent >= 0 ? '+' : ''}${String(percent)}%)`;
          }
        }
        const row = document.createElement('tr');
        row.append(
          createElement('td', label),
          createElement('td', firstValue === null ? 'Ingen data' : formatValue(firstValue) + unit),
          createElement('td', secondValue === null ? 'Ingen data' : formatValue(secondValue) + unit),
          createElement('td', difference)
        );
        body.append(row);
      }
      table.append(body);
      host.append(table);
    }

    function render() {
      const rows = filteredRows();
      const allCount = savedAnalyses.filter(a => a.swimmerRef === swimmerRef).length;
      const latest = allCount ? savedAnalyses.filter(a => a.swimmerRef === swimmerRef).sort((a, b) =>
        String(b.createdAt || '').localeCompare(String(a.createdAt || '')))[0] : null;
      summary.replaceChildren();
      if (!allCount) {
        summary.append(createElement('p', 'Du har endnu ingen analyser.'));
      } else {
        summary.append(createElement('p', `Gemte og tilgængelige analyser: ${allCount}`));
        summary.append(createElement('p', `Seneste analyse: ${formatDateTime(latest.createdAt)}`));
        if (latest.overallComment) summary.append(createElement('p', `Seneste samlede trænerkommentar: ${latest.overallComment}`));
        if (latest.nextFocus) summary.append(createElement('p', `Seneste fokuspunkter: ${latest.nextFocus}`));
      }

      drawGraph('progressStrokeRate', 'rate', 'tag/min');
      drawGraph('progressStrokeLength', 'length', 'm/tag');
      drawGraph('progressSpeed', 'speed', 'm/s');

      historyHost.replaceChildren();
      if (!rows.length) {
        historyHost.append(createElement('p', allCount ? 'Ingen analyser i valgt periode.' : 'Du har endnu ingen analyser.'));
      } else {
        for (const analysis of rows) {
          const item = createElement('article', undefined, 'progress-history-item');
          item.append(createElement('h4', analysis.videoTitle || 'Video uden titel'));
          item.append(createElement('p', `${formatDateTime(analysis.createdAt)} · Træner: ${analysis.trainerName || 'Ukendt træner'} · Stilbilleder: ${Array.isArray(analysis.frames) ? analysis.frames.length : 0}`));
          const measurements = analysis.measurements;
          if (measurements) {
            item.append(createElement('p',
              `Målinger: Tagfrekvens ${measurements.rate === null || measurements.rate === undefined ? 'Ingen data' : formatValue(measurements.rate) + ' tag/min'} · ` +
              `Taglængde ${measurements.length === null || measurements.length === undefined ? 'Ingen data' : formatValue(measurements.length) + ' m/tag'} · ` +
              `Hastighed ${measurements.speed === null || measurements.speed === undefined ? 'Ingen data' : formatValue(measurements.speed) + ' m/s'}`
            ));
          }
          if (analysis.overallComment) item.append(createElement('p', `Samlet trænerkommentar: ${analysis.overallComment}`));
          const open = createElement('button', 'Åbn analyse');
          open.type = 'button';
          open.addEventListener('click', () => {
            const analysesTab = $('swimmerAnalysesTab');
            if (analysesTab) analysesTab.click();
            if (typeof window.asOpenSavedAnalysis === 'function') window.asOpenSavedAnalysis(analysis);
            else renderSaved();
          });
          item.append(open);
          historyHost.append(item);
        }
      }

      first.replaceChildren(new Option('Vælg første analyse', ''));
      second.replaceChildren(new Option('Vælg anden analyse', ''));
      for (const analysis of rows) {
        const label = `${formatDateTime(analysis.createdAt)} · ${analysis.videoTitle || 'Analyse'}`;
        first.add(new Option(label, analysis.ref));
        second.add(new Option(label, analysis.ref));
      }
      renderCompare();
    }

    periodSelect.addEventListener('change', render);
    first.addEventListener('change', renderCompare);
    second.addEventListener('change', renderCompare);
    const close = createElement('button', me.role === 'trainer' ? 'Tilbage til trænerens arbejde' : 'Luk Min udvikling');
    close.type = 'button';
    close.addEventListener('click', () => {
      if (me.role === 'trainer') showTrainerStep(trainerWorkflowStep);
      else panel.hidden = true;
    });
    panel.append(close);
    panel._renderProgress = render;
    render();
    return panel;
  }

  function openTrainerDevelopment() {
    if (!activeSwimmerRef) {
      say('Vælg en svømmer først.');
      return;
    }
    const swimmer = swimmers.find(item => item.ref === activeSwimmerRef);
    if (!swimmer) return;
    if (!trainerDevelopmentPanel) {
      trainerDevelopmentPanel = buildProgressPanel(activeSwimmerRef);
      document.querySelector('main')?.append(trainerDevelopmentPanel);
    } else if (trainerDevelopmentPanel._progressSwimmerRef !== activeSwimmerRef) {
      trainerDevelopmentPanel.remove();
      trainerDevelopmentPanel = buildProgressPanel(activeSwimmerRef);
      document.querySelector('main')?.append(trainerDevelopmentPanel);
    }
    trainerDevelopmentPanel._progressSwimmerRef = activeSwimmerRef;
    trainerDevelopmentPanel._renderProgress();
    const ids = [
      'accountPanel', 'videoChoiceSection', 'uploadSection',
      'videoSection', 'drawSection', 'measureSection',
      'saveStep', 'trainerArchiveSection', 'trainerAnalysisCompare',
      'legacyAnalysisCompare'
    ];
    for (const id of ids) $(id)?.setAttribute('hidden', '');
    trainerDevelopmentPanel.hidden = false;
  }

  function createSwimmerDashboard() {
    const main = document.querySelector('main');
    document.body.classList.add('sa-swimmer');
    const style = document.createElement('style');
    style.textContent = `
      .swimmer-navigation{display:grid;grid-column:1/-1;grid-template-columns:repeat(6,minmax(0,1fr));gap:10px;margin:0 0 4px}
      .swimmer-navigation button{min-height:58px;font-size:15px!important}
      .swimmer-navigation button[aria-selected="true"]{background:#7b71e0!important;color:#fff!important;border-color:#7b71e0!important}
      .swimmer-panel{min-width:0}
      .swimmer-panel>h2{font-size:clamp(21px,4vw,28px)}
      .swimmer-panel #uploadSection,.swimmer-panel #videoSection{margin:0}
      .swimmer-profile{display:grid;grid-template-columns:minmax(100px,180px) 1fr;gap:12px;margin:0}
      .swimmer-profile dt{font-weight:700}
      .swimmer-profile dd{margin:0}
      .swimmer-player-only #videoSection .swim-layout{grid-template-columns:1fr}
      .swimmer-player-only #videoSection .swim-rail{display:none!important}
      .swimmer-player-only #videoSectionHeading,.swimmer-player-only #analysisVideoHeader,
      .swimmer-player-only #backToVideoChoice,.swimmer-player-only #rotationIntervals,
      .swimmer-player-only #rotationInfo,.swimmer-player-only #timeInfo,
      .swimmer-player-only #videoSection>.note,
      .swimmer-player-only #videoSection>.row:not(#playbackControls),
      .swimmer-player-only #videoSection>label,.swimmer-player-only #seekGo{display:none!important}
      @media(max-width:700px){.swimmer-navigation{grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}.swimmer-navigation button{min-height:62px;font-size:14px!important}.swimmer-profile{grid-template-columns:1fr}}
    `;
    document.head.append(style);

    const nav = createElement('nav', undefined, 'swimmer-navigation');
    nav.setAttribute('aria-label', 'Personlig navigation');
    nav.setAttribute('role', 'tablist');
    const sections = [
      ['Forside', 'home'],
      ['Upload video', 'upload'],
      ['Mine analyser', 'analyses'],
      ['Mine videoer', 'videos'],
      ['Min udvikling', 'development'],
      ['Min profil', 'profile']
    ].map(([label, key]) => {
      const panel = createElement('section', undefined, 'card wide swimmer-panel');
      panel.id = `swimmer${key[0].toUpperCase()}${key.slice(1)}Panel`;
      panel.setAttribute('role', 'tabpanel');
      panel.setAttribute('aria-label', label);
      panel.append(createElement('h2', label));
      const button = createElement('button', label);
      button.type = 'button';
      button.id = `swimmer${key[0].toUpperCase()}${key.slice(1)}Tab`;
      button.setAttribute('role', 'tab');
      button.setAttribute('aria-controls', panel.id);
      button.addEventListener('click', () => {
        for (const section of sections) {
          section.panel.hidden = section.panel !== panel;
          section.button.setAttribute('aria-selected', String(section.button === button));
          section.button.tabIndex = section.button === button ? 0 : -1;
        }
      });
      nav.append(button);
      return {button, panel, key};
    });

    const home = sections.find(item => item.key === 'home').panel;
    home.append(createElement('p', `${me.name} · ${me.team || 'Intet hold'}`, 'swimmer-home-intro'));
    const shortcuts = createElement('div', undefined, 'swimmer-home-cards');
    for (const [label, key, description] of [
      ['Mine videoer', 'videos', 'Gennemse dit videoarkiv og afspil dine videoer.'],
      ['Upload video', 'upload', 'Tilføj en video fra din enhed eller optag en ny.'],
      ['Mine analyser', 'analyses', `${savedAnalyses.filter(analysis => analysis.status === 'Ny').length} nye analyser fra træneren.`]
    ]) {
      const card = createElement('article', undefined, 'swimmer-home-card');
      const summary = createElement('p', description);
      if (key === 'analyses') summary.id = 'swimmerNewAnalysisCount';
      card.append(createElement('h3', label), summary);
      const open = createElement('button', 'Åbn');
      open.type = 'button';
      open.addEventListener('click', () => sections.find(item => item.key === key)?.button.click());
      card.append(open);
      shortcuts.append(card);
    }
    home.append(shortcuts);

    const upload = sections.find(item => item.key === 'upload').panel;
    const uploadSection = $('uploadSection');
    upload.append(uploadSection);
    uploadSection.hidden = false;

    const analyses = sections.find(item => item.key === 'analyses').panel;
    analyses.append($('savedAnalyses'));

    const videos = sections.find(item => item.key === 'videos').panel;
    const videoSection = $('videoSection');
    videos.append($('videoCards'), videoSection);
    videoSection.hidden = true;
    videoSection.classList.add('swimmer-player-only');

    const development = sections.find(item => item.key === 'development').panel;
    const progress = buildProgressPanel(me.ref);
    development.replaceChildren(progress);
    progress._renderProgress();

    const profile = sections.find(item => item.key === 'profile').panel;
    const details = createElement('dl', undefined, 'swimmer-profile');
    for (const [label, value] of [
      ['Navn', me.name],
      ['Hold', me.team || 'Ikke angivet'],
      ['Kontostatus', me.approved ? 'Godkendt svømmer' : 'Afventer godkendelse'],
      ['Brugernavn', me.username || 'Ikke angivet']
    ]) {
      details.append(createElement('dt', label), createElement('dd', value));
    }
    const logout = createElement('button', 'Log ud');
    logout.type = 'button';
    logout.addEventListener('click', () => $('logout').click());
    profile.append(details, logout);

    main.prepend(...sections.map(item => item.panel));
    main.prepend(nav);
    nav.addEventListener('keydown', event => {
      const button = event.target.closest('[role="tab"]');
      if (!button) return;
      if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
      event.preventDefault();
      const current = sections.findIndex(item => item.button === button);
      const offset = event.key === 'ArrowRight' ? 1 : -1;
      const next = sections[(current + offset + sections.length) % sections.length];
      next.button.focus();
      next.button.click();
    });
    sections[0].button.click();
  }

  async function init() {
    try {
      me = (await api('/api/me')).user;
    } catch {
      location.replace('/portal');
      return;
    }

    $('accountPanel').hidden = me.role === 'swimmer';

    const heading = $('personalHeading');
    const accountHeading = $('accountHeading');
    $('accountName').hidden = true;
    if ($('trainerIdentity')) {
      $('trainerIdentity').textContent = me.role === 'trainer'
        ? `${me.name}${me.team ? ' · ' + me.team : ''}`
        : '';
      $('trainerIdentity').hidden = me.role !== 'trainer';
    }
    $('logout')?.addEventListener('click', async () => {
      try {
        await api('/api/logout', {method: 'POST'});
      } finally {
        location.replace('/portal');
      }
    });

    if (me.role === 'swimmer') {
      swimmers = [me];
      heading.textContent = 'SWIM ANALYTICS';
      accountHeading.textContent = 'Mine videoer';
      $('swimmerChooser').hidden = true;
      $('person').replaceChildren(new Option(me.name + ' · ' + (me.team || ''), me.ref));
      $('person').value = me.ref;
      $('videoSection').hidden = true;
      $('videoSectionHeading').hidden = false;
      $('videoSectionHeading').textContent = 'Afspil video';
      $('drawSection').hidden = true;
      $('measureSection').hidden = true;
      document.querySelector('[class="card wide"]:first-of-type')?.setAttribute('hidden', '');
      document.querySelector('header .note')?.setAttribute('hidden', '');
      document.querySelector('#history')?.closest('section')?.setAttribute('hidden', '');
      document.querySelector('main>section:last-of-type')?.setAttribute('hidden', '');
      $('teamFilter').closest('label').hidden = true;
      if ($('refreshProfiles')) $('refreshProfiles').hidden = true;
      document.body.classList.add('swimmer-player-only');
      renderSwimmers();
    } else if (me.role === 'trainer' && !me.approved) {
      swimmers = [{...me, name: me.name + ' (egen arbejdsprofil)', role: 'trainer'}];
      heading.textContent = 'Min profil – afventer trænergodkendelse';
      accountHeading.textContent = 'Afventer trænergodkendelse';
      $('swimmerChooser').hidden = true;
      $('person').replaceChildren(new Option(me.name, me.ref));
      $('person').value = me.ref;
      $('videoSection').hidden = false;
      $('videoSectionHeading').textContent = 'Afspil egen video';
      $('drawSection').hidden = true;
      $('measureSection').hidden = true;
      document.querySelector('[class="card wide"]:first-of-type')?.setAttribute('hidden', '');
      document.querySelector('#history')?.closest('section')?.setAttribute('hidden', '');
      $('teamFilter').closest('label').hidden = true;
      if ($('refreshProfiles')) $('refreshProfiles').hidden = true;
      document.body.classList.add('swimmer-player-only');
      $('accountName').insertAdjacentElement('afterend', $('uploadSection'));
      renderSwimmers();
    } else {
      heading.textContent = 'Trænerens arbejdsområde';
      accountHeading.textContent = 'Vælg svømmer';
      $('person').replaceChildren(new Option('Vælg svømmer', ''));
      const teams = (await api('/api/teams')).teams;
      for (const team of teams) {
        $('teamFilter').add(new Option(team, team));
      }
      await loadSwimmers();
      if (!$('seSwimmerDevelopment')) {
        const developmentButton = createElement('button', 'Se udvikling');
        developmentButton.type = 'button';
        developmentButton.id = 'seSwimmerDevelopment';
        developmentButton.addEventListener('click', openTrainerDevelopment);
        $('swimmerStatusLine')?.append(developmentButton);
      }
    }

    await loadArchive();
    await loadSaved();

    if (me.role === 'swimmer') {
      renderArchive();
      $('accountPanel').hidden = true;
      createSwimmerDashboard();
      for (const input of [$('file'), $('fileCamera')]) {
        input?.addEventListener('change', () => {
          const file = input.files?.[0];
          $('selectedUploadFile').textContent = file
            ? `Valgt fil: ${file.name} · ${(file.size / (1024 * 1024)).toFixed(1)} MB`
            : 'Ingen videofil valgt.';
        });
      }
    } else if (me.role === 'trainer' && !me.approved) {
      const panel = $('accountPanel');
      const saved = $('savedAnalyses');
      const controls = $('archiveControls');
      const summary = controls.nextElementSibling;
      const cards = $('videoCards');
      const archiveHeading = createElement('h2', 'Mit videoarkiv');
      const upload = $('uploadSection');
      upload.after(saved);
      const comparison = $('analysisCompare');
      if (comparison) saved.after(comparison);
      if (comparison) comparison.after(archiveHeading, controls);
      else saved.after(archiveHeading, controls);
      if (summary) controls.after(summary);
      if (summary) summary.after(cards);
      else controls.after(cards);
    }
    if (me.role === 'trainer' && me.approved) {
      ensureComparisonUI();
      const main = document.querySelector('main');
      const account = $('accountPanel');
      const choice = $('videoChoiceSection');
      const upload = $('uploadSection');
      const video = $('videoSection');
      const draw = $('drawSection');
      const measure = $('measureSection');
      const saveStep = $('saveStep');
      account.after(upload);
      upload.after(choice);
      upload.after(video);
      video.after(draw);
      draw.after(measure);
      measure.after(saveStep);

      const archive = createElement('section', undefined, 'card wide');
      archive.id = 'trainerArchiveSection';
      archive.append(createElement('h2', 'Videoarkiv og tidligere analyser'));
      const controls = $('archiveControls');
      const cards = $('videoCards');
      const saved = $('savedAnalyses');
      archive.append(controls, cards);
      archive.append(createElement('h3', 'Tidligere analyser'), saved);
      const comparison = $('trainerAnalysisCompare');
      if (comparison) {
        comparison._serverPlacement = true;
        saveStep.after(comparison);
        comparison.after(archive);
      } else {
        saveStep.after(archive);
      }

      const staticHistory = $('history')?.closest('section');
      if (staticHistory) staticHistory.hidden = true;
      $('legacyAnalysisCompare').hidden = true;
      $('videoChoiceSection').hidden = true;
      $('uploadSection').hidden = true;
      $('videoSection').hidden = true;
      $('drawSection').hidden = true;
      $('measureSection').hidden = true;
      $('saveStep').hidden = true;
      $('trainerProgress').hidden = true;
      $('trainerFloatingNav').hidden = true;
      $('quickAnalysisMode').hidden = true;
      $('testStatusSection').hidden = true;
      const workflowState = readTrainerWorkflowState();
      completedTrainerSteps.clear();
      workflowState.completedSteps.forEach(step => completedTrainerSteps.add(step));
      const swimmer = swimmers.find(item => item.ref === workflowState.swimmerRef);
      if (swimmer) {
        activeSwimmerRef = swimmer.ref;
        $('person').value = swimmer.ref;
        $('switchSwimmer').hidden = false;
        renderArchive();
        renderSaved();
      }
      const selectedVideo = archiveVideos.find(video =>
        video.ref === workflowState.videoRef
        && video.swimmerRef === activeSwimmerRef
      );
      if (selectedVideo && activeSwimmerRef) {
        $('archive').value = selectedVideo.ref;
        $('analysisVideo').value = selectedVideo.ref;
        await openArchiveVideo(false);
        showTrainerStep(workflowState.step, false);
      } else if (activeSwimmerRef) {
        if (activeSwimmerRef) completedTrainerSteps.add(1);
        showTrainerStep(workflowState.step, false);
      } else if (/^#step-\d+$/.test(location.hash)) {
        showTrainerStep(workflowState.step, false);
      } else {
        showTrainerStudio();
      }
    }

    say('Klar. Vælg en svømmer og en video.');
  }

  // Events.

  videoSort.addEventListener('change', renderArchive);

  $('teamFilter').addEventListener('change', () => {
    $('person').replaceChildren(new Option('Vælg svømmer', ''));
    loadSwimmers().catch(error => say(error.message));
  });

  if ($('refreshProfiles')) $('refreshProfiles').addEventListener('click', () => {
    loadSwimmers().catch(error => say(error.message));
  });
  if ($('refreshArchive')) $('refreshArchive').addEventListener('click', () => {
    loadArchive().catch(error => say(error.message));
  });
  if ($('refreshSaved')) $('refreshSaved').addEventListener('click', () => {
    loadSaved().catch(error => say(error.message));
  });

  $('person').addEventListener('change', () => {
    if (activeSwimmerRef && activeSwimmerRef !== $('person').value &&
      (window.asLatestAnalysis?.() || window.asHasUnsavedWork?.()) &&
      !confirm('Der er analysearbejde, der ikke er gemt. Skift svømmer alligevel?')) {
      $('person').value = activeSwimmerRef;
      return;
    }
    activeSwimmerRef = null;
    $('videoChoiceSection').hidden = true;
    $('uploadSection').hidden = true;
    $('videoSection').hidden = true;
    $('drawSection').hidden = true;
    $('measureSection').hidden = true;
    window.asResetAfterSave?.();
    videoId = null;
    persistTrainerWorkflowState();
    const video = $('video');
    video.pause();
    video.removeAttribute('src');
    video.load();
    renderSaved();
    renderArchive();
    if (me.role === 'trainer' && me.approved) showTrainerStep(1);
  });
  $('chooseSwimmer')?.addEventListener('click', () => {
    if (!$('person').value) {
      say('Vælg en svømmer først.');
      return;
    }
    if (activeSwimmerRef && activeSwimmerRef !== $('person').value &&
      (window.asLatestAnalysis?.() || window.asHasUnsavedWork?.()) &&
      !confirm('Der er analysearbejde, der ikke er gemt. Skift svømmer alligevel?')) return;
    activeSwimmerRef = $('person').value;
    persistTrainerWorkflowState();
    completedTrainerSteps.add(1);
    $('swimmerStatusLine').hidden = false;
    $('activeSwimmerStatus').textContent =
      `${currentSwimmerName()} · ${swimmers.find(item => item.ref === activeSwimmerRef)?.team || 'Intet hold'}`;
    showTrainerStep(2);
    $('switchSwimmer').hidden = false;
    $('videoChoiceSection').hidden = false;
    $('uploadSection').hidden = false;
    $('videoSection').hidden = true;
    $('drawSection').hidden = true;
    $('measureSection').hidden = true;
    videoId = null;
    const selectedVideo = $('video');
    selectedVideo.pause();
    selectedVideo.removeAttribute('src');
    selectedVideo.load();
    window.asResetAfterSave?.();
    renderSaved();
    renderArchive();
    say('Svømmer valgt. Vælg eller upload en video som næste trin.');
  });
  $('openAnalysisArchive')?.addEventListener('click', () => {
    if (!activeSwimmerRef) {
      say('Vælg en svømmer for at se analysearkivet.');
      return;
    }
    const archive = $('trainerArchiveSection');
    if (archive) {
      archive.hidden = false;
      archive.scrollIntoView({behavior: 'smooth', block: 'start'});
    } else {
      renderSaved();
      $('savedAnalysesPanel').hidden = false;
    }
  });
  $('statusSwitchSwimmer')?.addEventListener('click', () => {
    $('switchSwimmer')?.click();
  });
  $('switchSwimmer')?.addEventListener('click', () => {
    if ((window.asLatestAnalysis?.() || window.asHasUnsavedWork?.()) &&
      !confirm('Der er analysearbejde, der ikke er gemt. Skift svømmer alligevel?')) return;
    activeSwimmerRef = null;
    $('person').value = '';
    $('switchSwimmer').hidden = true;
    $('videoChoiceSection').hidden = true;
    $('uploadSection').hidden = true;
    $('videoSection').hidden = true;
    $('drawSection').hidden = true;
    $('measureSection').hidden = true;
    window.asResetAfterSave?.();
    videoId = null;
    persistTrainerWorkflowState();
    const video = $('video');
    video.pause();
    video.removeAttribute('src');
    video.load();
    renderSaved();
    renderArchive();
    showTrainerStep(1);
    say('Vælg en anden svømmer.');
  });
  $('statusSwitchSwimmer')?.addEventListener('click', () => {
    $('switchSwimmer')?.click();
  });

  $('archive').addEventListener('change', openArchiveVideo);
  $('analysisVideo')?.addEventListener('change', () => {
    $('archive').value = $('analysisVideo').value;
  });
  $('openAnalysisVideo')?.addEventListener('click', () => {
    if (!$('analysisVideo')?.value) {
      say('Vælg en eksisterende video først.');
      return;
    }
    $('archive').value = $('analysisVideo').value;
    $('archive').dispatchEvent(new Event('change'));
  });

  $('cameraStart')?.addEventListener('click', async () => {
    const preview = $('cameraPreview');
    const unsupported = $('cameraUnsupported');
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      unsupported.hidden = false;
      unsupported.textContent = 'Direkte kameraoptagelse understøttes ikke af denne browser. Brug filvælgeren eller alternativerne på enheden.';
      return;
    }
    try {
      cameraStream = await navigator.mediaDevices.getUserMedia({
        video: {facingMode: {ideal: 'environment'}},
        audio: true
      });
      preview.srcObject = cameraStream;
      preview.hidden = false;
      await preview.play().catch(() => {});
      cameraChunks = [];
      const preferred = ['video/mp4', 'video/webm;codecs=vp8,opus'].find(type => MediaRecorder.isTypeSupported(type));
      cameraRecorder = preferred
        ? new MediaRecorder(cameraStream, {mimeType: preferred})
        : new MediaRecorder(cameraStream);
      cameraRecorder.addEventListener('dataavailable', event => {
        if (event.data?.size) cameraChunks.push(event.data);
      });
      cameraRecorder.addEventListener('stop', () => {
        const mime = cameraRecorder.mimeType || 'video/webm';
        const extension = mime.includes('mp4') ? 'mp4' : 'webm';
        const blob = new Blob(cameraChunks, {type: mime});
        cameraRecordedFile = new File([blob], `Kameraoptagelse-${new Date().toISOString().replace(/[:.]/g, '-')}.${extension}`, {type: mime});
        preview.srcObject = null;
        preview.src = URL.createObjectURL(blob);
        preview.hidden = false;
        $('videoTitle').value = $('videoTitle').value || 'Kameraoptagelse';
        $('uploadStatus').textContent = 'Optagelsen er klar. Angiv titel og tryk Upload video.';
        $('selectedUploadFile').textContent =
          `Valgt fil: ${cameraRecordedFile.name} · ${(cameraRecordedFile.size / (1024 * 1024)).toFixed(1)} MB`;
        $('cameraStop').hidden = true;
        $('cameraStart').hidden = false;
      }, {once: true});
      cameraRecorder.start();
      $('cameraStart').hidden = true;
      $('cameraStop').hidden = false;
      unsupported.hidden = true;
      $('uploadStatus').textContent = 'Optagelse starter nu…';
    } catch (error) {
      cameraStream?.getTracks().forEach(track => track.stop());
      cameraStream = null;
      preview.srcObject = null;
      preview.hidden = true;
      unsupported.hidden = false;
      unsupported.textContent = 'Kameraadgang blev ikke givet eller er utilgængelig. Kontrollér browserens tilladelser, eller vælg en videofil i stedet.';
    }
  });

  $('cameraStop')?.addEventListener('click', () => {
    if (cameraRecorder?.state === 'recording') cameraRecorder.stop();
    cameraStream?.getTracks().forEach(track => track.stop());
    cameraStream = null;
  });
  if ($('cameraStart')) $('cameraStart').hidden = false;

  $('uploadVideo').addEventListener('click', uploadVideo);
  $('toSaveStep')?.addEventListener('click', () => {
    if (!videoId) {
      say('Vælg en video, før du går til gem og afslut.');
      showTrainerStep(2);
      return;
    }
    completedTrainerSteps.add(4);
    showTrainerStep(4);
  });
  $('openComparisonStep')?.addEventListener('click', () => {
    completedTrainerSteps.add(3);
    showTrainerStep(5);
  });
  $('saveAndDataStep')?.addEventListener('click', () => {
    completedTrainerSteps.add(3);
    showTrainerStep(4);
  });
  $('saveAndCompareStep')?.addEventListener('click', () => {
    completedTrainerSteps.add(4);
    showTrainerStep(5);
  });
  $('reviewAnalysisStep')?.addEventListener('click', () => {
    completedTrainerSteps.add(5);
    showTrainerStep(6);
  });
  $('skipComparisonStep')?.addEventListener('click', () => {
    completedTrainerSteps.add(5);
    showTrainerStep(6);
  });

  $('trainerFloatingNavBack')?.addEventListener('click', () => {
    if (trainerWorkflowStep === 1) {
      showTrainerStudio();
    } else {
      showTrainerStep(Math.max(1, trainerWorkflowStep - 1));
    }
  });
  $('trainerFloatingNavNext')?.addEventListener('click', () => {
    if (trainerWorkflowStep === 1) {
      if (!activeSwimmerRef) {
        $('chooseSwimmer')?.click();
      } else {
        showTrainerStep(2);
      }
    } else if (trainerWorkflowStep === 2) {
      if (!videoId) say('Vælg eller upload en video først.');
      else showTrainerStep(3);
    } else if (trainerWorkflowStep === 3) {
      completedTrainerSteps.add(3);
      showTrainerStep(4);
    } else if (trainerWorkflowStep === 4) {
      completedTrainerSteps.add(4);
      showTrainerStep(5);
    } else if (trainerWorkflowStep === 5) {
      completedTrainerSteps.add(5);
      showTrainerStep(6);
    } else {
      $('saveFinalAnalysis')?.click();
    }
  });

  $('trainerProgress')?.addEventListener('click', event => {
    const button = event.target.closest('[data-step]');
    if (!button) return;
    showTrainerStep(Number(button.dataset.step));
  });
  $('backToVideoChoice')?.addEventListener('click', () => showTrainerStep(2));

  window.addEventListener('popstate', event => {
    if (me?.role === 'trainer' && me.approved) {
      if (location.hash === '#studio' || event.state?.trainerStudio) {
        showTrainerStudio();
        return;
      }
      const step = event.state?.trainerStep
        || Number((location.hash.match(/step-(\d+)/)?.[1]) || 1);
      showTrainerStep(step, false);
    }
  });

  window.addEventListener('beforeunload', event => {
    if (me?.role === 'trainer' && me.approved
      && (window.asLatestAnalysis?.() || window.asHasUnsavedWork?.())) {
      event.preventDefault();
      event.returnValue = '';
    }
  });

  $('saveFinalAnalysis')?.addEventListener('click', async () => {
    if ($('saveFinalAnalysis').disabled) return;
    if (!window.asLatestAnalysis?.()) {
      $('save').click();
    }
    const analysis = window.asLatestAnalysis?.();
    if (!analysis) {
      $('saveFinalStatus').textContent =
        'Tag først et stilbillede eller tilføj analysearbejde.';
      return;
    }

    $('saveFinalAnalysis').disabled = true;
    $('saveFinalStatus').textContent = 'Gemmer analysen og afventer serverbekræftelse…';
    try {
      const result = await new Promise((resolve, reject) => {
        const timeout = setTimeout(
          () => reject(new Error('Ingen bekræftelse fra serveren')),
          12000
        );
        window.dispatchEvent(new CustomEvent('swim:save-final', {
          detail: {
            analysis,
            swimmer: activeSwimmerRef,
            resolve: value => {
              clearTimeout(timeout);
              resolve(value);
            },
            reject: error => {
              clearTimeout(timeout);
              reject(error);
            }
          }
        }));
      });
      if (!result?.saved) throw new Error('Serveren bekræftede ikke lagringen.');
      window.asResetAfterSave?.();
      await loadSaved();
      $('saveFinalStatus').textContent =
        'Analyse gemt på serveren. Analysearbejdet er nulstillet.';
      if ($('saveSuccessActions')) $('saveSuccessActions').hidden = true;
      completedTrainerSteps.add(4);
      updateTrainerProgress();
      videoId = null;
      showTrainerStep(1);
    } catch (error) {
      $('saveFinalStatus').textContent =
        'Analysen blev ikke gemt: ' + error.message +
        ' Alle felter, markeringer og stilbilleder er bevaret.';
    } finally {
      $('saveFinalAnalysis').disabled = false;
    }
  });

  $('newVideoAction')?.addEventListener('click', () => {
    $('saveSuccessActions').hidden = true;
    showTrainerStep(2);
  });
  $('newSwimmerAction')?.addEventListener('click', () => {
    $('saveSuccessActions').hidden = true;
    $('switchSwimmer')?.click();
  });
  $('historyAction')?.addEventListener('click', () => showTrainerStep(5));

  $('coachStudioButton')?.addEventListener('click', () => {
    showTrainerStep(1);
  });

  window.addEventListener('pagehide', () => {
    if (loadedUrl) URL.revokeObjectURL(loadedUrl);
  });

  init().catch(error => {
    say('Opstartsfejl: ' + error.message);
  });
}
