// Tournament bracket generation and management utilities
import { isDrawResult } from './scoreCalculation';

/**
 * Generate pairs from a list of players
 * Each player appears in exactly one pair
 * Requires an even number of players
 */
export const generatePairs = (players) => {
  if (players.length % 2 !== 0) {
    throw new Error('Number of players must be even to create pairs');
  }
  
  // Shuffle players to randomize pairings
  const shuffled = [...players].sort(() => Math.random() - 0.5);
  const pairs = [];
  
  // Create pairs by pairing consecutive players
  for (let i = 0; i < shuffled.length; i += 2) {
    pairs.push([shuffled[i], shuffled[i + 1]].sort());
  }
  
  return pairs;
};

/**
 * @param {string[]} players
 * @param {string[][]} pairsOverride
 * @returns {string[][] | null} Pairs with each [a,b] sorted, or null if invalid
 */
function normalizePairsOverride(players, pairsOverride) {
  if (!pairsOverride || !Array.isArray(pairsOverride) || pairsOverride.length === 0) {
    return null;
  }
  if (players.length % 2 !== 0) return null;
  if (pairsOverride.length !== players.length / 2) return null;
  const normalized = [];
  for (const p of pairsOverride) {
    if (!Array.isArray(p) || p.length !== 2) return null;
    normalized.push([p[0], p[1]].sort((a, b) => a.localeCompare(b)));
  }
  const flat = normalized.flat();
  const sortedPlayers = [...players].sort((a, b) => a.localeCompare(b));
  const sortedFlat = [...flat].sort((a, b) => a.localeCompare(b));
  if (sortedPlayers.length !== sortedFlat.length) return null;
  for (let i = 0; i < sortedPlayers.length; i++) {
    if (sortedPlayers[i] !== sortedFlat[i]) return null;
  }
  return normalized;
}

/**
 * Calculate the number of matches needed for each pair to meet minimum requirement
 */
export const calculateMatchesPerPair = (pairs, minMatchesPerPair) => {
  const pairMatches = {};
  pairs.forEach(pair => {
    const key = pair.join('|');
    pairMatches[key] = minMatchesPerPair;
  });
  return pairMatches;
};

/**
 * Determine tournament structure based on number of pairs
 * Returns: { hasGroupPhase, groupSize, knockoutRounds }
 */
export const determineTournamentStructure = (numPairs) => {
  if (numPairs <= 2) {
    return {
      hasGroupPhase: false,
      groupSize: 0,
      knockoutRounds: ['Final']
    };
  }
  
  if (numPairs === 3) {
    return {
      hasGroupPhase: false,
      groupSize: 0,
      knockoutRounds: ['Semifinal', 'Final']
    };
  }
  
  if (numPairs === 4) {
    return {
      hasGroupPhase: false,
      groupSize: 0,
      knockoutRounds: ['Semifinal', 'Final']
    };
  }
  
  if (numPairs <= 8) {
    return {
      hasGroupPhase: false,
      groupSize: 0,
      knockoutRounds: ['Quarterfinal', 'Semifinal', 'Final']
    };
  }
  
  // For more than 8 pairs, use group phase
  if (numPairs <= 12) {
    // Two groups of 4-6 pairs each
    return {
      hasGroupPhase: true,
      groupSize: Math.ceil(numPairs / 2),
      knockoutRounds: ['Semifinal', 'Final']
    };
  }
  
  // For 13+ pairs, use groups that feed into quarterfinals
  return {
    hasGroupPhase: true,
    groupSize: Math.ceil(numPairs / 4),
    knockoutRounds: ['Quarterfinal', 'Semifinal', 'Final']
  };
};

/**
 * Generate group phase matches
 */
