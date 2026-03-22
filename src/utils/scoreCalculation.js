/**
 * Points per player on the winning pair when their team wins the match (any format).
 */
export const POINTS_PER_MATCH_WON = 100;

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
 * Match points: one flat award per match won (losers get 0).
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

  if (t1 > t2) {
    team1Points = POINTS_PER_MATCH_WON;
  } else if (t2 > t1) {
    team2Points = POINTS_PER_MATCH_WON;
  }

  return {
    team1Points,
    team2Points
  };
};
