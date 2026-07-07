/**
 * search.module.js
 * ------------------
 * Instant, client-side search across every entity KoraHub knows about:
 * teams, players, competitions, matches, stadiums and coaches. Works
 * entirely against the in-memory dataset (demo or provider-normalized),
 * so it needs no network round-trip and no separate search API.
 */
(function (KH) {
  'use strict';
  const { dom } = KH;

  let query = '';

  function norm(s) { return (s || '').toLowerCase(); }

  function search(q) {
    const n = norm(q);
    if (!n) return null;
    const teams = KH.CustomData.allTeams().filter((t) => norm(t.name).includes(n) || norm(t.coach).includes(n) || norm(t.stadium.name).includes(n));
    const players = KH.CustomData.allPlayers().filter((p) => norm(p.name).includes(n) || norm(p.nationality).includes(n));
    const competitions = KH.SAMPLE.competitions.filter((c) => norm(c.name).includes(n) || norm(c.country).includes(n));
    const matches = KH.CustomData.allMatches().filter((m) => norm(m.home.name).includes(n) || norm(m.away.name).includes(n) || norm(m.competition).includes(n));
    const stadiums = KH.CustomData.allTeams().filter((t) => norm(t.stadium.name).includes(n) || norm(t.stadium.city).includes(n));
    const coaches = KH.CustomData.allTeams().filter((t) => norm(t.coach).includes(n));
    return { teams, players, competitions, matches, stadiums, coaches };
  }

  function resultGroup(title, items, renderItem) {
    if (!items.length) return '';
    return `
      <section class="section">
        <div class="section__head"><h3 style="font-size:var(--fs-sm); color:var(--text-secondary); text-transform:uppercase; letter-spacing:.04em;">${title} (${items.length})</h3></div>
        <div class="grid grid--cards">${items.slice(0, 12).map(renderItem).join('')}</div>
      </section>`;
  }

  function teamCard(t) {
    return `<div class="card card--hover" data-route="team" data-param="${t.id}" style="cursor:pointer; display:flex; align-items:center; gap:var(--sp-3);">
      <span class="match-card__crest">${KH.format.initials(t.name)}</span>
      <div><div style="font-weight:600;">${dom.escapeHtml(t.name)}</div><div class="text-muted" style="font-size:var(--fs-xs)">${dom.escapeHtml(t.country)}</div></div>
    </div>`;
  }
  function playerCard(p) {
    return `<div class="card card--hover" data-route="player" data-param="${p.id}" style="cursor:pointer; display:flex; align-items:center; gap:var(--sp-3);">
      <span class="match-card__crest">${dom.escapeHtml(p.photoInitials)}</span>
      <div><div style="font-weight:600;">${dom.escapeHtml(p.name)}</div><div class="text-muted" style="font-size:var(--fs-xs)">${p.position} · ${dom.escapeHtml(p.teamName)}</div></div>
    </div>`;
  }
  function compCard(c) {
    return `<div class="card card--hover" data-route="competition" data-param="${c.code}" style="cursor:pointer;">
      <div style="font-weight:600;">${dom.escapeHtml(c.name)}</div><div class="text-muted" style="font-size:var(--fs-xs)">${dom.escapeHtml(c.country)}</div>
    </div>`;
  }
  function matchCard(m) {
    return `<div class="card card--hover" data-route="match" data-param="${m.id}" style="cursor:pointer;">
      <div style="font-weight:600; font-size:var(--fs-sm);">${dom.escapeHtml(m.home.name)} vs ${dom.escapeHtml(m.away.name)}</div>
      <div class="text-muted" style="font-size:var(--fs-xs)">${dom.escapeHtml(m.competition)}</div>
    </div>`;
  }
  function stadiumCard(t) {
    return `<div class="card card--hover" data-route="team" data-param="${t.id}" style="cursor:pointer;">
      <div style="font-weight:600;">${dom.escapeHtml(t.stadium.name)}</div>
      <div class="text-muted" style="font-size:var(--fs-xs)">${dom.escapeHtml(t.stadium.city)} · Home of ${dom.escapeHtml(t.name)}</div>
    </div>`;
  }
  function coachCard(t) {
    return `<div class="card card--hover" data-route="team" data-param="${t.id}" style="cursor:pointer;">
      <div style="font-weight:600;">${dom.escapeHtml(t.coach)}</div>
      <div class="text-muted" style="font-size:var(--fs-xs)">Coach of ${dom.escapeHtml(t.name)}</div>
    </div>`;
  }

  function resultsHtml(q) {
    const r = search(q);
    if (!r) return `<p class="text-muted" style="margin-top:var(--sp-4);">Start typing to search teams, players, competitions, matches, stadiums or coaches.</p>`;
    const total = Object.values(r).reduce((s, arr) => s + arr.length, 0);
    if (!total) return `<div class="empty-state card" style="margin-top:var(--sp-4);"><h3>No results for "${dom.escapeHtml(q)}"</h3><p>Try a different spelling or a broader term.</p></div>`;
    return [
      resultGroup('Teams', r.teams, teamCard),
      resultGroup('Players', r.players, playerCard),
      resultGroup('Competitions', r.competitions, compCard),
      resultGroup('Matches', r.matches, matchCard),
      resultGroup('Stadiums', r.stadiums, stadiumCard),
      resultGroup('Coaches', r.coaches, coachCard),
    ].join('');
  }

  function render(container) {
    const initialQuery = KH.Search && KH.Search.consumePending ? KH.Search.consumePending() : '';
    if (initialQuery) query = initialQuery;

    dom.render(container, `
      <div class="section__head"><h2 class="section__title">Search</h2></div>
      <div class="app-header__search" style="max-width:none; margin-bottom:var(--sp-6); height:48px;">
        <svg viewBox="0 0 24 24" width="18" height="18"><use href="#icon-search"></use></svg>
        <input id="search-input" type="search" placeholder="Search teams, players, competitions, matches, stadiums, coaches…" autocomplete="off" value="${dom.escapeHtml(query)}">
      </div>
      <div id="search-results">${resultsHtml(query)}</div>
    `);

    const input = dom.qs('#search-input', container);
    input.focus();
    input.setSelectionRange(input.value.length, input.value.length);

    let debounce;
    input.addEventListener('input', () => {
      clearTimeout(debounce);
      debounce = setTimeout(() => {
        query = input.value.trim();
        dom.render(dom.qs('#search-results', container), resultsHtml(query));
      }, 150);
    });
  }

  KH.Modules = KH.Modules || {};
  KH.Modules.search = { render };
})(window.KH = window.KH || {});
