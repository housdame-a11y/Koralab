/**
 * settings.module.js — personalization hub: appearance (mode + accent),
 * live-data provider, preferred competitions/teams, notifications,
 * language, and local-data management (export / clear). Everything
 * here reads and writes through KH.Storage; nothing is sent off-device.
 */
(function (KH) {
  'use strict';
  const { dom } = KH;

  const LANGUAGES = [
    ['en', 'English'], ['es', 'Español'], ['fr', 'Français'],
    ['de', 'Deutsch'], ['pt', 'Português'], ['ar', 'العربية'],
  ];

  function switchHtml(id, label, checked) {
    return `
      <div class="switch-row">
        <span>${label}</span>
        <button class="switch ${checked ? 'is-on' : ''}" id="${id}" role="switch" aria-checked="${checked}"></button>
      </div>`;
  }

  function accentSwatchHtml(name, active) {
    return `<button class="accent-swatch accent-swatch--${name} ${active ? 'is-active' : ''}" data-accent-choice="${name}" aria-label="${name} accent"></button>`;
  }

  function multiSelectHtml(id, options, selected) {
    return `
      <div class="chip-select" id="${id}">
        ${options.map((o) => `<button type="button" class="tab ${selected.includes(o.value) ? 'is-active' : ''}" data-chip="${o.value}">${dom.escapeHtml(o.label)}</button>`).join('')}
      </div>`;
  }

  function render(container) {
    const settings = KH.Storage.get(KH.Storage.KEYS.SETTINGS);
    const themePref = KH.Theme.get();
    const accent = KH.Theme.getAccent();
    const compOptions = KH.SAMPLE.competitions.map((c) => ({ value: c.code, label: c.name }));
    const teamOptions = KH.SAMPLE.teams.map((t) => ({ value: t.id, label: t.name }));

    dom.render(container, `
      <div class="section__head"><h2 class="section__title">Settings</h2></div>

      <section class="section">
        <h3 class="settings-subhead">Appearance</h3>
        <div class="card">
          <div class="field">
            <label for="theme-select">Mode</label>
            <select id="theme-select">
              <option value="dark" ${themePref === 'dark' ? 'selected' : ''}>Dark (floodlight)</option>
              <option value="light" ${themePref === 'light' ? 'selected' : ''}>Light (matchday)</option>
              <option value="system" ${themePref === 'system' ? 'selected' : ''}>Match system</option>
            </select>
          </div>
          <div class="field">
            <label>Theme color</label>
            <div class="accent-row">
              ${accentSwatchHtml('amber', accent === 'amber')}
              ${accentSwatchHtml('emerald', accent === 'emerald')}
              ${accentSwatchHtml('sky', accent === 'sky')}
              ${accentSwatchHtml('crimson', accent === 'crimson')}
              ${accentSwatchHtml('violet', accent === 'violet')}
            </div>
          </div>
          <div class="field">
            <label for="language-select">Language</label>
            <select id="language-select">
              ${LANGUAGES.map(([v, l]) => `<option value="${v}" ${settings.language === v ? 'selected' : ''}>${l}</option>`).join('')}
            </select>
          </div>
        </div>
      </section>

      <section class="section">
        <h3 class="settings-subhead">Personalization</h3>
        <div class="card">
          <div class="field">
            <label>Preferred competitions</label>
            ${multiSelectHtml('preferred-comps', compOptions, settings.preferredCompetitions)}
          </div>
          <div class="field">
            <label>Preferred teams</label>
            ${multiSelectHtml('preferred-teams', teamOptions, settings.preferredTeams)}
          </div>
        </div>
      </section>

      <section class="section">
        <h3 class="settings-subhead">Live data source</h3>
        <div class="card">
          <p class="text-muted" style="font-size:var(--fs-sm); margin-bottom:var(--sp-4);">
            KoraHub shows a fictional demo season until this is set up. <strong>TheSportsDB</strong> works immediately —
            no proxy needed. <strong>football-data.org</strong> and <strong>API-Football</strong> are blocked by
            browsers unless you deploy the included proxy (<code>/proxy/korahub-proxy.worker.js</code>, free, ~5 min) —
            see the README for steps.
          </p>
          <div class="field">
            <label for="api-provider">Provider</label>
            <select id="api-provider">
              <option value="thesportsdb" ${settings.apiProvider === 'thesportsdb' ? 'selected' : ''}>TheSportsDB — works directly, no proxy</option>
              <option value="football-data" ${settings.apiProvider === 'football-data' ? 'selected' : ''}>football-data.org — needs proxy</option>
              <option value="api-football" ${settings.apiProvider === 'api-football' ? 'selected' : ''}>API-Football (api-sports.io) — needs proxy</option>
            </select>
          </div>
          <div class="field">
            <label for="proxy-url">Proxy URL <span class="text-muted">(only for football-data.org / API-Football)</span></label>
            <input id="proxy-url" type="text" placeholder="https://your-worker.workers.dev" value="${dom.escapeHtml(settings.proxyUrl || '')}">
          </div>
          <div class="field">
            <label for="api-key">API key <span class="text-muted">(TheSportsDB: optional, defaults to the public test key; others: only without a proxy)</span></label>
            <input id="api-key" type="text" placeholder="Paste your API key" value="${dom.escapeHtml(settings.apiKey || '')}">
          </div>
          <button class="btn btn--primary" id="save-api">Save data source</button>
        </div>
      </section>

      <section class="section">
        <h3 class="settings-subhead">Import teams &amp; players</h3>
        <div class="card">
          <p class="text-muted" style="font-size:var(--fs-sm); margin-bottom:var(--sp-4);">
            Add your own clubs, squads and (optionally) fixtures from a JSON file — a Sunday league team,
            a fantasy league, anything not in the demo dataset. Imported teams show up in Search, the
            Tactical Lab's squad-fill, and get full team/player profile pages, just like the built-in clubs.
            Importing again adds more — it never overwrites what's already there.
          </p>
          <div class="field">
            <label for="import-json-file">JSON file</label>
            <input id="import-json-file" type="file" accept="application/json,.json">
          </div>
          <div id="import-result" style="margin-bottom:var(--sp-4);"></div>
          <div style="display:flex; gap:var(--sp-3); flex-wrap:wrap;">
            <button class="btn btn--ghost btn--sm" id="download-sample-json">Download sample JSON</button>
            <button class="btn btn--danger btn--sm" id="clear-custom-data">Remove imported data</button>
          </div>
          <p class="text-muted" style="font-size:var(--fs-xs); margin-top:var(--sp-3);">
            Currently imported: <strong>${KH.CustomData.getTeams().length}</strong> team(s),
            <strong>${KH.CustomData.getPlayers().length}</strong> player(s),
            <strong>${KH.CustomData.getMatches().length}</strong> match(es).
          </p>
        </div>
      </section>

      <section class="section">
        <h3 class="settings-subhead">Notifications</h3>
        <div class="card">
          ${switchHtml('notif-goals', 'Goal alerts for favorite teams', settings.notifications.goals)}
          ${switchHtml('notif-kickoff', 'Kickoff reminders', settings.notifications.kickoff)}
          ${switchHtml('notif-results', 'Full-time results digest', settings.notifications.results)}
        </div>
      </section>

      <section class="section">
        <h3 class="settings-subhead">Your data</h3>
        <div class="card" style="display:flex; flex-direction:column; gap:var(--sp-3);">
          <p class="text-muted" style="font-size:var(--fs-sm);">
            Favorites, formations, notes and comparisons are stored only in this browser. Export a backup or clear everything below.
          </p>
          <div style="display:flex; gap:var(--sp-3); flex-wrap:wrap;">
            <button class="btn btn--ghost" id="export-data">Export data (.json)</button>
            <button class="btn btn--danger" id="clear-data">Erase all local data</button>
          </div>
        </div>
      </section>

      <section class="section">
        <h3 class="settings-subhead">About</h3>
        <div class="card text-muted" style="font-size:var(--fs-sm);">
          KoraHub is a static, installable web app — all your data lives in this browser's local storage, never on a server.
        </div>
      </section>
    `);

    // container is the app's persistent #view-root, reused across every
    // route for the app's lifetime. A few actions here (Erase all local
    // data, importing JSON, removing imported data) call render() again
    // within the same visit, so — same as the Tactical Lab — delegated
    // listeners are wired exactly once per container, ever.
    if (container.dataset.settingsWired) return;
    container.dataset.settingsWired = '1';

    dom.on(container, 'change', '#theme-select', (e, target) => {
      KH.Theme.set(target.value);
      KH.Store.emit(KH.Store.EVENTS.THEME_CHANGED, target.value);
    });

    dom.on(container, 'click', '[data-accent-choice]', (e, target) => {
      KH.Theme.setAccent(target.dataset.accentChoice);
      dom.qsa('[data-accent-choice]', container).forEach((b) => b.classList.toggle('is-active', b === target));
    });

    dom.on(container, 'change', '#language-select', (e, target) => {
      const s = KH.Storage.get(KH.Storage.KEYS.SETTINGS);
      s.language = target.value;
      KH.Storage.set(KH.Storage.KEYS.SETTINGS, s);
      dom.toast('Language preference saved (interface text stays in English for this build).');
    });

    dom.on(container, 'click', '#preferred-comps [data-chip]', (e, target) => {
      const s = KH.Storage.get(KH.Storage.KEYS.SETTINGS);
      const v = target.dataset.chip;
      s.preferredCompetitions = s.preferredCompetitions.includes(v)
        ? s.preferredCompetitions.filter((x) => x !== v) : [...s.preferredCompetitions, v];
      KH.Storage.set(KH.Storage.KEYS.SETTINGS, s);
      target.classList.toggle('is-active');
      KH.Store.emit(KH.Store.EVENTS.SETTINGS_CHANGED, s);
    });

    dom.on(container, 'click', '#preferred-teams [data-chip]', (e, target) => {
      const s = KH.Storage.get(KH.Storage.KEYS.SETTINGS);
      const v = target.dataset.chip;
      s.preferredTeams = s.preferredTeams.includes(v)
        ? s.preferredTeams.filter((x) => x !== v) : [...s.preferredTeams, v];
      KH.Storage.set(KH.Storage.KEYS.SETTINGS, s);
      target.classList.toggle('is-active');
      KH.Store.emit(KH.Store.EVENTS.SETTINGS_CHANGED, s);
    });

    dom.on(container, 'click', '#save-api', () => {
      const provider = dom.qs('#api-provider', container).value;
      const key = dom.qs('#api-key', container).value.trim();
      const proxyUrl = dom.qs('#proxy-url', container).value.trim();
      const s = KH.Storage.get(KH.Storage.KEYS.SETTINGS);
      s.apiProvider = provider;
      s.apiKey = key;
      s.proxyUrl = proxyUrl;
      KH.Storage.set(KH.Storage.KEYS.SETTINGS, s);
      KH.Api.clearCache();
      KH.Store.emit(KH.Store.EVENTS.SETTINGS_CHANGED, s);
      const ready = provider === 'thesportsdb' || key || proxyUrl;
      dom.toast(ready ? 'Live data source saved' : 'That provider needs a Proxy URL (or key) — see the note above.');
    });

    dom.on(container, 'change', '#import-json-file', (e, target) => {
      const file = target.files && target.files[0];
      if (!file) return;
      const resultEl = dom.qs('#import-result', container);
      const reader = new FileReader();
      reader.onload = () => {
        const result = KH.CustomData.importFromJson(String(reader.result));
        const parts = [];
        if (result.teamsAdded) parts.push(`${result.teamsAdded} team(s)`);
        if (result.playersAdded) parts.push(`${result.playersAdded} player(s)`);
        if (result.matchesAdded) parts.push(`${result.matchesAdded} match(es)`);
        const summary = parts.length ? `Imported ${parts.join(', ')}.` : '';
        const errors = result.errors.map((e2) => `<div>⚠ ${dom.escapeHtml(e2)}</div>`).join('');
        dom.render(resultEl, `
          ${summary ? `<p style="color:var(--accent); font-size:var(--fs-sm);">${summary}</p>` : ''}
          ${errors ? `<div class="text-muted" style="font-size:var(--fs-xs);">${errors}</div>` : ''}
        `);
        if (parts.length) {
          dom.toast('Import complete');
          render(container); // refresh the "currently imported" counts
        }
      };
      reader.onerror = () => dom.toast('Could not read that file.');
      reader.readAsText(file);
    });

    dom.on(container, 'click', '#download-sample-json', () => {
      const blob = new Blob([JSON.stringify(KH.CustomData.sampleJson(), null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = 'korahub-import-sample.json';
      document.body.appendChild(a); a.click(); a.remove();
      URL.revokeObjectURL(url);
    });

    dom.on(container, 'click', '#clear-custom-data', () => {
      if (!confirm('Remove every team, player and match you\'ve imported? This won\'t affect the demo dataset.')) return;
      KH.CustomData.clearAll();
      dom.toast('Imported data removed');
      render(container);
    });

    dom.on(container, 'click', '.switch', (e, target) => {
      const map = { 'notif-goals': 'goals', 'notif-kickoff': 'kickoff', 'notif-results': 'results' };
      const field = map[target.id];
      if (!field) return;
      const s = KH.Storage.get(KH.Storage.KEYS.SETTINGS);
      s.notifications[field] = !s.notifications[field];
      KH.Storage.set(KH.Storage.KEYS.SETTINGS, s);
      target.classList.toggle('is-on', s.notifications[field]);
      target.setAttribute('aria-checked', String(s.notifications[field]));
    });

    dom.on(container, 'click', '#export-data', () => {
      const data = KH.Storage.exportAll();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = 'korahub-backup.json';
      document.body.appendChild(a); a.click(); a.remove();
      URL.revokeObjectURL(url);
      dom.toast('Backup downloaded');
    });

    dom.on(container, 'click', '#clear-data', () => {
      if (!confirm('This removes all favorites, formations, notes and comparisons from this device. Continue?')) return;
      KH.Storage.clearAll();
      KH.Theme.set('dark');
      KH.Theme.setAccent('amber');
      dom.toast('Local data erased');
      render(container);
    });
  }

  KH.Modules = KH.Modules || {};
  KH.Modules.settings = { render };
})(window.KH = window.KH || {});
