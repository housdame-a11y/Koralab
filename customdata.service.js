/**
 * tactics.module.js — Tactical Lab
 * -----------------------------------
 * An interactive drag-and-drop formation board: pick a shape, drag any
 * of the 11 tokens anywhere on the pitch, tap a token to name it (type
 * freely, or pull a real player straight from any club's squad), save
 * as many named formations as you like. Everything persists through
 * KH.Storage — nothing here talks to the network.
 *
 * Drag uses the Pointer Events API (one code path for mouse, touch and
 * pen), with `touch-action:none` on the pitch so dragging doesn't fight
 * the browser's scroll gestures on phones/tablets.
 */
(function (KH) {
  'use strict';
  const { dom } = KH;

  /* ---------------- formation shape templates ---------------- */
  // Authored in portrait terms (y:0 = opponent's goal, y:100 = own goal,
  // GK at the bottom) since that's the natural way to lay out a formation
  // on paper, then transposed once into the wide landscape board KoraHub
  // actually renders (own goal on the left, attacking left-to-right) —
  // see toLandscape() below. Editing PORTRAIT_TEMPLATES is the natural
  // place to tweak a shape; the board itself never uses this shape directly.
  const PORTRAIT_TEMPLATES = {
    '4-3-3': [
      { role: 'GK', x: 50, y: 92 },
      { role: 'LB', x: 16, y: 72 }, { role: 'CB', x: 36, y: 76 }, { role: 'CB', x: 64, y: 76 }, { role: 'RB', x: 84, y: 72 },
      { role: 'CM', x: 30, y: 50 }, { role: 'CM', x: 50, y: 54 }, { role: 'CM', x: 70, y: 50 },
      { role: 'LW', x: 18, y: 24 }, { role: 'ST', x: 50, y: 16 }, { role: 'RW', x: 82, y: 24 },
    ],
    '4-4-2': [
      { role: 'GK', x: 50, y: 92 },
      { role: 'LB', x: 16, y: 72 }, { role: 'CB', x: 36, y: 76 }, { role: 'CB', x: 64, y: 76 }, { role: 'RB', x: 84, y: 72 },
      { role: 'LM', x: 16, y: 48 }, { role: 'CM', x: 38, y: 52 }, { role: 'CM', x: 62, y: 52 }, { role: 'RM', x: 84, y: 48 },
      { role: 'ST', x: 38, y: 18 }, { role: 'ST', x: 62, y: 18 },
    ],
    '3-5-2': [
      { role: 'GK', x: 50, y: 92 },
      { role: 'CB', x: 30, y: 76 }, { role: 'CB', x: 50, y: 80 }, { role: 'CB', x: 70, y: 76 },
      { role: 'LWB', x: 10, y: 50 }, { role: 'CM', x: 36, y: 54 }, { role: 'CM', x: 50, y: 58 }, { role: 'CM', x: 64, y: 54 }, { role: 'RWB', x: 90, y: 50 },
      { role: 'ST', x: 40, y: 18 }, { role: 'ST', x: 60, y: 18 },
    ],
    '4-2-3-1': [
      { role: 'GK', x: 50, y: 92 },
      { role: 'LB', x: 16, y: 72 }, { role: 'CB', x: 36, y: 76 }, { role: 'CB', x: 64, y: 76 }, { role: 'RB', x: 84, y: 72 },
      { role: 'CDM', x: 38, y: 58 }, { role: 'CDM', x: 62, y: 58 },
      { role: 'LW', x: 20, y: 36 }, { role: 'CAM', x: 50, y: 38 }, { role: 'RW', x: 80, y: 36 },
      { role: 'ST', x: 50, y: 16 },
    ],
    '3-4-3': [
      { role: 'GK', x: 50, y: 92 },
      { role: 'CB', x: 30, y: 76 }, { role: 'CB', x: 50, y: 80 }, { role: 'CB', x: 70, y: 76 },
      { role: 'LM', x: 12, y: 50 }, { role: 'CM', x: 38, y: 52 }, { role: 'CM', x: 62, y: 52 }, { role: 'RM', x: 88, y: 50 },
      { role: 'LW', x: 18, y: 20 }, { role: 'ST', x: 50, y: 15 }, { role: 'RW', x: 82, y: 20 },
    ],
  };

  // Transpose portrait (x=width, y=length) into landscape (x=length, y=width):
  // newX = 100 - oldY  (own goal side flips from "bottom" to "left")
  // newY = oldX        (width axis carries straight across)
  function toLandscape(list) {
    return list.map((t) => ({ role: t.role, x: 100 - t.y, y: t.x }));
  }
  const TEMPLATES = {};
  Object.keys(PORTRAIT_TEMPLATES).forEach((shape) => { TEMPLATES[shape] = toLandscape(PORTRAIT_TEMPLATES[shape]); });
  const SHAPES = Object.keys(TEMPLATES);

  function slotsFromTemplate(shape) {
    return TEMPLATES[shape].map((t, i) => ({
      slotId: `s${i}`, role: t.role, x: t.x, y: t.y,
      number: i + 1, label: '', playerId: null,
    }));
  }

  function blankFormation(shape) {
    return { id: null, name: 'Untitled formation', shape, players: slotsFromTemplate(shape || SHAPES[0]) };
  }

  /* ---------------- module state ---------------- */
  let current = null;   // the formation currently on the board
  let dirty = false;    // unsaved changes since last Save
  let boardEl = null;   // cached pitch-board element for drag math

  function loadSavedList() { return KH.Storage.get(KH.Storage.KEYS.FORMATIONS); }

  /* ---------------- pitch markings (static per render) ---------------- */
  function pitchSvg() {
    return `
      <svg class="pitch-svg" viewBox="-2 -2 104 72" preserveAspectRatio="none">
        <rect x="1" y="1" width="98" height="66"/>
        <line x1="50" y1="1" x2="50" y2="67"/>
        <circle cx="50" cy="34" r="9.15"/>
        <circle class="pitch-spot" cx="50" cy="34" r="0.5"/>
        <rect x="1" y="13.84" width="16.5" height="40.32"/>
        <rect x="1" y="24.84" width="5.5" height="18.32"/>
        <circle class="pitch-spot" cx="12.5" cy="34" r="0.5"/>
        <rect x="82.5" y="13.84" width="16.5" height="40.32"/>
        <rect x="93.5" y="24.84" width="5.5" height="18.32"/>
        <circle class="pitch-spot" cx="87.5" cy="34" r="0.5"/>
        <rect x="-1.5" y="29" width="2.5" height="10"/>
        <rect x="99" y="29" width="2.5" height="10"/>
      </svg>`;
  }

  function tokenHtml(p) {
    const empty = !p.label && !p.playerId;
    return `
      <div class="pitch-token ${empty ? 'pitch-token--empty' : ''}" data-slot="${p.slotId}" style="left:${p.x}%; top:${p.y}%;">
        <div class="pitch-token__circle">${empty ? p.role : p.number}</div>
        ${!empty ? `<span class="pitch-token__label">${dom.escapeHtml(p.label || '')}</span>` : ''}
      </div>`;
  }

  function pitchInnerHtml() {
    return `${pitchSvg()}${current.players.map(tokenHtml).join('')}`;
  }

  function boardHtml() {
    return `
      <div class="pitch-wrap">
        <div class="pitch-board" id="pitch-board">
          ${pitchInnerHtml()}
        </div>
        <p class="text-muted" style="font-size:var(--fs-xs); text-align:center; margin-top:var(--sp-2);">
          Drag a token to reposition. Tap a token to name it.
        </p>
      </div>`;
  }

  function savedListHtml() {
    const list = loadSavedList();
    if (!list.length) return `<p class="text-muted" style="font-size:var(--fs-sm);">Nothing saved yet — build a formation and hit Save.</p>`;
    return `<div class="grid grid--cards">${list.map((f) => `
      <div class="card formation-card ${current.id === f.id ? 'is-current' : ''}" data-id="${f.id}">
        <div style="display:flex; justify-content:space-between; align-items:flex-start;">
          <div>
            <div style="font-family:var(--font-display); font-size:var(--fs-lg);">${dom.escapeHtml(f.name)}</div>
            <div class="badge" style="margin-top:6px;">${f.shape}</div>
          </div>
          <button class="icon-btn" data-delete-formation="${f.id}" aria-label="Delete formation">
            <svg viewBox="0 0 24 24" width="18" height="18"><use href="#icon-trash"></use></svg>
          </button>
        </div>
        <div class="formation-card__actions">
          <button class="btn btn--ghost btn--sm" data-load-formation="${f.id}">Edit on board</button>
        </div>
      </div>`).join('')}</div>`;
  }

  function toolbarHtml() {
    return `
      <div class="tactics-toolbar">
        <div class="field">
          <label for="formation-name">Formation name</label>
          <input id="formation-name" type="text" value="${dom.escapeHtml(current.name)}" placeholder="e.g. Sunday League 4-3-3">
        </div>
        <div class="field" style="max-width:160px;">
          <label for="formation-shape">Shape</label>
          <select id="formation-shape">
            ${SHAPES.map((s) => `<option value="${s}" ${s === current.shape ? 'selected' : ''}>${s}</option>`).join('')}
          </select>
        </div>
        <div class="field" style="max-width:220px;">
          <label for="fill-squad">Fill from a club's squad</label>
          <select id="fill-squad">
            <option value="">— choose a club —</option>
            <optgroup label="Demo clubs">
              ${KH.SAMPLE.teams.map((t) => `<option value="${t.id}">${dom.escapeHtml(t.name)}</option>`).join('')}
            </optgroup>
            ${KH.CustomData.getTeams().length ? `<optgroup label="Your imported clubs">
              ${KH.CustomData.getTeams().map((t) => `<option value="${t.id}">${dom.escapeHtml(t.name)}</option>`).join('')}
            </optgroup>` : ''}
          </select>
        </div>
        <div class="tactics-toolbar__actions">
          <button class="btn btn--ghost btn--sm" id="reset-positions">Reset positions</button>
          <button class="btn btn--ghost btn--sm" id="clear-names">Clear names</button>
          <button class="btn btn--ghost btn--sm" id="new-formation">New</button>
          <button class="btn btn--primary btn--sm" id="save-formation">Save${dirty ? '<span class="dirty-dot" title="Unsaved changes"></span>' : ''}</button>
        </div>
      </div>`;
  }

  function fullHtml() {
    return `
      <div class="section__head"><h2 class="section__title">Tactical Lab</h2></div>
      ${toolbarHtml()}
      <div class="tactics-layout">
        ${boardHtml()}
        <div class="section" style="margin-top:var(--sp-6);">
          <div class="section__head"><h3 style="font-size:var(--fs-sm); color:var(--text-secondary); text-transform:uppercase;">Starting XI</h3></div>
          <div id="slot-summary" class="grid" style="grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap:var(--sp-2);">
            ${current.players.map((p) => `
              <button class="tab" style="justify-content:flex-start; text-align:left;" data-slot-jump="${p.slotId}">
                <strong style="font-family:var(--font-mono); margin-right:6px;">${p.number}</strong>
                ${p.label ? dom.escapeHtml(p.label) : `<span class="text-muted">${p.role} — tap to assign</span>`}
              </button>`).join('')}
          </div>
        </div>
      </div>

      <div class="section" style="margin-top:var(--sp-7);">
        <div class="section__head"><h3 style="font-size:var(--fs-sm); color:var(--text-secondary); text-transform:uppercase;">Saved formations</h3></div>
        <div id="saved-formations-list">${savedListHtml()}</div>
      </div>
    `;
  }

  /* ---------------- drag handling (direct DOM, no re-render mid-drag) ---------------- */
  function attachDrag(container) {
    boardEl = dom.qs('#pitch-board', container);
    if (!boardEl) return;

    let dragging = null; // { tokenEl, slotId, startX, startY, moved }

    boardEl.addEventListener('pointerdown', (e) => {
      const token = e.target.closest('.pitch-token');
      if (!token) return;
      token.setPointerCapture(e.pointerId);
      dragging = {
        tokenEl: token, slotId: token.dataset.slot,
        startClientX: e.clientX, startClientY: e.clientY, moved: false,
        // Cached once: the board doesn't move/resize mid-drag, so re-measuring
        // on every pointermove would force a needless layout reflow per frame.
        rect: boardEl.getBoundingClientRect(),
      };
      token.classList.add('is-dragging');
    });

    boardEl.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      const dx = e.clientX - dragging.startClientX;
      const dy = e.clientY - dragging.startClientY;
      if (Math.abs(dx) > 4 || Math.abs(dy) > 4) dragging.moved = true;
      if (!dragging.moved) return;

      const rect = dragging.rect;
      let xPct = ((e.clientX - rect.left) / rect.width) * 100;
      let yPct = ((e.clientY - rect.top) / rect.height) * 100;
      xPct = Math.max(4, Math.min(96, xPct));
      yPct = Math.max(4, Math.min(96, yPct));
      dragging.lastX = xPct;
      dragging.lastY = yPct;

      // Batch to one style write per animation frame — a fast mouse/trackpad
      // can fire many pointermove events per frame, and only the last
      // position before paint actually matters.
      if (!dragging.rafScheduled) {
        dragging.rafScheduled = true;
        requestAnimationFrame(() => {
          if (!dragging) return;
          dragging.tokenEl.style.left = dragging.lastX + '%';
          dragging.tokenEl.style.top = dragging.lastY + '%';
          dragging.rafScheduled = false;
        });
      }
    });

    function endDrag(e) {
      if (!dragging) return;
      dragging.tokenEl.classList.remove('is-dragging');
      const slot = current.players.find((p) => p.slotId === dragging.slotId);
      if (dragging.moved && slot) {
        slot.x = dragging.lastX;
        slot.y = dragging.lastY;
        dirty = true;
        updateSaveButton(container);
      } else if (!dragging.moved) {
        openTokenEditor(container, dragging.slotId);
      }
      dragging = null;
    }
    boardEl.addEventListener('pointerup', endDrag);
    boardEl.addEventListener('pointercancel', endDrag);
  }

  function updateSaveButton(container) {
    const btn = dom.qs('#save-formation', container);
    if (btn) btn.innerHTML = `Save${dirty ? '<span class="dirty-dot" title="Unsaved changes"></span>' : ''}`;
  }

  /* ---------------- token editor modal ---------------- */
  function openTokenEditor(container, slotId) {
    const slot = current.players.find((p) => p.slotId === slotId);
    if (!slot) return;

    const backdrop = dom.el(`<div class="modal-backdrop"></div>`);
    backdrop.innerHTML = `
      <div class="modal-sheet" role="dialog" aria-modal="true" aria-label="Edit player">
        <div class="modal-sheet__head">
          <strong>${slot.role} — slot ${Number(slotId.slice(1)) + 1}</strong>
          <button class="icon-btn" id="editor-close" aria-label="Close" style="font-size:20px; line-height:1;">&times;</button>
        </div>
        <div class="field">
          <label for="editor-name">Name</label>
          <input id="editor-name" type="text" value="${dom.escapeHtml(slot.label)}" placeholder="Type a name…">
        </div>
        <div class="field">
          <label for="editor-number">Shirt number</label>
          <input id="editor-number" type="text" inputmode="numeric" value="${slot.number}">
        </div>
        <div class="field">
          <label for="squad-search">Or pick a real player</label>
          <input id="squad-search" type="text" placeholder="Search players…" autocomplete="off">
          <div class="squad-pick-list" id="squad-pick-list"></div>
        </div>
        <div class="modal-sheet__actions">
          <button class="btn btn--primary" id="editor-save">Done</button>
          <button class="btn btn--ghost" id="editor-clear">Clear slot</button>
        </div>
      </div>`;
    document.body.appendChild(backdrop);

    function renderPicks(query) {
      const q = (query || '').toLowerCase();
      const matches = KH.CustomData.allPlayers().filter((p) => !q || p.name.toLowerCase().includes(q)).slice(0, 30);
      dom.render(dom.qs('#squad-pick-list', backdrop), matches.map((p) => `
        <div class="squad-pick-row" data-pick-player="${p.id}">
          <span>${dom.escapeHtml(p.name)}</span>
          <span class="text-muted">${p.position} · ${dom.escapeHtml(p.teamName)}</span>
        </div>`).join('') || `<p class="text-muted" style="font-size:var(--fs-sm);">No matches.</p>`);
    }
    renderPicks('');

    dom.qs('#squad-search', backdrop).addEventListener('input', (e) => renderPicks(e.target.value));

    dom.on(backdrop, 'click', '[data-pick-player]', (e, target) => {
      const player = KH.CustomData.allPlayers().find((p) => p.id === target.dataset.pickPlayer);
      if (!player) return;
      dom.qs('#editor-name', backdrop).value = player.name;
      dom.qs('#editor-number', backdrop).value = player.number;
      backdrop.dataset.pickedPlayerId = player.id;
    });

    function close() { backdrop.remove(); }
    backdrop.addEventListener('click', (e) => { if (e.target === backdrop) close(); });
    dom.qs('#editor-close', backdrop).addEventListener('click', close);

    dom.qs('#editor-save', backdrop).addEventListener('click', () => {
      slot.label = dom.qs('#editor-name', backdrop).value.trim();
      slot.number = dom.qs('#editor-number', backdrop).value.trim() || slot.number;
      slot.playerId = backdrop.dataset.pickedPlayerId || slot.playerId || null;
      dirty = true;
      close();
      rerenderBoardAndSummary(container);
    });

    dom.qs('#editor-clear', backdrop).addEventListener('click', () => {
      slot.label = ''; slot.playerId = null;
      dirty = true;
      close();
      rerenderBoardAndSummary(container);
    });
  }

  function rerenderBoardAndSummary(container) {
    // #pitch-board itself isn't recreated here, only its children — the
    // pointer listeners attached to it in attachDrag() are still bound,
    // so we deliberately do NOT call attachDrag() again (that would
    // double-attach handlers on the same element).
    dom.render(dom.qs('#pitch-board', container), pitchInnerHtml());
    const summary = dom.qs('#slot-summary', container);
    if (summary) {
      dom.render(summary, current.players.map((p) => `
        <button class="tab" style="justify-content:flex-start; text-align:left;" data-slot-jump="${p.slotId}">
          <strong style="font-family:var(--font-mono); margin-right:6px;">${p.number}</strong>
          ${p.label ? dom.escapeHtml(p.label) : `<span class="text-muted">${p.role} — tap to assign</span>`}
        </button>`).join(''));
    }
    updateSaveButton(container);
  }

  /* ---------------- squad auto-fill ---------------- */
  function fillFromSquad(teamId) {
    const team = KH.CustomData.allTeams().find((t) => t.id === teamId);
    if (!team) return;
    const byGroup = {
      Goalkeeper: team.squad.filter((p) => p.positionGroup === 'Goalkeeper'),
      Defender: team.squad.filter((p) => p.positionGroup === 'Defender'),
      Midfielder: team.squad.filter((p) => p.positionGroup === 'Midfielder'),
      Forward: team.squad.filter((p) => p.positionGroup === 'Forward'),
    };
    const used = new Set();
    const pickFor = (role) => {
      const group = role === 'GK' ? 'Goalkeeper'
        : ['CB', 'LB', 'RB', 'LWB', 'RWB'].includes(role) ? 'Defender'
        : ['CM', 'CDM', 'CAM', 'LM', 'RM'].includes(role) ? 'Midfielder' : 'Forward';
      const pool = byGroup[group] || [];
      const pick = pool.find((p) => !used.has(p.id)) || team.squad.find((p) => !used.has(p.id));
      if (pick) used.add(pick.id);
      return pick;
    };
    current.players = current.players.map((slot) => {
      const player = pickFor(slot.role);
      return player
        ? { ...slot, label: player.name, number: player.number, playerId: player.id }
        : { ...slot, label: '', playerId: null };
    });
    current.name = `${team.name} (${current.shape})`;
    dirty = true;
  }

  /* ---------------- main render ---------------- */
  function render(container) {
    if (!current) {
      const saved = loadSavedList();
      current = saved.length ? JSON.parse(JSON.stringify(saved[0])) : blankFormation('4-3-3');
      dirty = false;
    }

    dom.render(container, fullHtml());
    attachDrag(container); // #pitch-board is recreated by the line above, so this must run every time

    // container is the app's persistent #view-root, reused across every
    // route for the app's lifetime — and unlike most modules, this one
    // calls render() repeatedly *within* a single visit (Save/New/Load/
    // shape change all re-render). Wiring delegated listeners more than
    // once would stack duplicate handlers on the same element, so they're
    // attached exactly once per container, ever.
    if (container.dataset.tacticsWired) return;
    container.dataset.tacticsWired = '1';

    dom.on(container, 'input', '#formation-name', (e, target) => { current.name = target.value; dirty = true; updateSaveButton(container); });

    dom.on(container, 'change', '#formation-shape', (e, target) => {
      current.shape = target.value;
      const template = slotsFromTemplate(target.value);
      // Keep whatever names/numbers already exist per slot index; only shape/x/y reset.
      current.players = template.map((t, i) => ({ ...t, label: current.players[i] ? current.players[i].label : '', number: current.players[i] ? current.players[i].number : t.number, playerId: current.players[i] ? current.players[i].playerId : null }));
      dirty = true;
      render(container);
    });

    dom.on(container, 'change', '#fill-squad', (e, target) => {
      if (!target.value) return;
      fillFromSquad(target.value);
      render(container);
    });

    dom.on(container, 'click', '#reset-positions', () => {
      const template = TEMPLATES[current.shape];
      current.players.forEach((p, i) => { p.x = template[i].x; p.y = template[i].y; });
      dirty = true;
      rerenderBoardAndSummary(container);
      dom.toast('Positions reset to the default shape');
    });

    dom.on(container, 'click', '#clear-names', () => {
      current.players.forEach((p) => { p.label = ''; p.playerId = null; });
      dirty = true;
      rerenderBoardAndSummary(container);
    });

    dom.on(container, 'click', '#new-formation', () => {
      current = blankFormation(current.shape);
      dirty = false;
      render(container);
    });

    dom.on(container, 'click', '#save-formation', () => {
      current.updatedAt = new Date().toISOString();
      if (current.id) {
        const list = loadSavedList().map((f) => (f.id === current.id ? current : f));
        KH.Storage.set(KH.Storage.KEYS.FORMATIONS, list);
      } else {
        current.id = `f_${Date.now()}`;
        current.createdAt = current.updatedAt;
        KH.Storage.addToCollection(KH.Storage.KEYS.FORMATIONS, current);
      }
      dirty = false;
      dom.toast('Formation saved');
      render(container);
    });

    dom.on(container, 'click', '[data-load-formation]', (e, target) => {
      const f = loadSavedList().find((x) => x.id === target.dataset.loadFormation);
      if (!f) return;
      current = JSON.parse(JSON.stringify(f));
      dirty = false;
      render(container);
      dom.toast(`Editing "${f.name}"`);
    });

    dom.on(container, 'click', '[data-delete-formation]', (e, target) => {
      KH.Storage.removeFromCollection(KH.Storage.KEYS.FORMATIONS, target.dataset.deleteFormation);
      if (current.id === target.dataset.deleteFormation) { current = null; }
      render(container);
      dom.toast('Formation deleted');
    });

    dom.on(container, 'click', '[data-slot-jump]', (e, target) => {
      openTokenEditor(container, target.dataset.slotJump);
    });
  }

  KH.Modules = KH.Modules || {};
  KH.Modules.tactics = { render };
})(window.KH = window.KH || {});
