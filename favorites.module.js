/**
 * sample-data.js
 * ---------------
 * KoraHub's entire demo universe: fictional competitions, clubs and
 * players used whenever a live API key isn't configured (Settings →
 * Live data source) or a live request fails. Every name here is
 * invented on purpose — KoraHub never fabricates statistics, transfer
 * fees, injuries or market values for real clubs or real people, so
 * the demo dataset uses a self-contained fictional football world
 * instead. This lets every screen (standings, squads, player profiles,
 * match stats, transfers) be fully populated and browsable offline,
 * while api.service.js always prefers real provider data when a key
 * is present and clearly labels demo data in the UI when it is not.
 *
 * Everything below is generated deterministically (seeded RNG) so the
 * same "demo season" renders identically across reloads.
 */
(function (KH) {
  'use strict';

  /* ---------------- deterministic RNG ---------------- */
  function seedFromString(str) {
    let h = 1779033703 ^ str.length;
    for (let i = 0; i < str.length; i++) {
      h = Math.imul(h ^ str.charCodeAt(i), 3432918353);
      h = (h << 13) | (h >>> 19);
    }
    return () => {
      h = Math.imul(h ^ (h >>> 16), 2246822507);
      h = Math.imul(h ^ (h >>> 13), 3266489909);
      h ^= h >>> 16;
      return (h >>> 0) / 4294967296;
    };
  }
  function rngFor(id) { return seedFromString(id); }
  function pick(rng, arr) { return arr[Math.floor(rng() * arr.length)]; }
  function pickN(rng, arr, n) {
    const pool = arr.slice();
    const out = [];
    while (out.length < n && pool.length) out.push(pool.splice(Math.floor(rng() * pool.length), 1)[0]);
    return out;
  }
  function int(rng, min, max) { return Math.floor(rng() * (max - min + 1)) + min; }

  /* ---------------- name pools (fictional) ---------------- */
  const FIRST_NAMES = ['Marek','Diego','Luca','Jonas','Amadou','Rafael','Kenji','Viktor','Mateus','Owen',
    'Elias','Noah','Theo','Ivo','Bruno','Sami','Andrei','Pieter','Nico','Tomas',
    'Kwame','Idris','Youssef','Leandro','Emeka','Hugo','Aleksander','Dario','Mihail','Santi'];
  const LAST_NAMES = ['Alves','Berg','Costa','Dahl','Ferreira','Grimaldi','Hansen','Ivanov','Jorge','Kallio',
    'Lindqvist','Moreno','Novak','Ortega','Petrov','Quiroga','Reyes','Sorensen','Torres','Ulrich',
    'Vidal','Weber','Xara','Yilmaz','Zabala','Fischer','Bianchi','Rossi','Kessler','Amaral'];
  const NATIONALITIES = ['Brazil','Portugal','Norway','Germany','Senegal','Spain','Japan','Croatia','Argentina',
    'England','France','Italy','Poland','Ghana','Morocco','Netherlands','Sweden','Turkey','Chile','Ivory Coast'];
  const COACH_NAMES = ['Hendrik Voss','Paolo Serrano','Marcus Kjeld','Antonio Bragaldi','Klaus Rehmer',
    'Fabio Lentini','Erik Solvang','Andres Fontaine','Tomasz Wieck','Diego Salmeron','Nils Ekberg','Carlo Manzini'];
  const REFEREES = ['H. Aldana','P. Rousset','M. Ingram','J. Kowalczyk','F. Bertolini','S. Lindgren'];
  const POSITIONS = ['GK','CB','LB','RB','CDM','CM','CAM','LW','RW','ST'];
  const POSITION_GROUPS = { GK:'Goalkeeper', CB:'Defender', LB:'Defender', RB:'Defender',
    CDM:'Midfielder', CM:'Midfielder', CAM:'Midfielder', LW:'Forward', RW:'Forward', ST:'Forward' };

  /* ---------------- competitions & clubs (fictional) ---------------- */
  const LEAGUE_DEFS = [
    { code: 'CRL', name: 'Crown League', country: 'Englandshire',
      clubs: [
        { name: 'Northgate FC', tla: 'NOR', city: 'Northgate', stadium: 'Northgate Park', capacity: 60700, founded: 1892 },
        { name: 'Redcliffe United', tla: 'RED', city: 'Redcliffe', stadium: 'Cliffside Arena', capacity: 54200, founded: 1878 },
        { name: 'Ashford Rovers', tla: 'ASH', city: 'Ashford', stadium: 'The Weir Ground', capacity: 41300, founded: 1904 },
        { name: 'Sterling City', tla: 'STC', city: 'Sterling', stadium: 'Sterling Bowl', capacity: 52950, founded: 1899 },
      ] },
    { code: 'LDO', name: 'Liga Dorada', country: 'Iberia',
      clubs: [
        { name: 'Real Cordoba', tla: 'RCB', city: 'Cordoba', stadium: 'Estadio Dorado', capacity: 68500, founded: 1905 },
        { name: 'Costa Marina', tla: 'CMA', city: 'Marina Bay', stadium: 'Puerto Azul', capacity: 39800, founded: 1921 },
      ] },
    { code: 'SEB', name: 'Serie Blu', country: 'Italia',
      clubs: [
        { name: 'Milano Nord', tla: 'MIN', city: 'Milano', stadium: 'Stadio del Nord', capacity: 74200, founded: 1908 },
        { name: 'Torino Reale', tla: 'TOR', city: 'Torino', stadium: 'Arena Reale', capacity: 41100, founded: 1897 },
      ] },
    { code: 'BEL', name: 'Bundes Elite', country: 'Germania',
      clubs: [
        { name: 'Rheinblau Munchen', tla: 'RBM', city: 'Munchen', stadium: 'Rheinblau Arena', capacity: 75000, founded: 1900 },
        { name: 'Ruhrtal Dortmund', tla: 'RTD', city: 'Dortmund', stadium: 'Ruhrtal Park', capacity: 81300, founded: 1909 },
      ] },
    { code: 'LET', name: 'Ligue Etoile', country: 'Francia',
      clubs: [
        { name: 'Paris Etoile', tla: 'PET', city: 'Paris', stadium: 'Parc Etoile', capacity: 47900, founded: 1970 },
        { name: 'Marseille Azur', tla: 'MAZ', city: 'Marseille', stadium: 'Stade Azur', capacity: 66600, founded: 1899 },
      ] },
  ];

  const TROPHY_POOL = ['Crown League', 'Liga Dorada', 'Serie Blu', 'Bundes Elite', 'Ligue Etoile',
    'Continental Cup', 'Super Shield', 'Winter Classic'];

  let teamSeq = 1;
  let playerSeq = 1;
  const TEAMS = [];
  const PLAYERS = [];
  const COMPETITIONS = [];

  function buildPlayer(team, position, rng) {
    const id = `p${playerSeq++}`;
    const name = `${pick(rng, FIRST_NAMES)} ${pick(rng, LAST_NAMES)}`;
    const age = int(rng, 18, 35);
    const dob = new Date(new Date().getFullYear() - age, int(rng, 0, 11), int(rng, 1, 28)).toISOString().slice(0, 10);
    const apps = int(rng, 8, 34);
    const isAttacker = position === 'ST' || position === 'LW' || position === 'RW' || position === 'CAM';
    const isMid = position === 'CM' || position === 'CDM';
    const isDef = position === 'CB' || position === 'LB' || position === 'RB';
    const isGK = position === 'GK';
    const goals = isGK ? 0 : Math.round(rng() * (isAttacker ? 22 : isMid ? 8 : 3));
    const assists = isGK ? 0 : Math.round(rng() * (isAttacker ? 12 : isMid ? 10 : 4));
    return {
      id, name, teamId: team.id, teamName: team.name,
      position, positionGroup: POSITION_GROUPS[position],
      number: int(rng, 1, 33),
      nationality: pick(rng, NATIONALITIES),
      dob, age, height: int(rng, 168, 198), weight: int(rng, 62, 92),
      marketValueM: Math.round((isGK ? int(rng, 2, 25) : int(rng, 3, 90)) * (age < 24 ? 1.3 : age > 30 ? 0.6 : 1) * 10) / 10,
      photoInitials: name.split(' ').map((w) => w[0]).join(''),
      seasonStats: {
        apps, minutes: apps * int(rng, 60, 90), goals, assists,
        shots: isGK ? 0 : goals + int(rng, 4, 30),
        shotsOnTarget: isGK ? 0 : Math.round(goals + int(rng, 2, 14)),
        passAccuracy: isDef || isMid ? int(rng, 82, 94) : int(rng, 72, 88),
        keyPasses: isGK ? 0 : int(rng, 0, 55),
        tackles: isGK ? 0 : isDef || isMid ? int(rng, 20, 90) : int(rng, 2, 20),
        interceptions: isGK ? 0 : isDef || isMid ? int(rng, 15, 70) : int(rng, 1, 12),
        duelsWonPct: int(rng, 42, 68),
        saves: isGK ? int(rng, 40, 130) : null,
        cleanSheets: isGK || isDef ? int(rng, 3, 16) : null,
        yellowCards: int(rng, 0, 9),
        redCards: rng() > 0.9 ? 1 : 0,
        paceRating: int(rng, 55, 95),
        staminaRating: int(rng, 60, 95),
        strengthRating: int(rng, 55, 92),
      },
      career: buildCareer(rng, team.name, age),
      transferHistory: buildPlayerTransfers(rng, team.name, age),
      injuries: rng() > 0.82 ? [{ type: pick(rng, ['Hamstring strain','Ankle sprain','Knee knock','Muscle fatigue']),
        since: `${int(rng,1,28)} days ago`, expectedReturn: `${int(rng,1,6)} weeks` }] : [],
    };
  }

  function buildCareer(rng, currentTeamName, age) {
    const seasonsBack = Math.min(int(rng, 2, 5), age - 17);
    const clubsSeen = pickN(rng, TEAMS.length ? TEAMS.map((t) => t.name) : [currentTeamName], Math.min(3, seasonsBack));
    const timeline = [];
    let yearStart = new Date().getFullYear() - seasonsBack;
    for (let i = 0; i < seasonsBack; i++) {
      const club = i === seasonsBack - 1 ? currentTeamName : (clubsSeen[i] || currentTeamName);
      timeline.push({
        season: `${yearStart + i}/${String(yearStart + i + 1).slice(2)}`,
        team: club, apps: int(rng, 10, 36), goals: int(rng, 0, 18), assists: int(rng, 0, 12),
      });
    }
    return timeline;
  }

  function buildPlayerTransfers(rng, currentTeamName, age) {
    if (age < 20 || rng() > 0.6) return [{ date: `${new Date().getFullYear() - int(rng,0,2)}`, from: 'Youth Academy', to: currentTeamName, feeM: 0 }];
    return [
      { date: `${new Date().getFullYear() - int(rng, 2, 6)}`, from: pick(rng, ['Youth Academy','Riverside Athletic','Coastal FC','Highlands United']), to: currentTeamName, feeM: Math.round(int(rng, 2, 45)) },
    ];
  }

  function buildSquad(team) {
    const rng = rngFor(`squad-${team.id}`);
    const template = ['GK','GK','CB','CB','CB','LB','RB','CDM','CM','CM','CAM','LW','RW','ST','ST','CB','CM','RB'];
    return template.map((pos) => buildPlayer(team, pos, rng));
  }

  function buildTeamSeasonStats(team) {
    const rng = rngFor(`season-${team.id}`);
    const played = 30;
    const won = int(rng, 8, 24);
    const lost = int(rng, 2, Math.max(3, 30 - won - 4));
    const drawn = played - won - lost;
    const gf = won * int(rng, 1, 3) + drawn + int(rng, 5, 20);
    const ga = lost * int(rng, 1, 2) + int(rng, 8, 22);
    const form = Array.from({ length: 5 }, () => pick(rng, ['W','W','D','L']));
    return { played, won, drawn, lost, gf, ga, gd: gf - ga, pts: won * 3 + drawn, form };
  }

  function buildTrophies(team) {
    const rng = rngFor(`trophies-${team.id}`);
    const count = int(rng, 1, 5);
    return pickN(rng, TROPHY_POOL, count).map((t) => ({
      competition: t, titles: int(rng, 1, 6),
      years: Array.from({ length: int(rng, 1, 3) }, () => 2010 + int(rng, 0, 15)).sort(),
    }));
  }

  function buildInjuriesList(team) {
    return team.squad.filter((p) => p.injuries.length).map((p) => ({
      playerId: p.id, playerName: p.name, ...p.injuries[0],
    }));
  }

  function buildTeamTransferHistory(team) {
    const rng = rngFor(`transfers-${team.id}`);
    const pool = ['Riverside Athletic', 'Coastal FC', 'Highlands United', 'Vale Sporting', 'Union Bay'];
    return Array.from({ length: int(rng, 3, 6) }, () => {
      const dir = rng() > 0.5 ? 'in' : 'out';
      return {
        playerName: `${pick(rng, FIRST_NAMES)} ${pick(rng, LAST_NAMES)}`,
        type: dir,
        club: pick(rng, pool),
        feeM: Math.round(int(rng, 1, 60)),
        date: `${new Date().getFullYear() - int(rng, 0, 1)}-${String(int(rng, 1, 12)).padStart(2, '0')}`,
      };
    });
  }

  /* ---------------- build teams & competitions ---------------- */
  LEAGUE_DEFS.forEach((league) => {
    const teamIds = [];
    league.clubs.forEach((c) => {
      const id = `t${teamSeq++}`;
      const team = {
        id, name: c.name, tla: c.tla, country: league.country, founded: c.founded,
        competitionCode: league.code, competitionName: league.name,
        coach: pick(rngFor(`coach-${id}`), COACH_NAMES),
        stadium: { name: c.stadium, city: c.city, capacity: c.capacity },
      };
      team.squad = buildSquad(team);
      team.seasonStats = buildTeamSeasonStats(team);
      team.trophies = buildTrophies(team);
      team.transferHistory = buildTeamTransferHistory(team);
      team.injuries = buildInjuriesList(team);
      TEAMS.push(team);
      PLAYERS.push(...team.squad);
      teamIds.push(id);
    });
    COMPETITIONS.push({ code: league.code, name: league.name, country: league.country, teamIds });
  });

  /* ---------------- standings / top scorers / assists per competition ---------------- */
  COMPETITIONS.forEach((comp) => {
    const rows = comp.teamIds.map((tid) => {
      const team = TEAMS.find((t) => t.id === tid);
      return { pos: 0, teamId: tid, team: team.name, tla: team.tla, ...team.seasonStats };
    }).sort((a, b) => b.pts - a.pts || b.gd - a.gd);
    rows.forEach((r, i) => { r.pos = i + 1; });
    comp.standings = rows;

    const compPlayers = PLAYERS.filter((p) => comp.teamIds.includes(p.teamId));
    comp.topScorers = compPlayers.slice().sort((a, b) => b.seasonStats.goals - a.seasonStats.goals).slice(0, 10)
      .map((p) => ({ playerId: p.id, name: p.name, team: p.teamName, goals: p.seasonStats.goals }));
    comp.topAssists = compPlayers.slice().sort((a, b) => b.seasonStats.assists - a.seasonStats.assists).slice(0, 10)
      .map((p) => ({ playerId: p.id, name: p.name, team: p.teamName, assists: p.seasonStats.assists }));
    comp.cleanSheets = comp.teamIds.map((tid) => {
      const team = TEAMS.find((t) => t.id === tid);
      const gk = team.squad.find((p) => p.position === 'GK');
      return { team: team.name, teamId: tid, count: gk ? gk.seasonStats.cleanSheets : 0 };
    }).sort((a, b) => b.count - a.count);
  });

  /* ---------------- matches ---------------- */
  const now = new Date();
  const isoOffsetMin = (mins) => new Date(now.getTime() + mins * 60000).toISOString();
  let matchSeq = 1;
  const MATCHES = [];

  function buildLineup(team, rng) {
    const starters = pickN(rng, team.squad, 11);
    const subs = team.squad.filter((p) => !starters.includes(p)).slice(0, 7);
    return { formation: pick(rng, ['4-3-3', '4-4-2', '3-5-2', '4-2-3-1']), starters, subs };
  }

  function buildMatchEvents(rng, home, away, homeGoals, awayGoals) {
    const events = [];
    const addGoal = (team, squad) => events.push({
      minute: int(rng, 1, 90), type: 'goal', team: team.name,
      player: pick(rng, squad).name, detail: pick(rng, ['Open play', 'Header', 'Penalty', 'Free kick']),
    });
    for (let i = 0; i < homeGoals; i++) addGoal(home, home.squad);
    for (let i = 0; i < awayGoals; i++) addGoal(away, away.squad);
    [home, away].forEach((team) => {
      const yellows = int(rng, 0, 3);
      for (let i = 0; i < yellows; i++) events.push({ minute: int(rng, 1, 90), type: 'yellow', team: team.name, player: pick(rng, team.squad).name });
      if (rng() > 0.92) events.push({ minute: int(rng, 60, 90), type: 'red', team: team.name, player: pick(rng, team.squad).name });
      const subs = int(rng, 2, 4);
      for (let i = 0; i < subs; i++) events.push({
        minute: int(rng, 46, 85), type: 'sub', team: team.name,
        playerOff: pick(rng, team.squad).name, playerOn: pick(rng, team.squad).name,
      });
    });
    return events.sort((a, b) => a.minute - b.minute);
  }

  function buildMatchStats(rng, homeGoals, awayGoals) {
    const homePoss = int(rng, 38, 62);
    return {
      possession: { home: homePoss, away: 100 - homePoss },
      shots: { home: int(rng, 6, 20), away: int(rng, 6, 20) },
      shotsOnTarget: { home: int(rng, 2, 10), away: int(rng, 2, 10) },
      corners: { home: int(rng, 2, 11), away: int(rng, 2, 11) },
      fouls: { home: int(rng, 6, 16), away: int(rng, 6, 16) },
      offsides: { home: int(rng, 0, 5), away: int(rng, 0, 5) },
      xg: { home: Math.max(0.2, homeGoals + rng() * 0.9 - 0.3).toFixed(2), away: Math.max(0.2, awayGoals + rng() * 0.9 - 0.3).toFixed(2) },
      passAccuracy: { home: int(rng, 74, 92), away: int(rng, 74, 92) },
    };
  }

  function buildMomentum(rng, minutesPlayed) {
    const points = [];
    let value = 0;
    const total = Math.max(minutesPlayed, 90);
    for (let m = 0; m <= total; m += 3) {
      value += (rng() - 0.5) * 40;
      value = Math.max(-100, Math.min(100, value * 0.8));
      points.push(Math.round(value));
    }
    return points;
  }

  function buildH2H(rng, home, away) {
    return Array.from({ length: 5 }, (_, i) => {
      const hg = int(rng, 0, 3);
      const ag = int(rng, 0, 3);
      const d = new Date(now); d.setMonth(d.getMonth() - (i + 1) * 6);
      return { date: d.toISOString().slice(0, 10), home: home.name, away: away.name, homeGoals: hg, awayGoals: ag };
    });
  }

  function makeMatch(homeTeam, awayTeam, comp, status, minuteOffset) {
    const id = `m${matchSeq++}`;
    const rng = rngFor(`match-${id}`);
    const home = homeTeam, away = awayTeam;
    let status_ = status, minute = null, homeGoals = null, awayGoals = null;

    if (status_ === 'FINISHED') { homeGoals = int(rng, 0, 4); awayGoals = int(rng, 0, 4); }
    if (status_ === 'IN_PLAY') { minute = int(rng, 5, 85); homeGoals = int(rng, 0, 3); awayGoals = int(rng, 0, 3); }
    if (status_ === 'PAUSED') { minute = 45; homeGoals = int(rng, 0, 2); awayGoals = int(rng, 0, 2); }

    const match = {
      id, competition: comp.name, competitionCode: comp.code, status: status_, minute,
      utcDate: isoOffsetMin(minuteOffset),
      home: { id: home.id, name: home.name, tla: home.tla },
      away: { id: away.id, name: away.name, tla: away.tla },
      score: { home: homeGoals, away: awayGoals },
      venue: home.stadium.name, referee: pick(rng, REFEREES),
      attendance: int(rng, 22000, home.stadium.capacity),
    };

    if (status_ !== 'SCHEDULED') {
      match.events = buildMatchEvents(rng, home, away, homeGoals || 0, awayGoals || 0);
      match.stats = buildMatchStats(rng, homeGoals || 0, awayGoals || 0);
      match.momentum = buildMomentum(rng, minute || 90);
      match.playerRatings = [...pickN(rng, home.squad, 6), ...pickN(rng, away.squad, 6)]
        .map((p) => ({ playerId: p.id, name: p.name, team: p.teamId === home.id ? home.name : away.name, rating: (int(rng, 55, 95) / 10).toFixed(1) }));
    }
    match.lineups = { home: buildLineup(home, rngFor(`lineup-h-${id}`)), away: buildLineup(away, rngFor(`lineup-a-${id}`)) };
    match.h2h = buildH2H(rngFor(`h2h-${id}`), home, away);
    return match;
  }

  COMPETITIONS.forEach((comp) => {
    const teams = comp.teamIds.map((id) => TEAMS.find((t) => t.id === id));
    for (let i = 0; i < teams.length; i++) {
      const home = teams[i];
      const away = teams[(i + 1) % teams.length];
      MATCHES.push(makeMatch(home, away, comp, 'FINISHED', int(seedFromString('past' + comp.code + i), -4320, -60)));
      MATCHES.push(makeMatch(home, away, comp, 'SCHEDULED', int(seedFromString('future' + comp.code + i), 120, 8640)));
    }
    // guarantee one live match per competition so Home/ticker always have content
    MATCHES.push(makeMatch(teams[0], teams[teams.length > 1 ? 1 : 0], comp, 'IN_PLAY', -int(seedFromString('live' + comp.code), 5, 80)));
  });

  KH.SAMPLE = { teams: TEAMS, players: PLAYERS, competitions: COMPETITIONS, matches: MATCHES };
})(window.KH = window.KH || {});