export const generateGroupPhase = (pairs, groupSize) => {
  const groups = [];
  const shuffled = [...pairs].sort(() => Math.random() - 0.5);
  
  // Divide pairs into groups
  for (let i = 0; i < shuffled.length; i += groupSize) {
    groups.push(shuffled.slice(i, i + groupSize));
  }
  
  // Generate round-robin matches within each group
  const groupMatches = [];
  groups.forEach((group, groupIndex) => {
    const matches = [];
    for (let i = 0; i < group.length; i++) {
      for (let j = i + 1; j < group.length; j++) {
        matches.push({
          id: `group-${groupIndex}-${i}-${j}`,
          team1: group[i],
          team2: group[j],
          phase: 'Group',
          groupIndex: groupIndex + 1,
          round: `Group ${groupIndex + 1}`
        });
      }
    }
    groupMatches.push({
      groupIndex: groupIndex + 1,
      pairs: group,
      matches: matches
    });
  });
  
  return groupMatches;
};

/**
 * Split pairs into `numZones` contiguous chunks (after shuffle) with sizes as equal as possible.
 * Each zone must have at least 2 pairs (caller validates numZones <= floor(numPairs/2)).
 */
export const splitPairsIntoZones = (pairs, numZones) => {
  const n = pairs.length;
  const base = Math.floor(n / numZones);
  const rem = n % numZones;
  const zones = [];
  let idx = 0;
  for (let z = 0; z < numZones; z++) {
    const size = base + (z < rem ? 1 : 0);
    zones.push(pairs.slice(idx, idx + size));
    idx += size;
  }
  return zones;
};

/**
 * Group consecutive matches with the same `round` label (e.g. liga por rondas en la UI).
 * @param {Array<{ round?: string }>} matches
 * @returns {Array<{ label: string, matches: typeof matches }>}
 */
export const groupMatchesByRoundLabel = (matches) => {
  const out = [];
  for (const m of matches) {
    const label = m.round ?? '';
    const prev = out[out.length - 1];
    if (prev && prev.label === label) {
      prev.matches.push(m);
    } else {
      out.push({ label, matches: [m] });
    }
  }
  return out;
};

/**
 * Circle rotation for Berger round-robin: first slot fixed, others rotate.
 */
function rotateRingExceptFirst(ring) {
  const len = ring.length;
  if (len <= 2) return [...ring];
  return [ring[0], ring[len - 1], ...ring.slice(1, len - 1)];
}

/**
 * Berger / circle schedule: matches ordered by playing round (Ronda 1, then Ronda 2, …).
 * Odd-sized groups use an implicit bye (null) each round.
 */
export const buildScheduledRoundRobinMatches = (
  groupPairs,
  groupIndexOneBased,
  options = {}
) => {
  const phase = options.phase ?? 'RoundRobin';
  const zoneLabel = options.zoneLabel ?? `Zona ${groupIndexOneBased}`;
  const idPrefix = options.idPrefix ?? `group-${groupIndexOneBased - 1}`;

  const n = groupPairs.length;
  if (n < 2) return [];

  const isOdd = n % 2 === 1;
  let ring = isOdd ? [...groupPairs, null] : [...groupPairs];
  const num = ring.length;
  const numRounds = num - 1;
  const half = num / 2;

  const matches = [];
  let idSeq = 0;

  for (let r = 0; r < numRounds; r++) {
    for (let i = 0; i < half; i++) {
      const a = ring[i];
      const b = ring[num - 1 - i];
      if (a != null && b != null) {
        matches.push({
          id: `${idPrefix}-r${r}-m${idSeq++}`,
          team1: a,
          team2: b,
          phase,
          groupIndex: groupIndexOneBased,
          round: `${zoneLabel} · Ronda ${r + 1}`
        });
      }
    }
    ring = rotateRingExceptFirst(ring);
  }

  return matches;
};

/**
 * Max number of zones for round-robin (each zone needs at least 2 pairs).
 */
export const maxRoundRobinZones = (numPairs) =>
  Math.max(1, Math.floor(numPairs / 2));

/**
 * Round-robin within each zone; pairs are shuffled then split into `numZones` balanced groups.
 * Matches are ordered by playing schedule (all of Ronda 1, then Ronda 2, …).
 */
