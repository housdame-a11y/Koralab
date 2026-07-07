/**
 * app.js
 * -------
 * Application entry point. Boots services in dependency order, wires up
 * the persistent chrome (theme toggle, live ticker), and starts routing.
 */
(function (KH) {
  'use strict';

  const TICKER_REFRESH_MS = 45 * 1000;

  function tickerItemHtml(m) {
    const live = KH.format.isLive(m.status);
    return `
      <span class="ticker__item ${live ? 'ticker__item--live' : ''}">
        <strong>${KH.dom.escapeHtml(m.home.tla || m.home.name)}</strong>
        <span class="tk-score">${m.score.home ?? '-'} - ${m.score.away ?? '-'}</span>
        <strong>${KH.dom.escapeHtml(m.away.tla || m.away.name)}</strong>
      </span>`;
  }

  async function refreshTicker() {
    const track = KH.dom.qs('#ticker-track');
    if (!track) return;
    const { data } = await KH.Api.getLiveMatches();
    const items = data.length ? data : (await KH.Api.getFixtures()).data.slice(0, 6);
    if (!items.length) {
      track.innerHTML = `<span class="ticker__item ticker__item--placeholder">No matches to show right now</span>`;
      return;
    }
    // Duplicate the list so the CSS marquee (-50%) loops seamlessly.
    const html = items.map(tickerItemHtml).join('');
    track.innerHTML = html + html;
  }

  function wireThemeToggle() {
    const btn = KH.dom.qs('#theme-toggle');
    if (btn) btn.addEventListener('click', () => KH.Theme.toggle());
  }

  function wireSearch() {
    const input = KH.dom.qs('#global-search');
    if (!input) return;
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && input.value.trim()) {
        KH.Search.setPending(input.value.trim());
        KH.Router.navigate('search');
        input.blur();
      }
    });
  }

  /** Arrow-key/Home/End navigation for every [role="tab"] strip in the app
   * (Matches filters, and the Overview/Stats/Lineups/etc. tabs on match,
   * team, player and competition pages) — one delegated listener covers
   * all of them, present or future, with no per-module wiring needed. */
  function wireTabKeyboardNav() {
    document.body.addEventListener('keydown', (e) => {
      const tab = e.target.closest('[role="tab"]');
      if (!tab) return;
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
      const list = KH.dom.qsa('[role="tab"]', tab.closest('[role="tablist"]'));
      if (list.length < 2) return;
      let idx = list.indexOf(tab);
      if (e.key === 'ArrowRight') idx = (idx + 1) % list.length;
      else if (e.key === 'ArrowLeft') idx = (idx - 1 + list.length) % list.length;
      else if (e.key === 'Home') idx = 0;
      else if (e.key === 'End') idx = list.length - 1;
      e.preventDefault();
      list[idx].focus();
      list[idx].click();
    });
  }

  /** Performance: don't keep polling the live ticker (network + DOM
   * churn) while the tab is in the background — resume immediately
   * when the person comes back. Wired directly in init() below. */

  function init() {
    KH.Theme.init();
    wireThemeToggle();
    wireSearch();
    wireTabKeyboardNav();
    KH.Router.init();

    let tickerTimer = null;
    function startTicker() {
      if (tickerTimer) return;
      refreshTicker();
      tickerTimer = setInterval(refreshTicker, TICKER_REFRESH_MS);
    }
    function stopTicker() {
      clearInterval(tickerTimer);
      tickerTimer = null;
    }
    startTicker();
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) stopTicker();
      else startTicker();
    });

    KH.Store.on(KH.Store.EVENTS.SETTINGS_CHANGED, refreshTicker);
    KH.Store.on(KH.Store.EVENTS.FAVORITES_CHANGED, () => {
      // Re-render whatever view is active so favorite state stays in sync.
      KH.Router.navigate(KH.Router.currentRoute());
    });
  }

  document.addEventListener('DOMContentLoaded', init);
})(window.KH = window.KH || {});
