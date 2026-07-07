/**
 * api.service.js
 * ---------------
 * The only module that talks to the outside world. Every UI module calls
 * the small, stable KH.Api.* surface below (getLiveMatches, getFixtures)
 * — never fetch() directly — so the data source can change without
 * touching feature code.
 *
 * Three provider options ship out of the box, covering both paths:
 *
 *   'thesportsdb'   Works DIRECTLY from the browser — TheSportsDB sends
 *                   real CORS headers, independently confirmed, so no
 *                   proxy is needed. Free test key "123" works out of
 *                   the box; get your own free key at thesportsdb.com
 *                   for higher limits. Best free option with zero setup.
 *
 *   'football-data' Requires the proxy (football-data.org does not send
 *                   CORS headers — direct browser calls are blocked).
 *
 *   'api-football'  (api-sports.io) Also requires the proxy — RapidAPI/
 *                   api-sports-hosted APIs are key-gated the same way.
 *
 * The proxy is provider-agnostic (see /proxy/korahub-proxy.worker.js):
 * one deployed worker can front football-data.org AND api-football at
 * once, each with its own secret, selected by URL path prefix. That's
 * "many APIs, one proxy" rather than one proxy per provider.
 *
 * Every response is labeled with `source`: 'live' | 'cache' | 'demo'.
 */