export const generateRoundRobinMultiZonePhase = (pairs, numZones) => {
  const n = pairs.length;
  if (numZones < 1) {
    throw new Error('El número de zonas debe ser al menos 1');
  }
  if (numZones > maxRoundRobinZones(n)) {
    throw new Error(
      'Demasiadas zonas: cada zona necesita al menos 2 parejas. Reduce el número de zonas o agrega más jugadores.'
    );
  }

  const shuffled = [...pairs].sort(() => Math.random() - 0.5);

  if (numZones === 1) {
    return [
      {
        groupIndex: 1,
        pairs: shuffled,
        matches: buildScheduledRoundRobinMatches(shuffled, 1, {
          phase: 'RoundRobin',
          zoneLabel: 'Liga',
          idPrefix: 'group-0'
        })
      }
    ];
  }

  const zonePairLists = splitPairsIntoZones(shuffled, numZones);

  return zonePairLists.map((zone, groupIndex) => ({
    groupIndex: groupIndex + 1,
    pairs: zone,
    matches: buildScheduledRoundRobinMatches(zone, groupIndex + 1, {
      phase: 'RoundRobin',
      zoneLabel: `Zona ${groupIndex + 1}`,
      idPrefix: `group-${groupIndex}`
    })
  }));
};

/**
 * Generate knockout bracket matches
 */
export const generateKnockoutBracket = (pairs, structure) => {
  const bracket = [];
  const rounds = structure.knockoutRounds;
  const numPairs = pairs.length;
  
  // Calculate how many pairs advance from group phase
  let pairsInKnockout = numPairs;
  let seededPairs = null;
  
  if (structure.hasGroupPhase) {
    // Top 2 from each group advance (will be determined after group phase)
    pairsInKnockout = Math.min(8, Math.ceil(numPairs / structure.groupSize) * 2);
  } else {
    // Seed pairs directly for first round
    seededPairs = [...pairs].sort(() => Math.random() - 0.5);
  }
  
  // Generate matches for each round
  let currentRoundPairs = pairsInKnockout;
  let currentSeededPairs = seededPairs;
  
  rounds.forEach((roundName, roundIndex) => {
    const roundMatches = [];
    const matchesInRound = currentRoundPairs / 2;
    
    for (let i = 0; i < matchesInRound; i++) {
      let team1 = null;
      let team2 = null;
      
      // For first round without group phase, seed pairs directly
      if (roundIndex === 0 && currentSeededPairs && currentSeededPairs.length > 0) {
        team1 = currentSeededPairs[i * 2] || null;
        team2 = currentSeededPairs[i * 2 + 1] || null;
      }
      
      roundMatches.push({
        id: `${roundName.toLowerCase()}-${i}`,
        team1: team1,
        team2: team2,
        phase: roundName,
        round: roundName,
        matchNumber: i + 1,
        winner: null
      });
    }
    
    bracket.push({
      round: roundName,
      matches: roundMatches
    });
    
    currentRoundPairs = matchesInRound; // Winners advance to next round
    currentSeededPairs = null; // Subsequent rounds filled by winners
  });
  
  return bracket;
};

/**
 * Generate initial group phase seeding for knockout
 */
export const seedKnockoutFromGroups = (groupResults) => {
  // Extract top pairs from each group
  const seededPairs = [];
  groupResults.forEach(group => {
    // Sort by wins (simplified - in real implementation, would use actual match results)
    const sorted = [...group.pairs].sort(() => Math.random() - 0.5);
    seededPairs.push(...sorted.slice(0, 2)); // Top 2 from each group
  });
  
  return seededPairs;
};

/** @typedef {'knockout' | 'round_robin'} TournamentFormat */

const pairSortKey = (pair) => [...pair].sort().join('|');

/**
 * True when the tournament is round-robin only (all pairs play each other, no bracket).
 */
export const isRoundRobinTournament = (tournament) =>
  tournament?.structure?.format === 'round_robin';

/**
 * Round-robin with more than one zone (each zone is its own league).
 */
