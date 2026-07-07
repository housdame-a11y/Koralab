/**
 * customdata.service.js
 * -----------------------
 * Lets someone add their own teams, players and (optionally) matches
 * by importing a JSON file — for a Sunday league side, a fantasy
 * league, or anything else that isn't in the bundled demo dataset.
 * Imported data is normalized into the same shape KH.SAMPLE uses, so
 * every screen (search, squads, player profiles, the Tactical Lab's
 * squad-fill, Matches/Home) can treat custom and demo data identically
 * without special-casing. Everything is merged additively — importing
 * again adds more, it never silently overwrites what's there.
 *
 * Expected JSON shape (a bare array of teams also works):
 * {
 *   "teams": [
 *     {
 *       "name": "Riverside FC",              // required
 *       "tla": "RIV",                        // optional, auto-derived if omitted
 *       "country": "Sunday League",           // optional
 *       "founded": 2010,                      // optional
 *       "coach": "Alex Rivera",               // optional
 *       "stadium": { "name": "Riverside Ground", "city": "Riverside", "capacity": 500 },
 *       "squad": [
 *         { "name": "Sam Carter", "position": "GK", "number": 1, "nationality": "England", "age": 24 }
 *       ]
 *     }
 *   ],
 *   "matches": [
 *     {
 *       "competition": "Sunday League Cup",
 *       "status": "SCHEDULED",                // SCHEDULED | IN_PLAY | FINISHED
 *       "utcDate": "2026-07-20T15:00:00Z",
 *       "home": "Riverside FC",               // matched by team name (custom or demo)
 *       "away": "Another Team",
 *       "homeScore": null,
 *       "awayScore": null
 *     }
 *   ]
 * }
 *
 * Exposed on window.KH.CustomData
 */
