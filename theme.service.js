/**
 * router.js
 * ----------
 * Minimal hash-based router with lightweight parameter support
 * (#/team/t1, #/player/p12, #/match/m4, #/competition/CRL) alongside
 * flat top-level routes (#/home, #/matches, #/competitions, #/tactics,
 * #/search, #/favorites, #/settings). Keeps KoraHub a single static
 * bundle deployable to GitHub Pages or a WebView with no server routing.
 *
 * Exposed on window.KH.Router
 */
(function (KH) {
  'use strict';

  const DEFAULT_ROUTE = 'home';
  const TOP_LEVEL = ['home', 'matches', 'competitions', 'tactics', 'search', 'favorites', 'settings', 'compare'];
  // name -> module key, param name (if any)
  const DETAIL_ROUTES = {
    match: { module: 'matchDetail', param: 'id' },
    team: { module: 'teamDetail', param: 'id' },
    player: { module: 'playerDetail', param: 'id' },
    competition: { module: 'competitions', param: 'code' },
  };
  // Human-readable labels for the screen-reader route announcer.
  const ROUTE_LABELS = {
    home: 'Home', matches: 'Matches', competitions: 'Competitions',
    tactics: 'Tactical Lab', search: 'Search', favorites: 'Favorites',
    settings: 'Settings', compare: 'Compare',
    match: 'Match details', team: 'Team profile', player: 'Player profile',
    competition: 'Competition details',
  };
  let hasRenderedOnce = false;

  function parseHash() {
    const parts = window.location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
    if (!parts.length) return { name: DEFAULT_ROUTE, param: null };
    const [name, param] = parts;
    if (TOP_LEVEL.includes(name)) return { name, param: param || null };
    if (DETAIL_ROUTES[name]) return { name, param: param || null };
    return { name: DEFAULT_ROUTE, param: null };
  }

  function navHighlightKey(route) {
    // Detail routes highlight their closest parent tab in the nav.
    if (route.name === 'team' || route.name === 'player') return null;
    if (route.name === 'match') return 'matches';
    if (route.name === 'competition') return 'competitions';
    return route.name;
  }

  function updateNavHighlight(route) {
    const key = navHighlightKey(route);
    KH.dom.qsa('.nav-item').forEach((btn) => {
      const isActive = btn.dataset.route === key;
      btn.classList.toggle('is-active', isActive);
      if (isActive) btn.setAttribute('aria-current', 'page');
      else btn.removeAttribute('aria-current');
    });
  }

  function navigate(name, param) {
    const hash = param ? `#/${name}/${param}` : `#/${name}`;
    if (window.location.hash !== hash) window.location.hash = hash;
    else render(parseHash());
  }

  function render(route) {
    // Modals (e.g. the Tactical Lab token editor) are appended directly to
    // <body> so they aren't destroyed by a container re-render; if the
    // person navigates away while one is open, clean it up here instead.
    KH.dom.qsa('.modal-backdrop').forEach((m) => m.remove());

    const root = KH.dom.qs('#view-root');
    updateNavHighlight(route);

    let mod, param = route.param;
    if (TOP_LEVEL.includes(route.name)) {
      mod = KH.Modules[route.name];
    } else if (DETAIL_ROUTES[route.name]) {
      mod = KH.Modules[DETAIL_ROUTES[route.name].module];
    }

    if (!mod || typeof mod.render !== 'function') {
      root.innerHTML = `<div class="empty-state"><h3>Coming soon</h3><p>This section is on its way.</p></div>`;
      return;
    }
    root.scrollTop = 0;
    mod.render(root, param);
    KH.dom.replayAnimation(root, 'route-enter');

    if (hasRenderedOnce) {
      // Skip on the very first paint so we don't steal focus from a
      // person who just landed on the page and hasn't interacted yet.
      KH.dom.focusContainer(root);
      KH.dom.announce(ROUTE_LABELS[route.name] || route.name);
    }
    hasRenderedOnce = true;

    KH.Store.emit(KH.Store.EVENTS.ROUTE_CHANGED, route);
  }

  function currentRoute() { return parseHash().name; }
  function currentParam() { return parseHash().param; }

  function init() {
    window.addEventListener('hashchange', () => render(parseHash()));
    // Delegate all [data-route] clicks app-wide to hash navigation.
    // Supports data-route="team" data-param="t1" as well as plain data-route="home".
    KH.dom.on(document.body, 'click', '[data-route]', (e, target) => {
      e.preventDefault();
      navigate(target.dataset.route, target.dataset.param || null);
    });
    render(parseHash());
  }

  KH.Router = { init, navigate, currentRoute, currentParam };
})(window.KH = window.KH || {});