export const isRoundRobinMultiZone = (tournament) => {
  if (!isRoundRobinTournament(tournament)) return false;
  const n =
    tournament.structure?.numZones ??
    tournament.groupPhase?.length ??
    1;
  return n > 1;
};

const LEAGUE_POINTS_WIN = 2;
const LEAGUE_POINTS_DRAW = 1;

const compareStandings = (a, b) =>
  b.points - a.points ||
  (b.setsFor - b.setsAgainst) - (a.setsFor - a.setsAgainst) ||
  (b.gamesFor - b.gamesAgainst) - (a.gamesFor - a.gamesAgainst);

/**
 * Standings for a round-robin league: points (win 2, draw 1), then set differential,
 * then game differential. Pairs level on all three are listed alphabetically.
 */
export const computeRoundRobinStandings = (pairs, groupPhase, matchResults) => {
  const byKey = {};
  for (const p of pairs) {
    byKey[pairSortKey(p)] = {
      pair: [...p].sort(),
      wins: 0,
      draws: 0,
      losses: 0,
      points: 0,
      setsFor: 0,
      setsAgainst: 0,
      gamesFor: 0,
      gamesAgainst: 0
    };
  }

  for (const group of groupPhase || []) {
    for (const m of group.matches) {
      const r = matchResults[m.id];
      if (!r?.winners || !r.losers) continue;

      const draw = isDrawResult(r);
      const winnerKey = draw ? null : pairSortKey(r.winners);
      const games = (field) =>
        (r.sets || []).reduce((sum, set) => sum + (Number(set[field]) || 0), 0);
      const sides = [
        [m.team1, r.team1SetsWon, r.team2SetsWon, games('team1Score'), games('team2Score')],
        [m.team2, r.team2SetsWon, r.team1SetsWon, games('team2Score'), games('team1Score')]
      ];

      for (const [team, setsFor, setsAgainst, gamesFor, gamesAgainst] of sides) {
        const key = pairSortKey(team);
        const row = byKey[key];
        if (!row) continue;
        if (draw) {
          row.draws += 1;
          row.points += LEAGUE_POINTS_DRAW;
        } else if (key === winnerKey) {
          row.wins += 1;
          row.points += LEAGUE_POINTS_WIN;
        } else {
          row.losses += 1;
        }
        row.setsFor += setsFor;
        row.setsAgainst += setsAgainst;
        row.gamesFor += gamesFor;
        row.gamesAgainst += gamesAgainst;
      }
    }
  }

  return Object.values(byKey).sort(
    (a, b) => compareStandings(a, b) || pairSortKey(a.pair).localeCompare(pairSortKey(b.pair))
  );
};

/**
 * Champions of each zone. More than one pair means they finished level (joint champions).
 * @returns {string[][][]} One list of champion pairs per zone
 */
export const getRoundRobinChampionsByZone = (groupPhase, matchResults) =>
  (groupPhase || []).map((zone) => {
    const standings = computeRoundRobinStandings(zone.pairs, [zone], matchResults);
    return standings
      .filter((row) => compareStandings(row, standings[0]) === 0)
      .map((row) => row.pair);
  });

/**
 * Create complete tournament structure
 * @param {string[]} players
 * @param {{ gamesPerSet: number, setsPerMatch: number, minMatchesPerPair: number, format?: TournamentFormat, roundRobinZones?: number, tiebreakOnly?: boolean, pairsOverride?: string[][] }} config
 */
