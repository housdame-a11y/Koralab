/**
 * match-detail.module.js
 * -----------------------
 * Deep dive into a single match: timeline (goals/cards/subs), full
 * statistics (possession, shots, xG, passing…), lineups & formations,
 * head-to-head history, momentum, and player ratings.
 * Route: #/match/:id
 */
(function (KH) {
  'use strict';
  const { dom, format } = KH;

  let activeTab = 'overview';

  function findMatch(id) {
    return KH.CustomData.allMatches().find((m) => m.id === id);
  }

  function eventRowHtml(ev, homeName) {
    const side = ev.team === homeName ? 'home' : 'away';
    const label = ev.type === 'goal' ? `Goal — ${dom.escapeHtml(ev.player)} <span class="text-muted">(${dom.escapeHtml(ev.detail || '')})</span>`
      : ev.type === 'yellow' ? `Yellow card — ${dom.escapeHtml(ev.player)}`
      : ev.type === 'red' ? `Red card — ${dom.escapeHtml(ev.player)}`
      : `Substitution — <span class="text-muted">off</span> ${dom.escapeHtml(ev.playerOff)} <span class="text-muted">on</span> ${dom.escapeHtml(ev.playerOn)}`;
    const icon = ev.type === 'sub'
      ? `<svg viewBox="0 0 24 24" width="16" height="16"><use href="#icon-swap"></use></svg>`
      : ev.type === 'goal' ? `⚽` : `<svg viewBox="0 0 24 24" width="12" height="16" style="color:${ev.type === 'red' ? 'var(--brand-red)' : '#e8c94a'}"><use href="#icon-card"></use></svg>`;
    return `
      <div class="timeline-row timeline-row--${side}">
        ${side === 'home' ? `<span class="timeline-row__content">${label}</span><span class="timeline-row__icon">${icon}</span><span class="timeline-row__minute">${ev.minute}'</span>` : ''}
        ${side === 'away' ? `<span class="timeline-row__minute">${ev.minute}'</span><span class="timeline-row__icon">${icon}</span><span class="timeline-row__content">${label}</span>` : ''}
      </div>`;
  }

  function statBarHtml(label, home, away, unit) {
    const total = (parseFloat(home) + parseFloat(away)) || 1;
    const homePct = (parseFloat(home) / total) * 100;
    return `
      <div class="stat-row">
        <span class="stat-row__value">${home}${unit || ''}</span>
        <div class="stat-row__mid">
          <span class="stat-row__label">${label}</span>
          <div class="stat-bar"><span class="stat-bar__fill" style="width:${homePct}%"></span></div>
        </div>
        <span class="stat-row__value">${away}${unit || ''}</span>
      </div>`;
  }

  function momentumSvg(points) {
    if (!points || !points.length) return '';
    const w = 600, h = 90, mid = h / 2;
    const step = w / (points.length - 1 || 1);
    const path = points.map((v, i) => `${i === 0 ? 'M' : 'L'} ${(i * step).toFixed(1)} ${(mid - (v / 100) * mid).toFixed(1)}`).join(' ');
    return `
      <svg viewBox="0 0 ${w} ${h}" class="momentum-svg" preserveAspectRatio="none">
        <line x1="0" y1="${mid}" x2="${w}" y2="${mid}" stroke="var(--border-hairline)" stroke-width="1"/>
        <path d="${path}" fill="none" stroke="var(--accent)" stroke-width="2"/>
      </svg>`;
  }

  function lineupColHtml(side, lineup, teamName) {
    return `
      <div class="lineup-col">
        <div class="lineup-col__head">
          <strong>${dom.escapeHtml(teamName)}</strong>
          <span class="badge">${lineup.formation}</span>
        </div>
        <ol class="lineup-list">
          ${lineup.starters.map((p) => `
            <li class="lineup-player-row">
              <span class="lineup-player-row__num">${p.number}</span>
              <span class="lineup-player-row__name" data-route="player" data-param="${p.id}">${dom.escapeHtml(p.name)}</span>
              <span class="lineup-player-row__pos">${p.position}</span>
            </li>`).join('')}
        </ol>
        <div class="lineup-col__subs">
          <span class="text-muted" style="font-size:var(--fs-xs)">Substitutes</span>
          <p style="font-size:var(--fs-sm); color:var(--text-secondary);">${lineup.subs.map((p) => dom.escapeHtml(p.name)).join(', ')}</p>
        </div>
      </div>`;
  }

  function ratingsHtml(ratings, homeName) {
    const home = ratings.filter((r) => r.team === homeName);
    const away = ratings.filter((r) => r.team !== homeName);
    const row = (r) => `<div class="rating-chip"><span>${dom.escapeHtml(r.name)}</span><strong>${r.rating}</strong></div>`;
    return `
      <div class="grid" style="grid-template-columns:1fr 1fr; gap:var(--sp-6);">
        <div>${home.map(row).join('')}</div>
        <div>${away.map(row).join('')}</div>
      </div>`;
  }

  function h2hHtml(h2h) {
    return `<div class="grid" style="gap:var(--sp-2);">${h2h.map((g) => `
      <div class="card" style="display:flex; justify-content:space-between; padding:var(--sp-3) var(--sp-4);">
        <span class="text-muted" style="font-size:var(--fs-xs)">${g.date}</span>
        <span style="font-size:var(--fs-sm);">${dom.escapeHtml(g.home)} <strong>${g.homeGoals} - ${g.awayGoals}</strong> ${dom.escapeHtml(g.away)}</span>
      </div>`).join('')}</div>`;
  }

  function tabContent(m) {
    if (activeTab === 'stats') {
      if (!m.stats) return `<p class="text-muted">Stats become available once the match kicks off.</p>`;
      const s = m.stats;
      return `
        <div class="card">
          ${statBarHtml('Possession', s.possession.home, s.possession.away, '%')}
          ${statBarHtml('Expected Goals (xG)', s.xg.home, s.xg.away)}
          ${statBarHtml('Shots', s.shots.home, s.shots.away)}
          ${statBarHtml('Shots on target', s.shotsOnTarget.home, s.shotsOnTarget.away)}
          ${statBarHtml('Pass accuracy', s.passAccuracy.home, s.passAccuracy.away, '%')}
          ${statBarHtml('Corners', s.corners.home, s.corners.away)}
          ${statBarHtml('Fouls', s.fouls.home, s.fouls.away)}
          ${statBarHtml('Offsides', s.offsides.home, s.offsides.away)}
        </div>
        ${m.playerRatings ? `<div class="section__head" style="margin-top:var(--sp-6)"><h2 class="section__title">Player ratings</h2></div>${ratingsHtml(m.playerRatings, m.home.name)}` : ''}
      `;
    }
    if (activeTab === 'lineups') {
      if (!m.lineups) return `<p class="text-muted">Lineups aren't available for this match.</p>`;
      return `<div class="lineup-grid">${lineupColHtml('home', m.lineups.home, m.home.name)}${lineupColHtml('away', m.lineups.away, m.away.name)}</div>`;
    }
    if (activeTab === 'h2h') {
      if (!m.h2h || !m.h2h.length) return `<p class="text-muted">No head-to-head history recorded for this match.</p>`;
      return h2hHtml(m.h2h);
    }
    // overview
    return `
      ${m.momentum ? `
        <div class="section__head"><h2 class="section__title">Match momentum</h2></div>
        <div class="card" style="margin-bottom:var(--sp-6);">${momentumSvg(m.momentum)}
          <div style="display:flex; justify-content:space-between; font-size:var(--fs-xs); color:var(--text-muted);"><span>${dom.escapeHtml(m.home.name)}</span><span>${dom.escapeHtml(m.away.name)}</span></div>
        </div>` : ''}
      <div class="section__head"><h2 class="section__title">Match events</h2></div>
      <div class="card">
        ${m.events && m.events.length ? m.events.map((ev) => eventRowHtml(ev, m.home.name)).join('') : '<p class="text-muted">Kickoff hasn\'t happened yet — the timeline will fill in live.</p>'}
      </div>
    `;
  }

  function render(container, id) {
    const m = findMatch(id);
    if (!m) {
      dom.render(container, `<div class="empty-state"><h3>Match not found</h3><p>It may have been from a previous demo session.</p><button class="btn btn--primary" data-route="matches">Back to Matches</button></div>`);
      return;
    }
    KH.Storage.pushRecent({ type: 'match', id: m.id, label: `${m.home.tla || m.home.name} vs ${m.away.tla || m.away.name}` });
    const live = format.isLive(m.status);
    const isFav = KH.Storage.isFavorite('matches', m.id);

    dom.render(container, `
      <button class="btn btn--ghost btn--sm" data-route="matches" style="margin-bottom:var(--sp-4);">&larr; Matches</button>
      <div class="card" style="margin-bottom:var(--sp-6);">
        <div class="match-card__meta">
          <span class="match-card__status ${live ? 'is-live' : ''}">${live ? '<span class="dot-live"></span> ' + (m.minute ? m.minute + "'" : format.statusLabel(m.status)) : format.kickoffLabel(m.utcDate)}</span>
          <span>${dom.escapeHtml(m.competition)}</span>
        </div>
        <div class="match-card__row" style="margin:var(--sp-4) 0;">
          <div class="match-card__team" data-route="team" data-param="${m.home.id}" style="cursor:pointer;">
            <span class="match-card__crest">${format.initials(m.home.name)}</span>
            <span class="match-card__team-name">${dom.escapeHtml(m.home.name)}</span>
          </div>
          <span class="match-card__score" style="font-size:var(--fs-2xl);">${m.score.home ?? '–'} : ${m.score.away ?? '–'}</span>
          <div class="match-card__team" data-route="team" data-param="${m.away.id}" style="justify-content:flex-end; text-align:right; cursor:pointer;">
            <span class="match-card__team-name">${dom.escapeHtml(m.away.name)}</span>
            <span class="match-card__crest">${format.initials(m.away.name)}</span>
          </div>
        </div>
        <div class="match-card__footer">
          <span class="match-card__comp">${[m.venue, m.referee, m.attendance ? `${m.attendance.toLocaleString()} fans` : null].filter(Boolean).map(dom.escapeHtml).join(' · ')}</span>
          <button class="fav-toggle ${isFav ? 'is-active' : ''}" id="fav-match-btn" aria-label="Favorite match">
            <svg viewBox="0 0 24 24" width="20" height="20"><use href="#icon-star"></use></svg>
          </button>
        </div>
      </div>

      <div class="tab-strip" role="tablist" aria-label="Match sections">
        ${['overview', 'stats', 'lineups', 'h2h'].map((t) => `<button class="tab ${t === activeTab ? 'is-active' : ''}" role="tab" aria-selected="${t === activeTab}" aria-controls="match-tab-content" data-mtab="${t}">${t === 'h2h' ? 'Head-to-head' : t[0].toUpperCase() + t.slice(1)}</button>`).join('')}
      </div>
      <div id="match-tab-content" role="tabpanel">${tabContent(m)}</div>
    `);

    dom.on(container, 'click', '[data-mtab]', (e, target) => {
      activeTab = target.dataset.mtab;
      dom.qsa('[data-mtab]', container).forEach((b) => {
        const active = b === target;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-selected', String(active));
      });
      dom.render(dom.qs('#match-tab-content', container), tabContent(m));
    });

    dom.on(container, 'click', '#fav-match-btn', (e, target) => {
      const added = KH.Storage.toggleFavorite('matches', { id: m.id, name: `${m.home.name} vs ${m.away.name}` });
      target.classList.toggle('is-active', added);
      dom.toast(added ? 'Match added to favorites' : 'Match removed from favorites');
      KH.Store.emit(KH.Store.EVENTS.FAVORITES_CHANGED, { kind: 'matches' });
    });
  }

  KH.Modules = KH.Modules || {};
  KH.Modules.matchDetail = { render };
})(window.KH = window.KH || {});
