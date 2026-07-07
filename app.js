/*
  KoraHub Design Tokens
  ---------------------
  Palette concept: "floodlit pitch at night" — a near-black stadium sky,
  a muted pitch-green for structure, and a floodlight-amber for anything
  live or important. Scoreboard-style condensed type carries scores;
  Inter carries reading; JetBrains Mono carries raw stats/timers.
*/

:root{
  /* ---- Brand palette (theme-independent) ---- */
  --brand-pitch:       #2F8F5B;   /* muted pitch green */
  --brand-pitch-dim:   #1F5E3D;
  --brand-amber:       #E8B94A;   /* floodlight amber — live / accent */
  --brand-amber-dim:   #B98F32;
  --brand-red:         #E2564B;   /* cards / alerts */
  --brand-blue:        #4C8EDB;   /* links / secondary info */

  /* ---- Type families ---- */
  --font-display: 'Oswald', 'Arial Narrow', sans-serif;   /* scoreboard */
  --font-body:    'Inter', system-ui, -apple-system, sans-serif;
  --font-mono:    'JetBrains Mono', 'Courier New', monospace;

  /* ---- Type scale ---- */
  --fs-2xs: 0.6875rem;
  --fs-xs:  0.75rem;
  --fs-sm:  0.875rem;
  --fs-md:  1rem;
  --fs-lg:  1.125rem;
  --fs-xl:  1.375rem;
  --fs-2xl: 1.75rem;
  --fs-3xl: 2.25rem;

  /* ---- Spacing (4px base) ---- */
  --sp-1: 4px;  --sp-2: 8px;  --sp-3: 12px; --sp-4: 16px;
  --sp-5: 20px; --sp-6: 24px; --sp-7: 32px; --sp-8: 40px; --sp-9: 56px;

  /* ---- Radii & elevation ---- */
  --r-sm: 8px; --r-md: 14px; --r-lg: 20px; --r-pill: 999px;
  --shadow-sm: 0 1px 2px rgba(0,0,0,.25);
  --shadow-md: 0 6px 20px rgba(0,0,0,.28);
  --shadow-glow-amber: 0 0 0 1px rgba(232,185,74,.35), 0 0 18px rgba(232,185,74,.18);

  /* ---- Motion ---- */
  --ease-out: cubic-bezier(.2,.7,.2,1);
  --dur-fast: 140ms;
  --dur-med:  260ms;

  /* ---- Layout ---- */
  --header-h: 60px;
  --ticker-h: 40px;
  --nav-h: 64px;
  --max-content-w: 1180px;
}

/* ================= DARK THEME (default) ================= */
:root,
[data-theme="dark"]{
  --bg-canvas:      #0B0F14;
  --bg-raised:      #121821;
  --bg-surface:     #171F29;
  --bg-surface-hi:  #1E2733;
  --border-hairline:#252F3B;

  --text-primary:   #F2F4F3;
  --text-secondary: #9AA7B0;
  --text-muted:     #6B7680;
  --text-on-accent: #0B0F14;

  --accent:         var(--brand-amber);
  --accent-dim:     var(--brand-amber-dim);
  --pitch:          var(--brand-pitch);

  color-scheme: dark;
}

/* ================= LIGHT THEME ================= */
[data-theme="light"]{
  --bg-canvas:      #F3F5F2;
  --bg-raised:      #FFFFFF;
  --bg-surface:     #FFFFFF;
  --bg-surface-hi:  #EDF1EC;
  --border-hairline:#DDE3DC;

  --text-primary:   #10161C;
  --text-secondary: #4A555C;
  --text-muted:     #7C8790;
  --text-on-accent: #10161C;

  --accent:         #B9821F;   /* darker amber for AA contrast on light bg */
  --accent-dim:     #8F6716;
  --pitch:          #1F7A4C;

  color-scheme: light;
}

/* ================= ACCENT ("theme color") ==================
   Layered on top of dark/light via [data-accent] on <html>. Each
   accent ships a dark-mode and light-mode value so contrast stays
   correct regardless of mode. Default is amber if unset. ============= */
[data-accent="amber"]{ --accent: var(--brand-amber); --accent-dim: var(--brand-amber-dim); }
[data-theme="light"][data-accent="amber"]{ --accent:#B9821F; --accent-dim:#8F6716; }

[data-accent="emerald"]{ --accent:#4FD08B; --accent-dim:#33A46B; }
[data-theme="light"][data-accent="emerald"]{ --accent:#1F8F5C; --accent-dim:#166B45; }

[data-accent="sky"]{ --accent:#57B6E8; --accent-dim:#3A8FBD; }
[data-theme="light"][data-accent="sky"]{ --accent:#1E7FAE; --accent-dim:#155F82; }

[data-accent="crimson"]{ --accent:#E2564B; --accent-dim:#B8433A; }
[data-theme="light"][data-accent="crimson"]{ --accent:#C43B31; --accent-dim:#992D25; }

[data-accent="violet"]{ --accent:#A084E8; --accent-dim:#7C60BD; }
[data-theme="light"][data-accent="violet"]{ --accent:#6B4FC4; --accent-dim:#4F3A93; }

/* ================= ACCENT (theme color) OVERRIDES =================
   Selectable in Settings -> Appearance -> Theme colors. Each swaps only
   --accent/--accent-dim so live-score emphasis, active nav state, and
   primary buttons follow the choice without touching layout or type. */
[data-accent="blue"]{ --accent: var(--brand-blue); --accent-dim: #3A6FB0; }
[data-theme="light"][data-accent="blue"]{ --accent: #2F63A8; --accent-dim: #244C82; }

[data-accent="green"]{ --accent: var(--brand-pitch); --accent-dim: var(--brand-pitch-dim); --text-on-accent: #F2F4F3; }
[data-theme="light"][data-accent="green"]{ --accent: #1F7A4C; --accent-dim: #175C39; --text-on-accent: #F2F4F3; }

[data-accent="red"]{ --accent: var(--brand-red); --accent-dim: #B5443B; --text-on-accent: #F2F4F3; }
[data-theme="light"][data-accent="red"]{ --accent: #C24940; --accent-dim: #9C3931; --text-on-accent: #F2F4F3; }
