/**
 * team-detail.module.js
 * -----------------------
 * Route: #/team/:id
 * Tabs: Overview (club info/coach/stadium), Squad, Fixtures, Results,
 * Statistics (season performance), Trophies, Injuries, Transfer history.
 */
(function (KH) {
  'use strict';
  const { dom, format } = KH;

  let activeTab = 'overview';

  function findTeam(id) { return KH.CustomData.allTeams().find((t) => t.id === id); }
  function teamMatches(id) { return KH.CustomData.allMatches().filter((m) => m.home.id === id || m.away.id === id); }

  function squadHtml(team) {
    const groups = ['Goalkeeper', 'Defender', 'Midfielder', 'Forward'];
    return groups.map((g) => {
      const players = team.squad.filter((p) => p.positionGroup === g);
      if (!players.length) return '';
      return `
        <div class="section">
          <div class="section__head"><h3 style="font-size:var(--fs-sm); color:var(--text-secondary); text-transform:uppercase; letter-spacing:.04em;">${g}s</h3></div>
          <div class="grid grid--cards">
            ${players.map((p) => `
              <div class="card card--hover" data-route="player" data-param="${p.id}" style="display:flex; align-items:center; gap:var(--sp-3); cursor:pointer;">
                <span class="match-card__crest" style="width:36px; height:36px;">${p.number}</span>
                <div style="min-width:0;">
                  <div style="font-weight:600; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${dom.escapeHtml(p.name)}</div>
                  <div class="text-muted" style="font-size:var(--fs-xs);">${p.position} · ${dom.escapeHtml(p.nationality)} · ${p.age}y</div>
                </div>
              </div>`).join('')}
          </div>
        </div>`;
    }).join('');
  }

  function overviewHtml(team) {
    const s = team.seasonStats;
    return `
      <div class="grid grid--cards" style="margin-bottom:var(--sp-6);">
        <div class="card"><div class="text-muted" style="font-size:var(--fs-xs)">FOUNDED</div><div style="font-family:var(--font-display); font-size:var(--fs-xl)">${team.founded}</div></div>
        <div class="card"><div class="text-muted" style="font-size:var(--fs-xs)">COACH</div><div style="font-family:var(--font-display); font-size:var(--fs-xl)">${dom.escapeHtml(team.coach)}</div></div>
        <div class="card"><div class="text-muted" style="font-size:var(--fs-xs)">STADIUM</div><div style="font-family:var(--font-display); font-size:var(--fs-lg)">${dom.escapeHtml(team.stadium.name)}</div><div class="text-muted" style="font-size:var(--fs-xs)">${dom.escapeHtml(team.stadium.city)} · Cap. ${team.stadium.capacity.toLocaleString()}</div></div>
        <div class="card"><div class="text-muted" style="font-size:var(--fs-xs)">COMPETITION</div><div style="font-family:var(--font-display); font-size:var(--fs-lg); cursor:pointer;" data-route="competition" data-param="${team.competitionCode}">${dom.escapeHtml(team.competitionName)}</div></div>
      </div>
      <div class="section__head"><h3 style="font-size:var(--fs-sm); color:var(--text-secondary); text-transform:uppercase;">Season performance</h3></div>
      <div class="card" style="display:flex; gap:var(--sp-6); flex-wrap:wrap;">
        ${[['Played', s.played], ['Won', s.won], ['Drawn', s.drawn], ['Lost', s.lost], ['GF', s.gf], ['GA', s.ga], ['Pts', s.pts]]
          .map(([l, v]) => `<div><div class="text-muted" style="font-size:var(--fs-2xs); text-transform:uppercase;">${l}</div><div style="font-family:var(--font-mono); font-size:var(--fs-lg);">${v}</div></div>`).join('')}
        <div><div class="text-muted" style="font-size:var(--fs-2xs); text-transform:uppercase;">Form</div><div class="form-pills">${s.form.map((r) => `<span class="form-pill form-pill--${r.toLowerCase()}">${r}</span>`).join('')}</div></div>
      </div>`;
  }

  function trophiesHtml(team) {
    if (!team.trophies.length) return `<p class="text-muted">No trophies recorded yet.</p>`;
    return `<div class="grid grid--cards">${team.trophies.map((t) => `
      <div class="card" style="display:flex; gap:var(--sp-3); align-items:flex-start;">
        <svg viewBox="0 0 24 24" width="26" height="26" style="color:var(--accent); flex-shrink:0;"><use href="#icon-trophy"></use></svg>
        <div>
          <div style="font-weight:600;">${dom.escapeHtml(t.competition)}</div>
          <div class="text-muted" style="font-size:var(--fs-xs);">${t.titles}× · ${t.years.join(', ')}</div>
        </div>
      </div>`).join('')}</div>`;
  }

  function injuriesHtml(team) {
    if (!team.injuries.length) return `<p class="text-muted">No injuries reported — full squad available.</p>`;
    return `<div class="grid grid--cards">${team.injuries.map((i) => `
      <div class="card" data-route="player" data-param="${i.playerId}" style="cursor:pointer;">
        <div style="font-weight:600;">${dom.escapeHtml(i.playerName)}</div>
        <div class="text-muted" style="font-size:var(--fs-sm);">${dom.escapeHtml(i.type)} · out since ${i.since}</div>
        <div class="badge" style="margin-top:6px;">Back in ${i.expectedReturn}</div>
      </div>`).join('')}</div>`;
  }

  function transfersHtml(team) {
    return `
      <div class="table-wrap">
        <table class="data-table">
          <caption class="sr-only">${dom.escapeHtml(team.name)}'s transfer history</caption>
          <thead><tr><th scope="col">Player</th><th scope="col">Type</th><th scope="col">Club</th><th scope="col">Fee (€M)</th><th scope="col">Date</th></tr></thead>
          <tbody>${team.transferHistory.map((t) => `
            <tr><td>${dom.escapeHtml(t.playerName)}</td><td><span class="badge ${t.type === 'in' ? '' : 'badge--live'}">${t.type === 'in' ? 'Signed' : 'Departed'}</span></td>
            <td class="text-muted">${dom.escapeHtml(t.club)}</td><td>€${t.feeM}M</td><td>${t.date}</td></tr>`).join('')}</tbody>
        </table>
      </div>`;
  }

  function matchListHtml(matches) {
    if (!matches.length) return `<p class="text-muted">Nothing to show here yet.</p>`;
    return `<div class="grid grid--cards">${matches.map((m) => `
      <div class="match-card card--hover" data-route="match" data-param="${m.id}" style="cursor:pointer;">
        <div class="match-card__meta">
          <span class="match-card__status ${format.isLive(m.status) ? 'is-live' : ''}">${format.isLive(m.status) ? '<span class="dot-live"></span> Live' : format.kickoffLabel(m.utcDate)}</span>
          <span>${dom.escapeHtml(m.competition)}</span>
        </div>
        <div class="match-card__row">
          <div class="match-card__team"><span class="match-card__crest">${format.initials(m.home.name)}</span><span class="match-card__team-name">${dom.escapeHtml(m.home.name)}</span></div>
          <span class="match-card__score">${m.score.home ?? '–'} : ${m.score.away ?? '–'}</span>
          <div class="match-card__team" style="justify-content:flex-end; text-align:right;"><span class="match-card__team-name">${dom.escapeHtml(m.away.name)}</span><span class="match-card__crest">${format.initials(m.away.name)}</span></div>
        </div>
      </div>`).join('')}</div>`;
  }

  function tabContent(team, matches) {
    if (activeTab === 'squad') return squadHtml(team);
    if (activeTab === 'fixtures') return matchListHtml(matches.filter((m) => m.status === 'SCHEDULED'));
    if (activeTab === 'results') return matchListHtml(matches.filter((m) => m.status === 'FINISHED'));
    if (activeTab === 'trophies') return trophiesHtml(team);
    if (activeTab === 'injuries') return injuriesHtml(team);
    if (activeTab === 'transfers') return transfersHtml(team);
    return overviewHtml(team);
  }

  function render(container, id) {
    const team = findTeam(id);
    if (!team) {
      dom.render(container, `<div class="empty-state"><h3>Club not found</h3><button class="btn btn--primary" data-route="matches">Back to Matches</button></div>`);
      return;
    }
    KH.Storage.pushRecent({ type: 'team', id: team.id, label: team.name });
    const matches = teamMatches(id);
    const isFav = KH.Storage.isFavorite('teams', team.id);

    dom.render(container, `
      <button class="btn btn--ghost btn--sm" data-route="matches" style="margin-bottom:var(--sp-4);">&larr; Back</button>
      <div class="section__head">
        <div style="display:flex; align-items:center; gap:var(--sp-3);">
          <span class="match-card__crest" style="width:48px; height:48px; font-size:var(--fs-md);">${format.initials(team.name)}</span>
          <div>
            <h2 class="section__title">${dom.escapeHtml(team.name)}</h2>
            <div class="text-muted" style="font-size:var(--fs-sm)">${dom.escapeHtml(team.country)}</div>
          </div>
        </div>
        <button class="fav-toggle ${isFav ? 'is-active' : ''}" id="fav-team-btn" aria-label="Favorite team">
          <svg viewBox="0 0 24 24" width="22" height="22"><use href="#icon-star"></use></svg>
        </button>
      </div>
      <div class="tab-strip" role="tablist" aria-label="Club sections">
        ${[['overview', 'Overview'], ['squad', 'Squad'], ['fixtures', 'Fixtures'], ['results', 'Results'], ['trophies', 'Trophies'], ['injuries', 'Injuries'], ['transfers', 'Transfers']]
          .map(([k, l]) => `<button class="tab ${k === activeTab ? 'is-active' : ''}" role="tab" aria-selected="${k === activeTab}" aria-controls="team-tab-content" data-ttab="${k}">${l}</button>`).join('')}
      </div>
      <div id="team-tab-content" role="tabpanel">${tabContent(team, matches)}</div>
    `);

    dom.on(container, 'click', '[data-ttab]', (e, target) => {
      activeTab = target.dataset.ttab;
      dom.qsa('[data-ttab]', container).forEach((b) => {
        const active = b === target;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-selected', String(active));
      });
      dom.render(dom.qs('#team-tab-content', container), tabContent(team, matches));
    });

    dom.on(container, 'click', '#fav-team-btn', (e, target) => {
      const added = KH.Storage.toggleFavorite('teams', { id: team.id, name: team.name });
      target.classList.toggle('is-active', added);
      dom.toast(added ? `${team.name} added to favorites` : `${team.name} removed from favorites`);
      KH.Store.emit(KH.Store.EVENTS.FAVORITES_CHANGED, { kind: 'teams' });
    });
  }

  KH.Modules = KH.Modules || {};
  KH.Modules.teamDetail = { render };
})(window.KH = window.KH || {});
