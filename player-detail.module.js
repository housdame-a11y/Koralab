/**
 * favorites.module.js — view and manage everything the user has starred:
 * teams, players, competitions and matches. All data comes from Storage;
 * nothing here calls the network.
 */
(function (KH) {
  'use strict';
  const { dom } = KH;

  const ROUTE_FOR = { teams: 'team', players: 'player', competitions: 'competition', matches: 'match' };
  const PARAM_KEY = { teams: 'id', players: 'id', competitions: 'id', matches: 'id' };

  function groupHtml(title, kind, items) {
    if (!items.length) return '';
    const route = ROUTE_FOR[kind];
    return `
      <section class="section">
        <div class="section__head"><h2 class="section__title">${title}</h2></div>
        <div class="grid grid--cards">
          ${items.map((item) => `
            <div class="card card--hover" style="display:flex; align-items:center; justify-content:space-between; gap: var(--sp-3);">
              <div data-route="${route}" data-param="${item.id}" style="display:flex; align-items:center; gap: var(--sp-3); min-width:0; cursor:pointer; flex:1;">
                <span class="match-card__crest">${KH.format.initials(item.name)}</span>
                <span style="font-weight:600; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${dom.escapeHtml(item.name)}</span>
              </div>
              <button class="icon-btn" data-remove-kind="${kind}" data-remove-id="${item.id}" aria-label="Remove favorite">
                <svg viewBox="0 0 24 24" width="18" height="18"><use href="#icon-trash"></use></svg>
              </button>
            </div>
          `).join('')}
        </div>
      </section>`;
  }

  function render(container) {
    const favs = KH.Storage.get(KH.Storage.KEYS.FAVORITES);
    const total = favs.teams.length + favs.players.length + favs.competitions.length + (favs.matches || []).length;

    dom.render(container, `
      <div class="section__head"><h2 class="section__title">Favorites</h2></div>
      ${total === 0 ? `
        <div class="empty-state card">
          <svg viewBox="0 0 24 24" width="40" height="40"><use href="#icon-star"></use></svg>
          <h3>Nothing starred yet</h3>
          <p>Tap the star on any team, player, competition or match to pin it here.</p>
          <button class="btn btn--primary" data-route="search">Find something to follow</button>
        </div>` : `
        ${groupHtml('Teams', 'teams', favs.teams)}
        ${groupHtml('Players', 'players', favs.players)}
        ${groupHtml('Competitions', 'competitions', favs.competitions)}
        ${groupHtml('Matches', 'matches', favs.matches || [])}
      `}
    `);

    // container is the app's persistent #view-root; removing a favorite
    // re-renders this view, so the listener is wired once, ever, to
    // avoid stacking duplicate handlers on repeated removals.
    if (container.dataset.favoritesWired) return;
    container.dataset.favoritesWired = '1';

    dom.on(container, 'click', '[data-remove-kind]', (e, target) => {
      e.stopPropagation();
      const kind = target.dataset.removeKind;
      const id = target.dataset.removeId;
      const favs2 = KH.Storage.get(KH.Storage.KEYS.FAVORITES);
      favs2[kind] = (favs2[kind] || []).filter((x) => String(x.id) !== String(id));
      KH.Storage.set(KH.Storage.KEYS.FAVORITES, favs2);
      KH.Store.emit(KH.Store.EVENTS.FAVORITES_CHANGED, { kind, id, added: false });
      render(container);
      dom.toast('Removed from favorites');
    });
  }

  KH.Modules = KH.Modules || {};
  KH.Modules.favorites = { render };
})(window.KH = window.KH || {});