(function (KH) {
  'use strict';

  const POSITION_GROUPS = {
    GK: 'Goalkeeper',
    CB: 'Defender', LB: 'Defender', RB: 'Defender', WB: 'Defender', LWB: 'Defender', RWB: 'Defender',
    CDM: 'Midfielder', CM: 'Midfielder', CAM: 'Midfielder', LM: 'Midfielder', RM: 'Midfielder',
    LW: 'Forward', RW: 'Forward', ST: 'Forward', CF: 'Forward',
  };

  function tla(name) {
    return (name || '???').replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase().padEnd(3, 'X');
  }
  function initials(name) {
    return (name || '?').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('');
  }

  function normalizePlayer(raw, team, idx) {
    const name = String((raw && raw.name) || `Player ${idx + 1}`).trim();
    const position = (raw && raw.position && POSITION_GROUPS[raw.position.toUpperCase()]) ? raw.position.toUpperCase() : 'CM';
    return {
      id: `custom_p_${team.id}_${idx}`,
      name, teamId: team.id, teamName: team.name,
      position, positionGroup: POSITION_GROUPS[position] || 'Midfielder',
      number: Number(raw && raw.number) || idx + 1,
      nationality: (raw && raw.nationality) || 'Unknown',
      dob: (raw && raw.dob) || '', age: Number(raw && raw.age) || null,
      height: Number(raw && raw.height) || null, weight: Number(raw && raw.weight) || null,
      marketValueM: Number(raw && raw.marketValueM) || 0,
      photoInitials: initials(name),
      seasonStats: Object.assign({
        apps: 0, minutes: 0, goals: 0, assists: 0, shots: 0, shotsOnTarget: 0,
        passAccuracy: 0, keyPasses: 0, tackles: 0, interceptions: 0, duelsWonPct: 0,
        saves: position === 'GK' ? 0 : null, cleanSheets: null,
        yellowCards: 0, redCards: 0, paceRating: 0, staminaRating: 0, strengthRating: 0,
      }, (raw && raw.seasonStats) || {}),
      career: (raw && raw.career) || [],
      transferHistory: (raw && raw.transferHistory) || [],
      injuries: (raw && raw.injuries) || [],
      isCustom: true,
    };
  }

  function normalizeTeam(raw, idx) {
    const name = String((raw && raw.name) || `Custom Team ${idx + 1}`).trim();
    const id = `custom_t_${Date.now()}_${idx}`;
    const team = {
      id, name,
      tla: (raw && raw.tla) || tla(name),
      country: (raw && raw.country) || 'Custom',
      founded: Number(raw && raw.founded) || null,
      competitionCode: (raw && raw.competitionCode) || null,
      competitionName: (raw && raw.competitionName) || (raw && raw.country) || 'Custom league',
      coach: (raw && raw.coach) || 'Unassigned',
      stadium: Object.assign({ name: 'Unnamed Ground', city: '', capacity: 0 }, (raw && raw.stadium) || {}),
      trophies: (raw && raw.trophies) || [],
      transferHistory: (raw && raw.transferHistory) || [],
      injuries: [],
      seasonStats: Object.assign({ played: 0, won: 0, drawn: 0, lost: 0, gf: 0, ga: 0, gd: 0, pts: 0, form: [] }, (raw && raw.seasonStats) || {}),
      isCustom: true,
    };
    team.squad = ((raw && raw.squad) || []).map((p, i) => normalizePlayer(p, team, i));
    team.injuries = team.squad.filter((p) => p.injuries && p.injuries.length).map((p) => ({ playerId: p.id, playerName: p.name, ...p.injuries[0] }));
    return team;
  }

  function findTeamByName(name, existingCustomTeams) {
    const n = (name || '').toLowerCase().trim();
    return KH.SAMPLE.teams.find((t) => t.name.toLowerCase() === n)
      || existingCustomTeams.find((t) => t.name.toLowerCase() === n);
  }

  function normalizeMatch(raw, idx, customTeams) {
    const homeTeam = typeof raw.home === 'string' ? findTeamByName(raw.home, customTeams) : null;
    const awayTeam = typeof raw.away === 'string' ? findTeamByName(raw.away, customTeams) : null;
    return {
      id: `custom_m_${Date.now()}_${idx}`,
      competition: raw.competition || 'Custom match',
      competitionCode: raw.competitionCode || null,
      status: ['SCHEDULED', 'IN_PLAY', 'PAUSED', 'FINISHED'].includes(raw.status) ? raw.status : 'SCHEDULED',
      minute: raw.minute || null,
      utcDate: raw.utcDate || new Date().toISOString(),
      home: { id: (homeTeam && homeTeam.id) || `custom_unknown_home_${idx}`, name: raw.home || 'Home team', tla: (homeTeam && homeTeam.tla) || tla(raw.home) },
      away: { id: (awayTeam && awayTeam.id) || `custom_unknown_away_${idx}`, name: raw.away || 'Away team', tla: (awayTeam && awayTeam.tla) || tla(raw.away) },
      score: { home: raw.homeScore ?? null, away: raw.awayScore ?? null },
      venue: (homeTeam && homeTeam.stadium && homeTeam.stadium.name) || raw.venue || '',
      isCustom: true,
      // Deep stats (events/lineups/h2h/momentum) aren't required from imported
      // JSON — match-detail.module.js shows a graceful "not available" message
      // for whichever of those a custom match doesn't include.
    };
  }

  /* ---------------- public surface ---------------- */

  function getTeams() { return KH.Storage.get(KH.Storage.KEYS.CUSTOM_TEAMS); }
  function getPlayers() { return getTeams().flatMap((t) => t.squad || []); }
  function getMatches() { return KH.Storage.get(KH.Storage.KEYS.CUSTOM_MATCHES); }

  function allTeams() { return KH.SAMPLE.teams.concat(getTeams()); }
  function allPlayers() { return KH.SAMPLE.players.concat(getPlayers()); }
  function allMatches() { return KH.SAMPLE.matches.concat(getMatches()); }

  /** Parses and merges a JSON string. Returns { teamsAdded, playersAdded,
   * matchesAdded, errors:[] } — never throws; parse/shape problems land
   * in `errors` so Settings can show them without crashing the app. */
  function importFromJson(jsonText) {
    const result = { teamsAdded: 0, playersAdded: 0, matchesAdded: 0, errors: [] };
    let parsed;
    try {
      parsed = JSON.parse(jsonText);
    } catch (e) {
      result.errors.push('That file isn\'t valid JSON — check for a missing comma or bracket.');
      return result;
    }

    const raw = Array.isArray(parsed) ? { teams: parsed } : (parsed || {});
    const rawTeams = Array.isArray(raw.teams) ? raw.teams : [];
    const rawMatches = Array.isArray(raw.matches) ? raw.matches : [];

    if (!rawTeams.length && !rawMatches.length) {
      result.errors.push('No "teams" or "matches" array found in that file.');
      return result;
    }

    const existingTeams = getTeams();
    const newTeams = rawTeams.map((t, i) => {
      if (!t || !t.name) { result.errors.push(`Team #${i + 1} is missing a "name" — skipped.`); return null; }
      return normalizeTeam(t, existingTeams.length + i);
    }).filter(Boolean);

    newTeams.forEach((t) => { result.teamsAdded++; result.playersAdded += t.squad.length; });
    KH.Storage.set(KH.Storage.KEYS.CUSTOM_TEAMS, existingTeams.concat(newTeams));

    if (rawMatches.length) {
      const teamsForLookup = existingTeams.concat(newTeams);
      const existingMatches = getMatches();
      const newMatches = rawMatches.map((m, i) => {
        if (!m || !m.home || !m.away) { result.errors.push(`Match #${i + 1} needs "home" and "away" team names — skipped.`); return null; }
        return normalizeMatch(m, existingMatches.length + i, teamsForLookup);
      }).filter(Boolean);
      newMatches.forEach(() => { result.matchesAdded++; });
      KH.Storage.set(KH.Storage.KEYS.CUSTOM_MATCHES, existingMatches.concat(newMatches));
    }

    return result;
  }

  function clearAll() {
    KH.Storage.set(KH.Storage.KEYS.CUSTOM_TEAMS, []);
    KH.Storage.set(KH.Storage.KEYS.CUSTOM_MATCHES, []);
  }

  function sampleJson() {
    return {
      teams: [
        {
          name: 'Riverside FC', tla: 'RIV', country: 'Sunday League', founded: 2010,
          coach: 'Alex Rivera', stadium: { name: 'Riverside Ground', city: 'Riverside', capacity: 500 },
          squad: [
            { name: 'Sam Carter', position: 'GK', number: 1, nationality: 'England', age: 24 },
            { name: 'Jamie Lee', position: 'CB', number: 4, nationality: 'Wales', age: 27 },
            { name: 'Priya Nair', position: 'CM', number: 8, nationality: 'India', age: 22 },
            { name: 'Diego Ortiz', position: 'ST', number: 9, nationality: 'Mexico', age: 25 },
          ],
        },
      ],
      matches: [
        { competition: 'Sunday League Cup', status: 'SCHEDULED', utcDate: new Date(Date.now() + 86400000).toISOString(), home: 'Riverside FC', away: 'Northgate FC' },
      ],
    };
  }

  KH.CustomData = { importFromJson, getTeams, getPlayers, getMatches, allTeams, allPlayers, allMatches, clearAll, sampleJson };
})(window.KH = window.KH || {});
