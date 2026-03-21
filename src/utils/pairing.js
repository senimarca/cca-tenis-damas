// Pairing logic with history tracking

/**
 * Generate pairs avoiding recent pairings for each player, and create matchups
 * @param {string[]} players - Array of even number of players (4 or more)
 * @param {Function} getPairHistoryPerPlayer - Async function to get pair history for a player
 * @returns {Promise<Object>} Object with pairs, matchups, and pendingPair (if odd number of pairs)
 */
export const generatePairs = async (players, getPairHistoryPerPlayer) => {
  if (players.length < 4) {
    throw new Error('At least 4 players are required');
  }
  
  if (players.length % 2 !== 0) {
    throw new Error('Number of players must be even');
  }

  // Get the last pairing partner for each player
  const lastPartners = {};
  
  for (const player of players) {
    try {
      const history = await getPairHistoryPerPlayer(player);
      if (history.length > 0) {
        const lastPairing = history[0]; // Most recent pairing
        lastPartners[player] = lastPairing.partner;
      }
    } catch (error) {
      console.error(`Error getting pair history for ${player}:`, error);
      // Continue even if we can't get history for a player
    }
  }

  let attempts = 0;
  const maxAttempts = 100; // Increased for more players

  while (attempts < maxAttempts) {
    // Shuffle players
    const shuffled = [...players].sort(() => Math.random() - 0.5);
    
    // Create pairs from all players
    const pairs = [];
    for (let i = 0; i < shuffled.length; i += 2) {
      pairs.push([shuffled[i], shuffled[i + 1]].sort((a, b) => a.localeCompare(b)));
    }

    // Check if any pair contains players who were last paired together
    let hasRecentPairing = false;
    for (const pair of pairs) {
      const [p1, p2] = pair;
      // Check if p1 was last paired with p2, or p2 was last paired with p1
      if (lastPartners[p1] === p2 || lastPartners[p2] === p1) {
        hasRecentPairing = true;
        break;
      }
    }

    // If no recent pairings found, this is a good pairing
    if (!hasRecentPairing) {
      return createMatchupsFromPairs(pairs);
    }

    attempts++;
  }

  // If we couldn't find a pairing without recent matches after max attempts, return any valid pairing
  const shuffled = [...players].sort(() => Math.random() - 0.5);
  const pairs = [];
  for (let i = 0; i < shuffled.length; i += 2) {
    pairs.push([shuffled[i], shuffled[i + 1]].sort((a, b) => a.localeCompare(b)));
  }
  return createMatchupsFromPairs(pairs);
};

/**
 * Create matchups from pairs, leaving one pair pending if there's an odd number of pairs
 * @param {Array} pairs - Array of pairs, each pair is [player1, player2]
 * @returns {Object} Object with pairs, matchups, and pendingPair
 */
const createMatchupsFromPairs = (pairs) => {
  const matchups = [];
  let pendingPair = null;
  
  // Shuffle pairs to randomize matchups
  const shuffledPairs = [...pairs].sort(() => Math.random() - 0.5);
  
  // Create matchups: pair up pairs to create matches
  for (let i = 0; i < shuffledPairs.length; i += 2) {
    if (i + 1 < shuffledPairs.length) {
      // We have two pairs, create a matchup
      matchups.push({
        pair1: shuffledPairs[i],
        pair2: shuffledPairs[i + 1]
      });
    } else {
      // Odd number of pairs, leave the last one pending
      pendingPair = shuffledPairs[i];
    }
  }
  
  return {
    pairs: shuffledPairs,
    matchups,
    pendingPair
  };
};

const arePairingsEqual = (pairs1, pairs2) => {
  if (pairs1.length !== pairs2.length) return false;

  // Sort pairs in both arrays for comparison
  const sorted1 = pairs1.map(p => [...p].sort((a, b) => a.localeCompare(b)).join('|')).sort((a, b) => a.localeCompare(b));
  const sorted2 = pairs2.map(p => [...p].sort((a, b) => a.localeCompare(b)).join('|')).sort((a, b) => a.localeCompare(b));

  return JSON.stringify(sorted1) === JSON.stringify(sorted2);
};

export const getPairKey = (player1, player2) => {
  return [player1, player2].sort((a, b) => a.localeCompare(b)).join('|');
};

