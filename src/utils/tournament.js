// Tournament bracket generation and management utilities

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

/**
 * Create complete tournament structure
 */
export const createTournament = (players, config) => {
  const { gamesPerSet, setsPerMatch, minMatchesPerPair } = config;
  
  // Validate even number of players
  if (players.length % 2 !== 0) {
    throw new Error('Number of players must be even to create pairs');
  }
  
  // Generate pairs (each player in exactly one pair)
  const pairs = generatePairs(players);
  const numPairs = pairs.length;
  
  // Determine tournament structure
  const structure = determineTournamentStructure(numPairs);
  
  // Generate group phase if needed
  let groupPhase = null;
  if (structure.hasGroupPhase) {
    groupPhase = generateGroupPhase(pairs, structure.groupSize);
  }
  
  // Generate knockout bracket
  const knockoutBracket = generateKnockoutBracket(pairs, structure);
  
  // Calculate minimum matches needed
  const matchesPerPair = calculateMatchesPerPair(pairs, minMatchesPerPair);
  
  return {
    id: Date.now(),
    date: new Date().toISOString(),
    config: {
      gamesPerSet,
      setsPerMatch,
      minMatchesPerPair,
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