export const createTournament = (players, config) => {
  const {
    gamesPerSet,
    setsPerMatch,
    minMatchesPerPair,
    format = 'knockout',
    roundRobinZones: roundRobinZonesRaw,
    tiebreakOnly = false,
    pairsOverride
  } = config;

  // Validate even number of players
  if (players.length % 2 !== 0) {
    throw new Error('Number of players must be even to create pairs');
  }

  const fromOverride = normalizePairsOverride(players, pairsOverride);
  const pairs = fromOverride ?? generatePairs(players);
  const numPairs = pairs.length;

  let structure;
  let groupPhase = null;
  let knockoutBracket;
  let roundRobinZonesClamped = 1;

  if (format === 'round_robin') {
    roundRobinZonesClamped = Math.min(
      Math.max(1, roundRobinZonesRaw ?? 1),
      maxRoundRobinZones(numPairs)
    );
    structure = {
      format: 'round_robin',
      hasGroupPhase: true,
      hasKnockout: false,
      numZones: roundRobinZonesClamped,
      groupSize: numPairs,
      knockoutRounds: []
    };
    groupPhase = generateRoundRobinMultiZonePhase(pairs, roundRobinZonesClamped);
    knockoutBracket = [];
  } else {
    structure = {
      format: 'knockout',
      hasKnockout: true,
      ...determineTournamentStructure(numPairs)
    };
    if (structure.hasGroupPhase) {
      groupPhase = generateGroupPhase(pairs, structure.groupSize);
    }
    knockoutBracket = generateKnockoutBracket(pairs, structure);
  }

  const effectiveMinMatchesPerPair = format === 'round_robin' ? 1 : minMatchesPerPair;
  const matchesPerPair = calculateMatchesPerPair(pairs, effectiveMinMatchesPerPair);

  const effectiveSetsPerMatch = tiebreakOnly ? 1 : setsPerMatch;

  return {
    id: Date.now(),
    date: new Date().toISOString(),
    config: {
      gamesPerSet,
      setsPerMatch: effectiveSetsPerMatch,
      minMatchesPerPair: effectiveMinMatchesPerPair,
      format,
      tiebreakOnly: Boolean(tiebreakOnly),
      ...(format === 'round_robin' ? { roundRobinZones: roundRobinZonesClamped } : {}),
      players
    },
    structure,
    pairs: pairs,
    groupPhase,
    knockoutBracket,
    matchesPerPair,
    status: 'pending' // pending, in_progress, completed
  };
};

/**
 * Get round name for display
 */
export const getRoundDisplayName = (round) => {
  const roundNames = {
    'Group': 'Fase de Grupos',
    'Quarterfinal': 'Cuartos de Final',
    'Semifinal': 'Semifinales',
    'Final': 'Final'
  };
  return roundNames[round] || round;
};

/**
 * Update knockout bracket with winners from previous rounds
 */
export const updateKnockoutBracket = (knockoutBracket, matchResults) => {
  if (!knockoutBracket || knockoutBracket.length === 0) {
    return knockoutBracket || [];
  }

  const updatedBracket = knockoutBracket.map((round, roundIndex) => {
    // First round doesn't need updates from previous round
    if (roundIndex === 0) {
      return round;
    }

    const previousRound = knockoutBracket[roundIndex - 1];
    const updatedMatches = round.matches.map((match, matchIndex) => {
      // Determine which matches from previous round feed into this match
      // In a standard bracket: match 0 gets winners from previous matches 0 and 1
      // match 1 gets winners from previous matches 2 and 3, etc.
      const previousMatch1Index = matchIndex * 2;
      const previousMatch2Index = matchIndex * 2 + 1;
      
      const previousMatch1 = previousRound.matches[previousMatch1Index];
      const previousMatch2 = previousRound.matches[previousMatch2Index];
      
      const previousResult1 = previousMatch1 ? matchResults[previousMatch1.id] : null;
      const previousResult2 = previousMatch2 ? matchResults[previousMatch2.id] : null;
      
      // Update team1 from first previous match winner
      let team1 = match.team1;
      if (previousResult1 && previousResult1.winners) {
        team1 = previousResult1.winners;
      }
      
      // Update team2 from second previous match winner
      let team2 = match.team2;
      if (previousResult2 && previousResult2.winners) {
        team2 = previousResult2.winners;
      }
      
      return {
        ...match,
        team1: team1,
        team2: team2
      };
    });

    return {
      ...round,
      matches: updatedMatches
    };
  });

  return updatedBracket;
};