(function (KH) {
  'use strict';

  const CACHE_TTL_MS = 60 * 1000;
  const cache = new Map();

  function getSettings() { return KH.Storage.get(KH.Storage.KEYS.SETTINGS); }
  function cacheKey(parts) { return parts.join('|'); }
  function fromCache(key) {
    const hit = cache.get(key);
    if (!hit) return null;
    if (Date.now() - hit.at > CACHE_TTL_MS) { cache.delete(key); return null; }
    return hit.data;
  }
  function toCache(key, data) { cache.set(key, { data, at: Date.now() }); }

  function demoMatches() {
    // Includes anything imported via Settings → Import teams & players,
    // so custom fixtures show up in Matches/Home/the ticker like real ones.
    return (KH.CustomData ? KH.CustomData.allMatches() : KH.SAMPLE.matches);
  }

  // TheSportsDB works with no setup at all (public test key). The other
  // two need either a proxy URL (recommended) or a raw key (only works
  // if you've confirmed that specific provider allows direct browser calls).
  function isConfigured(settings) {
    if (settings.apiProvider === 'thesportsdb') return true;
    return !!((settings.proxyUrl && settings.proxyUrl.trim()) || (settings.apiKey && settings.apiKey.trim()));
  }

  function pad(n) { return String(n).padStart(2, '0'); }
  function toDateStr(d) { return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }

  /* ================= Provider adapters ================= */
  /* Each implements getLiveMatches(settings) / getFixtures(settings, dateISO)
     and returns normalized matches: { id, competition, competitionCode,
     status, minute, utcDate, home:{id,name,tla}, away:{...}, score } */

  const adapters = {
    /* ---------- TheSportsDB: direct, CORS-enabled, no proxy needed ---------- */
    'thesportsdb': {
      keyFor(settings) { return (settings.apiKey && settings.apiKey.trim()) || '123'; },
      base(settings) { return `https://www.thesportsdb.com/api/v1/json/${this.keyFor(settings)}`; },
      normalizeEvent(e) {
        const hasScore = e.intHomeScore !== null && e.intHomeScore !== undefined
          && e.intAwayScore !== null && e.intAwayScore !== undefined;
        const kickoff = new Date(`${e.dateEvent}T${e.strTime || '00:00:00'}Z`);
        const ageMs = Date.now() - kickoff.getTime();
        // TheSportsDB's free tier doesn't expose a reliable live/in-play flag,
        // so status here is a best-effort estimate from kickoff time + score
        // presence, not a guaranteed-accurate live state.
        let status = 'SCHEDULED';
        if (hasScore) status = 'FINISHED';
        else if (ageMs > 0 && ageMs < 2.5 * 60 * 60 * 1000) status = 'IN_PLAY';
        else if (ageMs >= 2.5 * 60 * 60 * 1000) status = 'FINISHED';
        return {
          id: `tsdb-${e.idEvent}`,
          competition: e.strLeague,
          competitionCode: e.idLeague,
          status,
          minute: status === 'IN_PLAY' ? Math.min(90, Math.round(ageMs / 60000)) : null,
          utcDate: kickoff.toISOString(),
          home: { id: `tsdb-${e.idHomeTeam}`, name: e.strHomeTeam, tla: (e.strHomeTeam || '').slice(0, 3).toUpperCase() },
          away: { id: `tsdb-${e.idAwayTeam}`, name: e.strAwayTeam, tla: (e.strAwayTeam || '').slice(0, 3).toUpperCase() },
          score: { home: hasScore ? Number(e.intHomeScore) : null, away: hasScore ? Number(e.intAwayScore) : null },
        };
      },
      async fetchDay(settings, dateStr) {
        const res = await fetch(`${this.base(settings)}/eventsday.php?d=${dateStr}&s=Soccer`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = await res.json();
        return (json.events || []).map((e) => this.normalizeEvent(e));
      },
      async getFixtures(settings, dateISO) {
        return this.fetchDay(settings, dateISO || toDateStr(new Date()));
      },
      async getLiveMatches(settings) {
        const today = await this.fetchDay(settings, toDateStr(new Date()));
        return today.filter((m) => m.status === 'IN_PLAY');
      },
    },

    /* ---------- football-data.org: needs the proxy (no CORS headers) ---------- */
    'football-data': {
      base(settings) {
        const proxy = (settings.proxyUrl || '').trim().replace(/\/$/, '');
        return proxy ? `${proxy}/football-data` : 'https://api.football-data.org/v4';
      },
      headers(settings) {
        if (settings.proxyUrl && settings.proxyUrl.trim()) return {}; // key lives in the worker
        return { 'X-Auth-Token': settings.apiKey || '' };
      },
      normalizeMatch(m) {
        return {
          id: String(m.id),
          competition: m.competition && m.competition.name,
          competitionCode: m.competition && m.competition.code,
          status: m.status,
          minute: m.minute || null,
          utcDate: m.utcDate,
          home: { id: String(m.homeTeam.id), name: m.homeTeam.name, tla: m.homeTeam.tla },
          away: { id: String(m.awayTeam.id), name: m.awayTeam.name, tla: m.awayTeam.tla },
          score: {
            home: m.score && m.score.fullTime ? m.score.fullTime.home : null,
            away: m.score && m.score.fullTime ? m.score.fullTime.away : null,
          },
        };
      },
      async getLiveMatches(settings) {
        const res = await fetch(`${this.base(settings)}/matches?status=LIVE`, { headers: this.headers(settings) });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = await res.json();
        return (json.matches || []).map((m) => this.normalizeMatch(m));
      },
      async getFixtures(settings, dateISO) {
        const url = `${this.base(settings)}/matches${dateISO ? `?dateFrom=${dateISO}&dateTo=${dateISO}` : ''}`;
        const res = await fetch(url, { headers: this.headers(settings) });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = await res.json();
        return (json.matches || []).map((m) => this.normalizeMatch(m));
      },
    },

    /* ---------- api-football (api-sports.io): also needs the proxy ---------- */
    'api-football': {
      base(settings) {
        const proxy = (settings.proxyUrl || '').trim().replace(/\/$/, '');
        return proxy ? `${proxy}/api-football` : 'https://v3.football.api-sports.io';
      },
      headers(settings) {
        if (settings.proxyUrl && settings.proxyUrl.trim()) return {};
        return { 'x-apisports-key': settings.apiKey || '' };
      },
      normalizeMatch(f) {
        const s = f.fixture.status.short; // e.g. 1H, HT, 2H, FT, NS
        const statusMap = { NS: 'SCHEDULED', '1H': 'IN_PLAY', HT: 'PAUSED', '2H': 'IN_PLAY', FT: 'FINISHED', AET: 'FINISHED', PEN: 'FINISHED' };
        return {
          id: String(f.fixture.id),
          competition: f.league && f.league.name,
          competitionCode: f.league && String(f.league.id),
          status: statusMap[s] || 'SCHEDULED',
          minute: f.fixture.status.elapsed || null,
          utcDate: f.fixture.date,
          home: { id: String(f.teams.home.id), name: f.teams.home.name, tla: (f.teams.home.name || '').slice(0, 3).toUpperCase() },
          away: { id: String(f.teams.away.id), name: f.teams.away.name, tla: (f.teams.away.name || '').slice(0, 3).toUpperCase() },
          score: { home: f.goals.home, away: f.goals.away },
        };
      },
      async getLiveMatches(settings) {
        const res = await fetch(`${this.base(settings)}/fixtures?live=all`, { headers: this.headers(settings) });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = await res.json();
        return (json.response || []).map((f) => this.normalizeMatch(f));
      },
      async getFixtures(settings, dateISO) {
        const url = `${this.base(settings)}/fixtures?date=${dateISO || toDateStr(new Date())}`;
        const res = await fetch(url, { headers: this.headers(settings) });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = await res.json();
        return (json.response || []).map((f) => this.normalizeMatch(f));
      },
    },
  };

  function getAdapter(settings) { return adapters[settings.apiProvider] || adapters['thesportsdb']; }

  /* ================= Public surface ================= */

  async function getLiveMatches() {
    const settings = getSettings();
    const key = cacheKey(['live', settings.apiProvider, settings.proxyUrl || '', settings.apiKey || '']);
    const cached = fromCache(key);
    if (cached) return { data: cached, source: 'cache' };

    if (!isConfigured(settings)) {
      return { data: demoMatches().filter((m) => m.status === 'IN_PLAY'), source: 'demo' };
    }
    try {
      const data = await getAdapter(settings).getLiveMatches(settings);
      toCache(key, data);
      return { data, source: 'live' };
    } catch (err) {
      console.warn('[KH.Api] live matches fell back to demo data:', err.message);
      return { data: demoMatches().filter((m) => m.status === 'IN_PLAY'), source: 'demo', error: err.message };
    }
  }

  async function getFixtures(dateISO) {
    const settings = getSettings();
    const key = cacheKey(['fixtures', settings.apiProvider, settings.proxyUrl || '', settings.apiKey || '', dateISO || 'all']);
    const cached = fromCache(key);
    if (cached) return { data: cached, source: 'cache' };

    if (!isConfigured(settings)) {
      return { data: demoMatches(), source: 'demo' };
    }
    try {
      const data = await getAdapter(settings).getFixtures(settings, dateISO);
      toCache(key, data);
      return { data, source: 'live' };
    } catch (err) {
      console.warn('[KH.Api] fixtures fell back to demo data:', err.message);
      return { data: demoMatches(), source: 'demo', error: err.message };
    }
  }

  function clearCache() { cache.clear(); }

  KH.Api = { getLiveMatches, getFixtures, isConfigured, clearCache, adapters };
})(window.KH = window.KH || {});
