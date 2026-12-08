/**
 * Points per player on the winning pair when their team wins the match (any format).
 */
export const POINTS_PER_MATCH_WON = 100;

/**
 * Points per player on both pairs when a league match is drawn.
 */
export const POINTS_PER_MATCH_DRAWN = 50;

/**
 * A drawn match is saved with no winners. (Read back from the database, they are empty strings.)
 */
export const isDrawResult = (result) =>
  Array.isArray(result?.winners) && !result.winners.some(Boolean);

/**
 * Build the stored result of a match from its set scores. A set with equal scores counts
 * for neither team, and a match with equal sets won is a draw (no winners, no losers).
 * Callers decide whether draws are allowed.
 */
export const buildMatchResult = (match, sets) => {
  const team1SetsWon = sets.filter((s) => s.team1Score > s.team2Score).length;
  const team2SetsWon = sets.filter((s) => s.team2Score > s.team1Score).length;
  const draw = team1SetsWon === team2SetsWon;
  const team1Won = team1SetsWon > team2SetsWon;

  return {
    team1: match.team1,
    team2: match.team2,
    sets,
    team1SetsWon,
    team2SetsWon,
    team1Score: sets.reduce((sum, s) => sum + s.team1Score, 0),
    team2Score: sets.reduce((sum, s) => sum + s.team2Score, 0),
    winners: draw ? [] : team1Won ? match.team1 : match.team2,
    losers: draw ? [] : team1Won ? match.team2 : match.team1
  };
};

/**
 * Extra points per player when their pair wins a completed round-robin (liga) tournament.
 * Applied once when the tournament is finalized (not per match).
 */
export const ROUND_ROBIN_CHAMPION_BONUS_PER_PLAYER = 50;

function countSetsWonFromSets(sets, forTeam1) {
  if (!sets?.length) return 0;
  let won = 0;
  for (const set of sets) {
    const a = Number(set.team1Score);
    const b = Number(set.team2Score);
    if (!Number.isFinite(a) || !Number.isFinite(b)) continue;
    if (a === b) continue;
    if (forTeam1) {
      if (a > b) won++;
    } else if (b > a) {
      won++;
    }
  }
  return won;
}

/**
 * Match points: one flat award per match won (losers get 0), or a smaller one to everyone on a draw.
 * Each player on the winning team receives POINTS_PER_MATCH_WON when saved to the score table.
 *
 * @param {Object} match - Match with sets and/or team1SetsWon / team2SetsWon
 * @param {boolean} _isTournament - Kept for API compatibility (same rule for all matches)
 * @param {Object|null} _tournamentMetadata - Kept for API compatibility
 */
export const calculateMatchPoints = (match, _isTournament = false, _tournamentMetadata = null) => {
  const t1 =
    match.team1SetsWon != null
      ? match.team1SetsWon
      : countSetsWonFromSets(match.sets, true);
  const t2 =
    match.team2SetsWon != null
      ? match.team2SetsWon
      : countSetsWonFromSets(match.sets, false);

  let team1Points = 0;
  let team2Points = 0;

  if (isDrawResult(match)) {
    team1Points = POINTS_PER_MATCH_DRAWN;
    team2Points = POINTS_PER_MATCH_DRAWN;
  } else if (t1 > t2) {
    team1Points = POINTS_PER_MATCH_WON;
  } else if (t2 > t1) {
    team2Points = POINTS_PER_MATCH_WON;
  }

  return {
    team1Points,
    team2Points
  };
};
