/**
 * player-detail.module.js
 * -------------------------
 * Route: #/player/:id
 * Tabs: Profile, Career, Statistics (goals/assists/passing/shooting/
 * defensive/physical), Transfers. Market value shown in the header.
 */
(function (KH) {
  'use strict';
  const { dom } = KH;

  let activeTab = 'profile';

  function findPlayer(id) { return KH.CustomData.allPlayers().find((p) => p.id === id); }

  function statBlock(label, value) {
    return `<div class="stat-block"><div class="stat-block__label">${label}</div><div class="stat-block__value">${value}</div></div>`;
  }

  function profileHtml(p) {
    return `
      <div class="grid grid--cards">
        ${statBlock('Nationality', dom.escapeHtml(p.nationality))}
        ${statBlock('Date of birth', p.dob + ` (${p.age}y)`)}
        ${statBlock('Height', p.height + ' cm')}
        ${statBlock('Weight', p.weight + ' kg')}
        ${statBlock('Position', p.position)}
        ${statBlock('Shirt number', '#' + p.number)}
      </div>
      ${p.injuries.length ? `
        <div class="section__head" style="margin-top:var(--sp-6)"><h3 style="font-size:var(--fs-sm); color:var(--text-secondary); text-transform:uppercase;">Injury status</h3></div>
        <div class="card"><strong>${dom.escapeHtml(p.injuries[0].type)}</strong> — expected back in ${p.injuries[0].expectedReturn}</div>
      ` : ''}
    `;
  }

  function careerHtml(p) {
    return `
      <div class="table-wrap">
        <table class="data-table">
          <caption class="sr-only">${dom.escapeHtml(p.name)}'s career history by season</caption>
          <thead><tr><th scope="col">Season</th><th scope="col">Club</th><th scope="col">Apps</th><th scope="col">Goals</th><th scope="col">Assists</th></tr></thead>
          <tbody>${p.career.map((c) => `<tr><td>${c.season}</td><td>${dom.escapeHtml(c.team)}</td><td>${c.apps}</td><td>${c.goals}</td><td>${c.assists}</td></tr>`).join('')}</tbody>
        </table>
      </div>`;
  }

  function statsHtml(p) {
    const s = p.seasonStats;
    return `
      <div class="section"><div class="section__head"><h3 style="font-size:var(--fs-sm); color:var(--text-secondary); text-transform:uppercase;">Attacking</h3></div>
        <div class="grid grid--cards">
          ${statBlock('Appearances', s.apps)}
          ${statBlock('Minutes', s.minutes)}
          ${statBlock('Goals', s.goals)}
          ${statBlock('Assists', s.assists)}
          ${statBlock('Shots', s.shots)}
          ${statBlock('Shots on target', s.shotsOnTarget)}
        </div>
      </div>
      <div class="section"><div class="section__head"><h3 style="font-size:var(--fs-sm); color:var(--text-secondary); text-transform:uppercase;">Passing</h3></div>
        <div class="grid grid--cards">
          ${statBlock('Pass accuracy', s.passAccuracy + '%')}
          ${statBlock('Key passes', s.keyPasses)}
        </div>
      </div>
      <div class="section"><div class="section__head"><h3 style="font-size:var(--fs-sm); color:var(--text-secondary); text-transform:uppercase;">Defensive</h3></div>
        <div class="grid grid--cards">
          ${statBlock('Tackles', s.tackles)}
          ${statBlock('Interceptions', s.interceptions)}
          ${statBlock('Duels won', s.duelsWonPct + '%')}
          ${s.saves != null ? statBlock('Saves', s.saves) : ''}
          ${s.cleanSheets != null ? statBlock('Clean sheets', s.cleanSheets) : ''}
        </div>
      </div>
      <div class="section"><div class="section__head"><h3 style="font-size:var(--fs-sm); color:var(--text-secondary); text-transform:uppercase;">Discipline &amp; physical</h3></div>
        <div class="grid grid--cards">
          ${statBlock('Yellow cards', s.yellowCards)}
          ${statBlock('Red cards', s.redCards)}
          ${statBlock('Pace', s.paceRating)}
          ${statBlock('Stamina', s.staminaRating)}
          ${statBlock('Strength', s.strengthRating)}
        </div>
      </div>
    `;
  }

  function transfersHtml(p) {
    return `
      <div class="table-wrap">
        <table class="data-table">
          <caption class="sr-only">${dom.escapeHtml(p.name)}'s transfer history</caption>
          <thead><tr><th scope="col">Date</th><th scope="col">From</th><th scope="col">To</th><th scope="col">Fee (€M)</th></tr></thead>
          <tbody>${p.transferHistory.map((t) => `<tr><td>${t.date}</td><td class="text-muted">${dom.escapeHtml(t.from)}</td><td>${dom.escapeHtml(t.to)}</td><td>${t.feeM ? '€' + t.feeM + 'M' : 'Free / Academy'}</td></tr>`).join('')}</tbody>
        </table>
      </div>`;
  }

  function tabContent(p) {
    if (activeTab === 'career') return careerHtml(p);
    if (activeTab === 'stats') return statsHtml(p);
    if (activeTab === 'transfers') return transfersHtml(p);
    return profileHtml(p);
  }

  function render(container, id) {
    const p = findPlayer(id);
    if (!p) {
      dom.render(container, `<div class="empty-state"><h3>Player not found</h3><button class="btn btn--primary" data-route="search">Search players</button></div>`);
      return;
    }
    KH.Storage.pushRecent({ type: 'player', id: p.id, label: p.name });
    const isFav = KH.Storage.isFavorite('players', p.id);

    dom.render(container, `
      <button class="btn btn--ghost btn--sm" data-route="team" data-param="${p.teamId}" style="margin-bottom:var(--sp-4);">&larr; ${dom.escapeHtml(p.teamName)}</button>
      <div class="section__head">
        <div style="display:flex; align-items:center; gap:var(--sp-3);">
          <span class="match-card__crest" style="width:48px; height:48px; font-size:var(--fs-md);">${dom.escapeHtml(p.photoInitials)}</span>
          <div>
            <h2 class="section__title">${dom.escapeHtml(p.name)}</h2>
            <div class="text-muted" style="font-size:var(--fs-sm)">${p.position} · ${dom.escapeHtml(p.teamName)}</div>
          </div>
        </div>
        <button class="fav-toggle ${isFav ? 'is-active' : ''}" id="fav-player-btn" aria-label="Favorite player">
          <svg viewBox="0 0 24 24" width="22" height="22"><use href="#icon-star"></use></svg>
        </button>
      </div>
      <div class="card" style="display:flex; justify-content:space-between; align-items:center; margin-bottom:var(--sp-6);">
        <span class="text-muted" style="font-size:var(--fs-sm)">Estimated market value</span>
        <span style="font-family:var(--font-display); font-size:var(--fs-xl); color:var(--accent);">€${p.marketValueM}M</span>
      </div>
      <div class="tab-strip" role="tablist" aria-label="Player sections">
        ${[['profile', 'Profile'], ['career', 'Career'], ['stats', 'Statistics'], ['transfers', 'Transfers']]
          .map(([k, l]) => `<button class="tab ${k === activeTab ? 'is-active' : ''}" role="tab" aria-selected="${k === activeTab}" aria-controls="player-tab-content" data-ptab="${k}">${l}</button>`).join('')}
      </div>
      <div id="player-tab-content" role="tabpanel">${tabContent(p)}</div>
    `);

    dom.on(container, 'click', '[data-ptab]', (e, target) => {
      activeTab = target.dataset.ptab;
      dom.qsa('[data-ptab]', container).forEach((b) => {
        const active = b === target;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-selected', String(active));
      });
      dom.render(dom.qs('#player-tab-content', container), tabContent(p));
    });

    dom.on(container, 'click', '#fav-player-btn', (e, target) => {
      const added = KH.Storage.toggleFavorite('players', { id: p.id, name: p.name });
      target.classList.toggle('is-active', added);
      dom.toast(added ? `${p.name} added to favorites` : `${p.name} removed from favorites`);
      KH.Store.emit(KH.Store.EVENTS.FAVORITES_CHANGED, { kind: 'players' });
    });
  }

  KH.Modules = KH.Modules || {};
  KH.Modules.playerDetail = { render };
})(window.KH = window.KH || {});
