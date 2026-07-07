/**
 * compare.module.js — Part 1 scope: saved comparison slots backed by
 * Storage. Head-to-head stat pulls from the live API arrive once the
 * Matches/Teams data layer is deepened in a later part.
 */
(function (KH) {
  'use strict';
  const { dom } = KH;

  function render(container) {
    const favTeams = KH.Storage.get(KH.Storage.KEYS.FAVORITES).teams;
    const comparisons = KH.Storage.get(KH.Storage.KEYS.COMPARISONS);

    dom.render(container, `
      <div class="section__head"><h2 class="section__title">Compare</h2></div>

      ${favTeams.length < 2 ? `
        <div class="empty-state card">
          <svg viewBox="0 0 24 24" width="40" height="40"><use href="#icon-compare"></use></svg>
          <h3>Star two teams to compare</h3>
          <p>Add at least two teams to Favorites from Matches, then build a comparison here.</p>
          <button class="btn btn--primary" data-route="matches">Browse matches</button>
        </div>` : `
        <div class="card" style="margin-bottom:var(--sp-6); display:flex; gap:var(--sp-3); flex-wrap:wrap; align-items:center;">
          <select id="team-a" style="flex:1; min-width:160px; background:var(--bg-surface); border:1px solid var(--border-hairline); border-radius:var(--r-md); padding:var(--sp-3); color:var(--text-primary);">
            ${favTeams.map((t) => `<option value="${t.id}">${dom.escapeHtml(t.name)}</option>`).join('')}
          </select>
          <span style="color:var(--text-muted); font-family:var(--font-display);">VS</span>
          <select id="team-b" style="flex:1; min-width:160px; background:var(--bg-surface); border:1px solid var(--border-hairline); border-radius:var(--r-md); padding:var(--sp-3); color:var(--text-primary);">
            ${favTeams.map((t, i) => `<option value="${t.id}" ${i === 1 ? 'selected' : ''}>${dom.escapeHtml(t.name)}</option>`).join('')}
          </select>
          <button class="btn btn--primary" id="save-comparison">Save comparison</button>
        </div>
      `}

      <div class="grid grid--cards" id="comparisons-list">
        ${comparisons.length ? comparisons.map((c) => `
          <div class="card" data-id="${c.id}">
            <div style="display:flex; justify-content:space-between;">
              <strong>${dom.escapeHtml(c.labelA)} <span style="color:var(--text-muted)">vs</span> ${dom.escapeHtml(c.labelB)}</strong>
              <button class="icon-btn" data-delete-comp="${c.id}" aria-label="Delete comparison">
                <svg viewBox="0 0 24 24" width="18" height="18"><use href="#icon-trash"></use></svg>
              </button>
            </div>
          </div>
        `).join('') : `<p style="color:var(--text-muted); font-size:var(--fs-sm);">Saved comparisons will appear here.</p>`}
      </div>
    `);

    // container is the app's persistent #view-root; saving or deleting a
    // comparison re-renders this view, so listeners are wired once, ever.
    if (container.dataset.compareWired) return;
    container.dataset.compareWired = '1';

    dom.on(container, 'click', '#save-comparison', () => {
      const aId = dom.qs('#team-a', container).value;
      const bId = dom.qs('#team-b', container).value;
      if (aId === bId) { dom.toast('Pick two different teams'); return; }
      const freshFavTeams = KH.Storage.get(KH.Storage.KEYS.FAVORITES).teams;
      const a = freshFavTeams.find((t) => String(t.id) === aId);
      const b = freshFavTeams.find((t) => String(t.id) === bId);
      if (!a || !b) { dom.toast('Pick two teams from the lists above'); return; }
      KH.Storage.addToCollection(KH.Storage.KEYS.COMPARISONS, {
        id: `c_${Date.now()}`, type: 'team', entityIds: [aId, bId],
        labelA: a.name, labelB: b.name, createdAt: new Date().toISOString(),
      });
      dom.toast('Comparison saved');
      render(container);
    });

    dom.on(container, 'click', '[data-delete-comp]', (e, target) => {
      KH.Storage.removeFromCollection(KH.Storage.KEYS.COMPARISONS, target.dataset.deleteComp);
      render(container);
    });
  }

  KH.Modules = KH.Modules || {};
  KH.Modules.compare = { render };
})(window.KH = window.KH || {});
