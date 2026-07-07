/**
 * home.module.js — the dashboard.
 * Sections: Today's matches, Live matches, Upcoming fixtures, Recent
 * results, Featured competitions, Favorite teams & players, Trending
 * matches, Quick search.
 */
(function (KH) {
  'use strict';
  const { dom, format } = KH;

  function isToday(iso) {
    const d = new Date(iso), n = new Date();
    return d.toDateString() === n.toDateString();
  }

  function matchCardHtml(m) {
    const live = format.isLive(m.status);
    return `
      <div class="match-card card--hover" data-route="match" data-param="${m.id}" style="cursor:pointer;">
        <div class="match-card__meta">
          <span class="match-card__status ${live ? 'is-live' : ''}">
            ${live ? '<span class="dot-live"></span> ' + (m.minute ? m.minute + "'" : format.statusLabel(m.status)) : format.kickoffLabel(m.utcDate)}
          </span>
          <span>${dom.escapeHtml(m.competition || '')}</span>
        </div>
        <div class="match-card__row">
          <div class="match-card__team">
            <span class="match-card__crest">${format.initials(m.home.name)}</span>
            <span class="match-card__team-name">${dom.escapeHtml(m.home.name)}</span>
          </div>
          <span class="match-card__score">${m.score.home ?? '–'} : ${m.score.away ?? '–'}</span>
          <div class="match-card__team" style="justify-content:flex-end; text-align:right;">
            <span class="match-card__team-name">${dom.escapeHtml(m.away.name)}</span>
            <span class="match-card__crest">${format.initials(m.away.name)}</span>
          </div>
        </div>
      </div>`;
  }

  function horizontalRow(id, title, matches, routeLabel) {
    return `
      <section class="section">
        <div class="section__head">
          <h2 class="section__title">${title}</h2>
          ${routeLabel ? `<button class="section__link" data-route="matches">See all →</button>` : ''}
        </div>
        <div class="grid grid--cards" id="${id}">
          ${matches.length ? matches.map(matchCardHtml).join('') : `<p class="text-muted" style="font-size:var(--fs-sm);">Nothing here right now.</p>`}
        </div>
      </section>`;
  }

  function competitionChip(c) {
    return `<div class="card card--hover" data-route="competition" data-param="${c.code}" style="cursor:pointer; min-width:180px;">
      <div style="display:flex; align-items:center; gap:var(--sp-2); margin-bottom:6px;">
        <svg viewBox="0 0 24 24" width="16" height="16" style="color:var(--accent);"><use href="#icon-trophy"></use></svg>
        <strong style="font-size:var(--fs-sm);">${dom.escapeHtml(c.name)}</strong>
      </div>
      <div class="text-muted" style="font-size:var(--fs-xs);">Leader: ${dom.escapeHtml(c.standings[0].team)}</div>
    </div>`;
  }

  function favChip(item, kind) {
    return `<button class="tab" data-route="${kind === 'teams' ? 'team' : 'player'}" data-param="${item.id}">${dom.escapeHtml(item.name)}</button>`;
  }

  function trendingMatches(all) {
    // "Trending" = highest combined goals + live status, as a stand-in
    // signal until real view-count telemetry exists.
    return all.slice().sort((a, b) => {
      const score = (m) => (format.isLive(m.status) ? 100 : 0) + (m.score.home || 0) + (m.score.away || 0);
      return score(b) - score(a);
    }).slice(0, 4);
  }

  function render(container) {
    const all = KH.CustomData.allMatches();
    const today = all.filter((m) => isToday(m.utcDate) || format.isLive(m.status));
    const live = all.filter((m) => format.isLive(m.status));
    const upcoming = all.filter((m) => m.status === 'SCHEDULED').sort((a, b) => new Date(a.utcDate) - new Date(b.utcDate));
    const recentResults = all.filter((m) => m.status === 'FINISHED').sort((a, b) => new Date(b.utcDate) - new Date(a.utcDate));
    const favorites = KH.Storage.get(KH.Storage.KEYS.FAVORITES);
    const favCount = favorites.teams.length + favorites.players.length + favorites.competitions.length;

    dom.render(container, `
      <section class="hero">
        <div class="hero__eyebrow">Kickoff, your way</div>
        <h1 class="hero__title">Every score.<br>Every squad.<br>Your workspace.</h1>
        <p class="hero__sub">Live matches, standings, squads and a private tactics board — all saved on this device, no account required.</p>
        <div class="app-header__search" style="max-width:420px; margin-top:var(--sp-5); height:44px;">
          <svg viewBox="0 0 24 24" width="18" height="18"><use href="#icon-search"></use></svg>
          <input id="home-quick-search" type="search" placeholder="Quick search…" autocomplete="off">
        </div>
      </section>

      ${horizontalRow('home-live', 'Live now', live, true)}
      ${horizontalRow('home-today', "Today's matches", today.slice(0, 6), true)}
      ${horizontalRow('home-trending', 'Trending matches', trendingMatches(all), true)}
      ${horizontalRow('home-upcoming', 'Upcoming fixtures', upcoming.slice(0, 6), true)}
      ${horizontalRow('home-results', 'Recent results', recentResults.slice(0, 6), true)}

      <section class="section">
        <div class="section__head">
          <h2 class="section__title">Featured competitions</h2>
          <button class="section__link" data-route="competitions">See all →</button>
        </div>
        <div class="tab-strip" style="gap:var(--sp-3);">${KH.SAMPLE.competitions.map(competitionChip).join('')}</div>
      </section>

      <section class="section">
        <div class="section__head">
          <h2 class="section__title">Your favorites</h2>
          <button class="section__link" data-route="favorites">Manage →</button>
        </div>
        ${favCount === 0 ? `
          <div class="empty-state card">
            <svg viewBox="0 0 24 24" width="40" height="40"><use href="#icon-star"></use></svg>
            <h3>No favorites yet</h3>
            <p>Star a team, player or competition to pin it here for quick access.</p>
            <button class="btn btn--primary" data-route="search">Find something to follow</button>
          </div>` : `
          <div class="tab-strip">
            ${favorites.teams.map((t) => favChip(t, 'teams')).join('')}
            ${favorites.players.map((p) => favChip(p, 'players')).join('')}
          </div>`}
      </section>
    `);

    const qs = dom.qs('#home-quick-search', container);
    qs.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && qs.value.trim()) {
        KH.Search.setPending(qs.value.trim());
        KH.Router.navigate('search');
      }
    });
  }

  KH.Modules = KH.Modules || {};
  KH.Modules.home = { render };
})(window.KH = window.KH || {});
