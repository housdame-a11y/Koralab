/**
 * competitions.module.js
 * ------------------------
 * #/competitions           -> browse all competitions
 * #/competition/:code      -> standings, fixtures, results, top scorers,
 *                             top assists, clean sheets, form table,
 *                             competition-wide statistics
 */
(function (KH) {
  'use strict';
  const { dom, format } = KH;

  let activeTab = 'standings';

  function findComp(code) { return (KH.SAMPLE.competitions || []).find((c) => c.code === code); }
  function compMatches(code) { return (KH.SAMPLE.matches || []).filter((m) => m.competitionCode === code); }

  function listCardHtml(c) {
    return `
      <div class="card card--hover" data-route="competition" data-param="${c.code}" style="cursor:pointer;">
        <div style="display:flex; align-items:center; gap:var(--sp-3); margin-bottom:var(--sp-3);">
          <span class="match-card__crest" style="width:40px; height:40px;">
            <svg viewBox="0 0 24 24" width="20" height="20"><use href="#icon-trophy"></use></svg>
          </span>
          <div>
            <div style="font-family:var(--font-display); font-size:var(--fs-lg);">${dom.escapeHtml(c.name)}</div>
            <div class="text-muted" style="font-size:var(--fs-xs);">${dom.escapeHtml(c.country)}</div>
          </div>
        </div>
        <div class="text-muted" style="font-size:var(--fs-sm);">${c.teamIds.length} clubs · Top: ${dom.escapeHtml(c.standings[0].team)}</div>
      </div>`;
  }

  function renderList(container) {
    dom.render(container, `
      <div class="section__head"><h2 class="section__title">Competitions</h2></div>
      <div class="grid grid--cards">${KH.SAMPLE.competitions.map(listCardHtml).join('')}</div>
    `);
  }

  function formPillsHtml(form) {
    return form.map((r) => `<span class="form-pill form-pill--${r.toLowerCase()}">${r}</span>`).join('');
  }

  function standingsTableHtml(comp) {
    return `
      <div class="table-wrap">
        <table class="data-table">
          <caption class="sr-only">${dom.escapeHtml(comp.name)} standings, with recent form</caption>
          <thead><tr><th scope="col">#</th><th scope="col">Club</th><th scope="col">P</th><th scope="col">W</th><th scope="col">D</th><th scope="col">L</th><th scope="col">GD</th><th scope="col">Pts</th><th scope="col">Form</th></tr></thead>
          <tbody>
            ${comp.standings.map((r) => `
              <tr data-route="team" data-param="${r.teamId}" style="cursor:pointer;">
                <td>${r.pos}</td>
                <td class="data-table__team">${dom.escapeHtml(r.team)}</td>
                <td>${r.played}</td><td>${r.won}</td><td>${r.drawn}</td><td>${r.lost}</td>
                <td>${r.gd > 0 ? '+' : ''}${r.gd}</td>
                <td><strong>${r.pts}</strong></td>
                <td><div class="form-pills">${formPillsHtml(r.form)}</div></td>
              </tr>`).join('')}
          </tbody>
        </table>
      </div>`;
  }

  function matchListHtml(matches) {
    if (!matches.length) return `<p class="text-muted">Nothing to show here yet.</p>`;
    return `<div class="grid grid--cards">${matches.map((m) => `
      <div class="match-card card--hover" data-route="match" data-param="${m.id}" style="cursor:pointer;">
        <div class="match-card__meta">
          <span class="match-card__status ${format.isLive(m.status) ? 'is-live' : ''}">${format.isLive(m.status) ? '<span class="dot-live"></span> Live' : format.kickoffLabel(m.utcDate)}</span>
          <span class="badge">${format.statusLabel(m.status)}</span>
        </div>
        <div class="match-card__row">
          <div class="match-card__team"><span class="match-card__crest">${format.initials(m.home.name)}</span><span class="match-card__team-name">${dom.escapeHtml(m.home.name)}</span></div>
          <span class="match-card__score">${m.score.home ?? '–'} : ${m.score.away ?? '–'}</span>
          <div class="match-card__team" style="justify-content:flex-end; text-align:right;"><span class="match-card__team-name">${dom.escapeHtml(m.away.name)}</span><span class="match-card__crest">${format.initials(m.away.name)}</span></div>
        </div>
      </div>`).join('')}</div>`;
  }

  function scorersHtml(list, key, label) {
    return `
      <div class="table-wrap">
        <table class="data-table">
          <caption class="sr-only">Top ${dom.escapeHtml(label.toLowerCase())} this season</caption>
          <thead><tr><th scope="col">#</th><th scope="col">Player</th><th scope="col">Club</th><th scope="col">${label}</th></tr></thead>
          <tbody>${list.map((p, i) => `
            <tr data-route="player" data-param="${p.playerId}" style="cursor:pointer;">
              <td>${i + 1}</td><td>${dom.escapeHtml(p.name)}</td><td class="text-muted">${dom.escapeHtml(p.team)}</td><td><strong>${p[key]}</strong></td>
            </tr>`).join('')}</tbody>
        </table>
      </div>`;
  }

  function cleanSheetsHtml(list) {
    return `
      <div class="table-wrap">
        <table class="data-table">
          <caption class="sr-only">Clean sheets by club this season</caption>
          <thead><tr><th scope="col">#</th><th scope="col">Club</th><th scope="col">Clean sheets</th></tr></thead>
          <tbody>${list.map((r, i) => `<tr data-route="team" data-param="${r.teamId}" style="cursor:pointer;"><td>${i + 1}</td><td>${dom.escapeHtml(r.team)}</td><td><strong>${r.count}</strong></td></tr>`).join('')}</tbody>
        </table>
      </div>`;
  }

  function statsOverviewHtml(comp, matches) {
    const finished = matches.filter((m) => m.status === 'FINISHED');
    const totalGoals = finished.reduce((s, m) => s + (m.score.home || 0) + (m.score.away || 0), 0);
    const avgGoals = finished.length ? (totalGoals / finished.length).toFixed(2) : '0.00';
    const totalMatches = comp.standings.reduce((s, r) => s + r.played, 0) / 2;
    return `
      <div class="grid grid--cards">
        <div class="card"><div class="text-muted" style="font-size:var(--fs-xs)">MATCHES PLAYED</div><div style="font-family:var(--font-display); font-size:var(--fs-2xl)">${Math.round(totalMatches)}</div></div>
        <div class="card"><div class="text-muted" style="font-size:var(--fs-xs)">GOALS THIS SEASON</div><div style="font-family:var(--font-display); font-size:var(--fs-2xl)">${comp.standings.reduce((s, r) => s + r.gf, 0)}</div></div>
        <div class="card"><div class="text-muted" style="font-size:var(--fs-xs)">AVG GOALS / MATCH (recent)</div><div style="font-family:var(--font-display); font-size:var(--fs-2xl)">${avgGoals}</div></div>
        <div class="card"><div class="text-muted" style="font-size:var(--fs-xs)">CLUBS</div><div style="font-family:var(--font-display); font-size:var(--fs-2xl)">${comp.teamIds.length}</div></div>
      </div>`;
  }

  function tabContent(comp, matches) {
    if (activeTab === 'fixtures') return matchListHtml(matches.filter((m) => m.status === 'SCHEDULED'));
    if (activeTab === 'results') return matchListHtml(matches.filter((m) => m.status === 'FINISHED'));
    if (activeTab === 'scorers') return scorersHtml(comp.topScorers, 'goals', 'Goals');
    if (activeTab === 'assists') return scorersHtml(comp.topAssists, 'assists', 'Assists');
    if (activeTab === 'cleansheets') return cleanSheetsHtml(comp.cleanSheets);
    if (activeTab === 'stats') return statsOverviewHtml(comp, matches);
    return standingsTableHtml(comp); // standings (includes form table)
  }

  function renderDetail(container, code) {
    const comp = findComp(code);
    if (!comp) { renderList(container); return; }
    const matches = compMatches(code);
    const isFav = KH.Storage.isFavorite('competitions', comp.code);

    dom.render(container, `
      <button class="btn btn--ghost btn--sm" data-route="competitions" style="margin-bottom:var(--sp-4);">&larr; Competitions</button>
      <div class="section__head">
        <div>
          <h2 class="section__title">${dom.escapeHtml(comp.name)}</h2>
          <div class="text-muted" style="font-size:var(--fs-sm)">${dom.escapeHtml(comp.country)}</div>
        </div>
        <button class="fav-toggle ${isFav ? 'is-active' : ''}" id="fav-comp-btn" aria-label="Favorite competition">
          <svg viewBox="0 0 24 24" width="22" height="22"><use href="#icon-star"></use></svg>
        </button>
      </div>
      <div class="tab-strip" role="tablist" aria-label="Competition sections">
        ${[['standings', 'Standings'], ['fixtures', 'Fixtures'], ['results', 'Results'], ['scorers', 'Top scorers'], ['assists', 'Top assists'], ['cleansheets', 'Clean sheets'], ['stats', 'Statistics']]
          .map(([k, l]) => `<button class="tab ${k === activeTab ? 'is-active' : ''}" role="tab" aria-selected="${k === activeTab}" aria-controls="comp-tab-content" data-ctab="${k}">${l}</button>`).join('')}
      </div>
      <div id="comp-tab-content" role="tabpanel">${tabContent(comp, matches)}</div>
    `);

    dom.on(container, 'click', '[data-ctab]', (e, target) => {
      activeTab = target.dataset.ctab;
      dom.qsa('[data-ctab]', container).forEach((b) => {
        const active = b === target;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-selected', String(active));
      });
      dom.render(dom.qs('#comp-tab-content', container), tabContent(comp, matches));
    });

    dom.on(container, 'click', '#fav-comp-btn', (e, target) => {
      const added = KH.Storage.toggleFavorite('competitions', { id: comp.code, name: comp.name });
      target.classList.toggle('is-active', added);
      dom.toast(added ? 'Competition added to favorites' : 'Competition removed from favorites');
      KH.Store.emit(KH.Store.EVENTS.FAVORITES_CHANGED, { kind: 'competitions' });
    });
  }

  function render(container, code) {
    if (code) renderDetail(container, code);
    else renderList(container);
  }

  KH.Modules = KH.Modules || {};
  KH.Modules.competitions = { render };
})(window.KH = window.KH || {});
