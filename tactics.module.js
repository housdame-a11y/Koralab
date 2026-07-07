/**
 * matches.module.js — browse live / today / upcoming / results fixtures.
 * Cards route into match-detail.module.js for the full breakdown.
 */
(function (KH) {
  'use strict';
  const { dom, format } = KH;

  const TABS = [
    { key: 'live', label: 'Live' },
    { key: 'today', label: 'Today' },
    { key: 'upcoming', label: 'Upcoming' },
    { key: 'results', label: 'Results' },
  ];

  let activeTab = 'live';

  function isToday(iso) { return new Date(iso).toDateString() === new Date().toDateString(); }

  function filterByTab(matches, tab) {
    if (tab === 'live') return matches.filter((m) => format.isLive(m.status));
    if (tab === 'upcoming') return matches.filter((m) => m.status === 'SCHEDULED' || m.status === 'TIMED');
    if (tab === 'results') return matches.filter((m) => m.status === 'FINISHED');
    return matches.filter((m) => isToday(m.utcDate) || format.isLive(m.status));
  }

  function matchCardHtml(m) {
    const live = format.isLive(m.status);
    const isFav = KH.Storage.isFavorite('teams', m.home.id) || KH.Storage.isFavorite('teams', m.away.id);
    return `
      <div class="match-card card--hover" data-route="match" data-param="${m.id}" style="cursor:pointer;">
        <div class="match-card__meta">
          <span class="match-card__status ${live ? 'is-live' : ''}">
            ${live ? '<span class="dot-live"></span> ' + (m.minute ? m.minute + "'" : format.statusLabel(m.status)) : format.kickoffLabel(m.utcDate)}
          </span>
          <button class="fav-toggle ${isFav ? 'is-active' : ''}" data-fav-home='${JSON.stringify({ id: m.home.id, name: m.home.name })}' aria-label="Favorite this fixture's home team">
            <svg viewBox="0 0 24 24" width="18" height="18"><use href="#icon-star"></use></svg>
          </button>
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
        <div class="match-card__footer">
          <span class="match-card__comp">${dom.escapeHtml(m.competition || '')}</span>
          <span class="badge ${live ? 'badge--live' : ''}">${format.statusLabel(m.status)}</span>
        </div>
      </div>`;
  }

  async function draw(container) {
    const list = dom.qs('#matches-list', container);
    const banner = dom.qs('#matches-source', container);
    dom.render(list, Array.from({ length: 4 }).map(() => '<div class="skeleton" style="height:150px"></div>').join(''));

    const { data, source } = await KH.Api.getFixtures();
    const filtered = filterByTab(data, activeTab);

    if (banner) {
      banner.textContent = source === 'demo'
        ? 'Showing demo data — add an API key in Settings for live matches.'
        : source === 'cache' ? 'Showing cached results.' : 'Live from your configured provider.';
      banner.style.display = source === 'demo' ? 'block' : 'none';
    }

    dom.render(list, filtered.length
      ? filtered.map(matchCardHtml).join('')
      : `<div class="empty-state card">
          <svg viewBox="0 0 24 24" width="40" height="40"><use href="#icon-matches"></use></svg>
          <h3>No matches here</h3>
          <p>Try another tab, or check back closer to kickoff.</p>
        </div>`);
  }

  function render(container) {
    dom.render(container, `
      <div class="section__head">
        <h2 class="section__title">Matches</h2>
      </div>
      <p id="matches-source" class="badge" style="display:none; margin-bottom: var(--sp-4);"></p>
      <div class="tab-strip" id="matches-tabs" role="tablist" aria-label="Match filters">
        ${TABS.map((t) => `<button class="tab ${t.key === activeTab ? 'is-active' : ''}" role="tab" aria-selected="${t.key === activeTab}" aria-controls="matches-list" data-tab="${t.key}">${t.label}</button>`).join('')}
      </div>
      <div class="grid grid--cards" id="matches-list" role="tabpanel"></div>
    `);

    dom.on(container, 'click', '[data-tab]', (e, target) => {
      activeTab = target.dataset.tab;
      dom.qsa('[data-tab]', container).forEach((b) => {
        const active = b === target;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-selected', String(active));
      });
      draw(container);
    });

    dom.on(container, 'click', '.fav-toggle', (e, target) => {
      e.stopPropagation();
      const team = JSON.parse(target.dataset.favHome);
      const added = KH.Storage.toggleFavorite('teams', team);
      target.classList.toggle('is-active', added);
      KH.Store.emit(KH.Store.EVENTS.FAVORITES_CHANGED, { kind: 'teams', team, added });
      dom.toast(added ? `${team.name} added to favorites` : `${team.name} removed from favorites`);
    });

    draw(container);
  }

  KH.Modules = KH.Modules || {};
  KH.Modules.matches = { render };
})(window.KH = window.KH || {});
