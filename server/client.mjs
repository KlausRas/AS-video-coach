// SWIM ANALYTICS v0.9.9
// Client for the authenticated local backend.

if (location.pathname === '/app') {
  const $ = id => document.getElementById(id);

  let me = null;
  let videoId = null;
  let swimmers = [];
  let archiveVideos = [];
  let savedAnalyses = [];
  let loadedUrl = null;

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

  // Searchable swimmer overview.

  const searchLabel = createElement('label', 'Søg efter svømmer');
  const searchInput = document.createElement('input');

  searchInput.type = 'search';
  searchInput.id = 'swimmerSearch';
  searchInput.placeholder = 'Søg på navn eller hold';
  searchInput.autocomplete = 'off';

  searchLabel.append(searchInput);

  const personSelect = $('person');

  personSelect.closest('label').before(searchLabel);

  const swimmerSummary = createElement('p', '', 'note');
  searchLabel.after(swimmerSummary);

  function renderSwimmers() {
    const previous = personSelect.value;
    const query = searchInput.value.trim().toLocaleLowerCase('da-DK');

    const matches = swimmers
      .filter(swimmer => {
        const text = `${swimmer.name} ${swimmer.team || ''}`;
        return text.toLocaleLowerCase('da-DK').includes(query);
      })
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

    swimmerSummary.textContent =
      `${matches.length} svømmer(e) i oversigten`;

    if (!matches.length) {
      say('Ingen svømmere matcher søgningen.');
    }
  }

  // Improved video archive.

  const archiveLabel = $('archive').closest('label');

  const archiveControls = createElement('div');
  archiveControls.style.cssText =
    'display:flex;flex-wrap:wrap;gap:12px;margin:12px 0';

  const videoSort = document.createElement('select');
  videoSort.id = 'videoSort';

  [
    ['newest', 'Nyeste videoer først'],
    ['oldest', 'Ældste videoer først'],
    ['name', 'Svømmernavn A-Å']
  ].forEach(([value, label]) => {
    videoSort.add(new Option(label, value));
  });

  const videoSortLabel = createElement('label', 'Sortér videoarkiv');
  videoSortLabel.append(videoSort);

  const videoSearch = document.createElement('input');
  videoSearch.type = 'search';
  videoSearch.placeholder = 'Søg i videoarkiv';

  const videoSearchLabel = createElement('label', 'Find video');
  videoSearchLabel.append(videoSearch);

  archiveControls.append(videoSortLabel, videoSearchLabel);
  archiveLabel.before(archiveControls);

  const archiveSummary = createElement('p', '', 'note');
  archiveLabel.after(archiveSummary);

  function swimmerName(id) {
    return swimmers.find(swimmer => swimmer.ref === id)?.name
      || 'Svømmer';
  }

  function renderArchive() {
    const selected = $('archive').value;
    const query = videoSearch.value.trim().toLocaleLowerCase('da-DK');
    const team = $('teamFilter').value;

    const visible = archiveVideos
      .filter(video => {
        const swimmer = swimmers.find(
          item => item.ref === video.swimmerRef
        );

        if (me.role !== 'swimmer' && team && !swimmer) {
          return false;
        }

        const name = swimmerName(video.swimmerRef);

        return name.toLocaleLowerCase('da-DK').includes(query);
      })
      .sort((a, b) => {
        if (videoSort.value === 'name') {
          return swimmerName(a.swimmerRef).localeCompare(
            swimmerName(b.swimmerRef), 'da-DK'
          );
        }

        const direction = videoSort.value === 'oldest' ? 1 : -1;

        return direction * (
          new Date(a.createdAt).getTime()
          - new Date(b.createdAt).getTime()
        );
      });

    $('archive').replaceChildren(
      new Option('Vælg video', '')
    );

    for (const video of visible) {
      const name = swimmerName(video.swimmerRef);
      const date = formatDate(video.createdAt);
      const size = Math.round(video.bytes / 1024 / 1024 * 10) / 10;

      $('archive').add(
        new Option(
          `${name} · ${date} · ${size} MB`,
          video.ref
        )
      );
    }

    if (visible.some(video => video.ref === selected)) {
      $('archive').value = selected;
    }

    archiveSummary.textContent =
      `${visible.length} video(er) i arkivet`;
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

    const selected = $('person').value;

    const rows = savedAnalyses
      .filter(analysis => analysis.swimmerRef === selected)
      .sort((a, b) =>
        String(b.createdAt || '').localeCompare(
          String(a.createdAt || '')
        )
      );

    if (!rows.length) {
      host.textContent = 'Ingen gemte analyser for denne svømmer.';
      return;
    }

    const heading = createElement(
      'p',
      `${rows.length} gemte analyser`,
      'note'
    );

    host.append(heading);

    for (const analysis of rows) {
      const card = createElement('article');

      card.style.cssText =
        'border:1px solid #d7d4cc;' +
        'border-radius:12px;padding:14px;margin:12px 0';

      const date = createElement(
        'strong',
        formatDate(analysis.createdAt)
      );

      const comment = createElement(
        'p',
        analysis.comment || 'Ingen kommentar'
      );

      card.append(date, comment);

      if (analysis.hasImage) {
        const image = document.createElement('img');

        image.src = '/api/analyses/' +
          encodeURIComponent(analysis.ref) + '/image';

        image.alt = 'Gemt annoteret stilbillede';
        image.loading = 'lazy';

        image.style.cssText =
          'display:block;max-width:100%;max-height:260px;' +
          'border-radius:9px;margin:10px 0';

        card.append(image);
      }

      const openButton = createElement(
        'button',
        'Åbn tilhørende video'
      );

      openButton.type = 'button';

      openButton.addEventListener('click', async () => {
        try {
          await loadArchive();

          const option = [...$('archive').options].find(
            item => item.value === analysis.videoRef
          );

          if (!option) {
            say('Videoen findes ikke i den aktuelle arkivvisning.');
            return;
          }

          $('archive').value = analysis.videoRef;

          window.asPendingRotationRules =
            analysis.rotationRules || [];

          $('archive').dispatchEvent(new Event('change'));

          say('Video og rotationsregler indlæses.');
        } catch (error) {
          say(error.message);
        }
      });

      card.append(openButton);
      host.append(card);
    }
  }

  async function loadSaved() {
    savedAnalyses = (await api('/api/analyses')).analyses;
    renderSaved();
  }

  async function openArchiveVideo() {
    const id = $('archive').value;

    if (!id) return;

    try {
      const response = await fetch(
        '/api/videos/' + encodeURIComponent(id) + '/file',
        { credentials: 'same-origin' }
      );

      if (!response.ok) {
        throw new Error('Ingen adgang til videoen');
      }

      const blob = await response.blob();

      if (loadedUrl) {
        URL.revokeObjectURL(loadedUrl);
      }

      loadedUrl = URL.createObjectURL(blob);

      const video = $('video');

      video.pause();
      video.src = loadedUrl;
      video.muted = true;

      $('sound').textContent = '🔇 Lyd fra';
      $('sound').setAttribute('aria-pressed', 'false');

      window.asRestoreRotation?.(
        window.asPendingRotationRules || []
      );

      window.asPendingRotationRules = null;

      videoId = id;

      const entry = archiveVideos.find(item => item.ref === id);

      if (entry) {
        const option = [...$('person').options].find(
          item => item.value === entry.swimmerRef
        );

        if (option) {
          $('person').value = entry.swimmerRef;
          renderSaved();
        }
      }

      say('Video klar til analyse.');
    } catch (error) {
      say(error.message);
    }
  }

  async function uploadVideo(event) {
    const file = event.target.files?.[0];
    const swimmerRef = $('person').value;

    if (!file || !swimmerRef) return;

    videoId = null;

    if (!confirm('Gem denne testvideo på den lokale backend?')) {
      say('Upload annulleret.');
      return;
    }

    try {
      const result = await api(
        '/api/videos?swimmerRef=' +
          encodeURIComponent(swimmerRef),
        {
          method: 'POST',
          headers: { 'Content-Type': file.type },
          body: file
        }
      );

      videoId = result.video.ref;

      await loadArchive();

      say('Video gemt på serveren.');
    } catch (error) {
      say('Uploadfejl: ' + error.message);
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
        rotationRules: analysis.rotationRules || [],
        image: analysis.image
      };

      const result = await api('/api/analyses', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
      });

      say(
        'Analyse gemt på serveren: ' +
        result.analysis.ref.slice(0, 8)
      );

      await loadSaved();
    } catch (error) {
      say('Analysen blev ikke gemt: ' + error.message);
    }
  }

  async function init() {
    try {
      me = (await api('/api/me')).user;
    } catch {
      location.replace('/portal');
      return;
    }

    $('accountPanel').hidden = false;

    $('accountName').textContent =
      'Logget ind: ' + me.name + ' (' + me.role + ')';

    if (me.role === 'swimmer') {
      swimmers = [me];

      $('teamFilter').closest('label').hidden = true;
      $('refreshProfiles').hidden = true;
      searchLabel.hidden = true;

      renderSwimmers();
    } else if (me.role === 'trainer' && !me.approved) {
      swimmers = [{...me, name: me.name + ' (egen arbejdsprofil)', role: 'trainer'}];

      $('teamFilter').closest('label').hidden = true;
      $('refreshProfiles').hidden = true;
      searchLabel.hidden = true;

      renderSwimmers();
    } else {
      const teams = (await api('/api/teams')).teams;

      for (const team of teams) {
        $('teamFilter').add(new Option(team, team));
      }

      await loadSwimmers();
    }

    await loadArchive();
    await loadSaved();

    say('Klar. Vælg en svømmer og en video.');
  }

  // Events.

  searchInput.addEventListener('input', () => {
    renderSwimmers();
    renderSaved();
  });

  videoSearch.addEventListener('input', renderArchive);
  videoSort.addEventListener('change', renderArchive);

  $('teamFilter').addEventListener('change', () => {
    loadSwimmers().catch(error => say(error.message));
  });

  $('refreshProfiles').addEventListener('click', () => {
    loadSwimmers().catch(error => say(error.message));
  });

  $('refreshArchive').addEventListener('click', () => {
    loadArchive().catch(error => say(error.message));
  });

  $('refreshSaved').addEventListener('click', () => {
    loadSaved().catch(error => say(error.message));
  });

  $('person').addEventListener('change', renderSaved);

  $('archive').addEventListener('change', openArchiveVideo);

  $('file').addEventListener('change', uploadVideo);

  window.addEventListener('pagehide', () => {
    if (loadedUrl) URL.revokeObjectURL(loadedUrl);
  });

  init().catch(error => {
    say('Opstartsfejl: ' + error.message);
  });
}
