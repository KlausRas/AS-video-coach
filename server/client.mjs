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

  // Professional video archive.

  const archiveControls = $('archiveControls');
  archiveControls.style.cssText =
    'display:flex;flex-wrap:wrap;gap:12px;margin:12px 0';

  const videoSort = document.createElement('select');
  videoSort.id = 'videoSort';
  [
    ['newest', 'Nyeste videoer først'],
    ['oldest', 'Ældste videoer først'],
    ['title', 'Alfabetisk efter titel'],
    ['name', 'Svømmernavn A-Å']
  ].forEach(([value, label]) => {
    videoSort.add(new Option(label, value));
  });
  const videoSortLabel = createElement('label', 'Sortér videoarkiv');
  videoSortLabel.append(videoSort);

  const videoSearch = document.createElement('input');
  videoSearch.type = 'search';
  videoSearch.placeholder = 'Titel eller svømmer';
  const videoSearchLabel = createElement('label', 'Søg i videoarkiv');
  videoSearchLabel.append(videoSearch);

  archiveControls.append(videoSearchLabel, videoSortLabel);

  const archiveSummary = createElement('p', '', 'note');
  archiveControls.after(archiveSummary);

  function swimmerName(id) {
    return swimmers.find(swimmer => swimmer.ref === id)?.name
      || 'Svømmer';
  }

  function renderArchive() {
    const selected = $('archive').value;
    const query = videoSearch.value.trim().toLocaleLowerCase('da-DK');
    const team = $('teamFilter').value;
    const selectedPerson = $('person').value;

    const visible = archiveVideos
      .filter(video => {
        const swimmer = swimmers.find(
          item => item.ref === video.swimmerRef
        );
        if (team && video.team !== team) return false;
        if (selectedPerson && video.swimmerRef !== selectedPerson) return false;
        const name = swimmerName(video.swimmerRef);
        const title = String(video.title || '').toLocaleLowerCase('da-DK');
        return name.toLocaleLowerCase('da-DK').includes(query)
          || title.includes(query);
      })
      .sort((a, b) => {
        if (videoSort.value === 'name') {
          return swimmerName(a.swimmerRef).localeCompare(
            swimmerName(b.swimmerRef), 'da-DK'
          );
        }
        if (videoSort.value === 'title') {
          return String(a.title || '').localeCompare(String(b.title || ''), 'da-DK');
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
      $('archive').add(
        new Option(video.title || 'Video uden titel', video.ref)
      );
    }

    if (visible.some(video => video.ref === selected)) {
      $('archive').value = selected;
    }

    archiveSummary.textContent =
      `${visible.length} video(er) i arkivet`;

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

      const open = createElement('button', 'Åbn video');
      open.type = 'button';
      open.addEventListener('click', () => {
        $('archive').value = video.ref;
        $('archive').dispatchEvent(new Event('change'));
      });
      body.append(title, details, open);

      const canEdit = me.role === 'trainer' && me.approved
        || video.ownerRef === me.ref;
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

      if (analysis.status === 'Ny') {
        card.style.border = '3px solid #c62847';
        card.style.background = '#fff4f6';
      }

      const date = createElement(
        'strong',
        formatDate(analysis.createdAt)
      );

      const videoTitle = createElement(
        'p',
        'Video: ' + (analysis.videoTitle || 'Video uden titel')
      );

      const status = createElement(
        'p',
        'Læsestatus: ' + (analysis.status || 'Ny')
      );

      card.append(date, videoTitle, status);

      const feedback = [
        ['Teknisk kommentar', analysis.comment],
        ['Det fungerer godt', analysis.worksWell],
        ['Det kan forbedres', analysis.improve],
        ['Fokus til næste træning', analysis.nextFocus]
      ].filter(([, value]) => value);

      if (feedback.length) {
        for (const [label, value] of feedback) {
          const line = createElement('p');
          const strong = createElement('strong', label + ': ');
          line.append(strong, document.createTextNode(value));
          card.append(line);
        }
      } else {
        card.append(createElement('p', 'Ingen feedback registreret.'));
      }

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
          if (me.role === 'swimmer') {
            await api('/api/analyses/' + encodeURIComponent(analysis.ref) + '/open', {
              method: 'POST'
            });
            await loadSaved();
          }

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
      if (me.role === 'swimmer') {
        const archiveButton = createElement(
          'button',
          analysis.status === 'Arkiveret' ? 'Genåbn analyse' : 'Arkivér analyse'
        );
        archiveButton.type = 'button';
        archiveButton.style.marginTop = '8px';
        archiveButton.addEventListener('click', async () => {
          try {
            if (analysis.status === 'Arkiveret') {
              await api('/api/analyses/' + encodeURIComponent(analysis.ref) + '/open', {
                method: 'POST'
              });
              say('Analysen er genåbnet.');
            } else {
              await api('/api/analyses/' + encodeURIComponent(analysis.ref) + '/archive', {
                method: 'POST'
              });
              say('Analysen er arkiveret.');
            }
            await loadSaved();
          } catch (error) {
            say(error.message);
          }
        });
        card.append(archiveButton);
      }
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
    const titleInput = $('videoTitle');
    const title = titleInput.value.trim();
    if (title && (title.length < 3 || title.length > 100)) {
      say('Videotitlen skal være på 3-100 tegn.');
      return;
    }

    videoId = null;

    if (!confirm('Gem denne testvideo på den lokale backend?')) {
      say('Upload annulleret.');
      return;
    }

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
        const thumbUrl = URL.createObjectURL(file);
        const thumbVideo = document.createElement('video');
        thumbVideo.preload = 'metadata';
        thumbVideo.muted = true;
        thumbVideo.playsInline = true;
        thumbVideo.src = thumbUrl;
        await new Promise(resolve => {
          thumbVideo.onloadedmetadata = resolve;
          thumbVideo.onerror = resolve;
          setTimeout(resolve, 3000);
        });
        const seekTime = Number.isFinite(thumbVideo.duration)
          ? Math.min(1, Math.max(0, thumbVideo.duration * 0.05))
          : 0;
        await new Promise(resolve => {
          if (thumbVideo.readyState >= 2) return resolve();
          thumbVideo.onseeked = resolve;
          thumbVideo.onerror = resolve;
          thumbVideo.currentTime = seekTime;
          setTimeout(resolve, 3000);
        });
        const canvas = document.createElement('canvas');
        canvas.width = 640;
        canvas.height = 360;
        const context = canvas.getContext('2d');
        if (thumbVideo.videoWidth && thumbVideo.videoHeight) {
          const scale = Math.min(640 / thumbVideo.videoWidth, 360 / thumbVideo.videoHeight);
          const width = thumbVideo.videoWidth * scale;
          const height = thumbVideo.videoHeight * scale;
          context.fillStyle = '#091d2d';
          context.fillRect(0, 0, 640, 360);
          context.drawImage(thumbVideo, (640 - width) / 2, (360 - height) / 2, width, height);
          await api(
            '/api/videos/' + encodeURIComponent(videoId) + '/thumbnail',
            {
              method: 'POST',
              headers: {'Content-Type': 'application/json'},
              body: JSON.stringify({image: canvas.toDataURL('image/png')})
            }
          );
        }
        URL.revokeObjectURL(thumbUrl);
      } catch {
        // Thumbnail generation is optional and must not invalidate the upload.
      }

      await loadArchive();

      $('videoTitle').value = '';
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

  $('person').addEventListener('change', () => {
    renderSaved();
    renderArchive();
  });

  $('archive').addEventListener('change', openArchiveVideo);

  $('file').addEventListener('change', uploadVideo);

  window.addEventListener('pagehide', () => {
    if (loadedUrl) URL.revokeObjectURL(loadedUrl);
  });

  init().catch(error => {
    say('Opstartsfejl: ' + error.message);
  });
}
