/**
 * Calculate points for each team based on sets won
 * Points are calculated as the game difference for each set won
 * Tournament matches get a bonus per set won
 * 
 * @param {Object} match - Match object with sets array containing team1Score and team2Score per set
 * @param {boolean} isTournament - Whether this is a tournament match
 * @param {Object|null} tournamentMetadata - Tournament metadata with phase/round info
 * @returns {Object} Object with team1Points and team2Points
 */
export const calculateMatchPoints = (match, isTournament = false, tournamentMetadata = null) => {
  const sets = match.sets || [];
  
  // Calculate tournament bonus per set
  let tournamentBonusPerSet = 0;
  if (isTournament) {
    tournamentBonusPerSet = 2; // Base tournament bonus per set
    
    if (tournamentMetadata) {
      const phase = tournamentMetadata.phase || tournamentMetadata.round;
      if (phase) {
        if (phase === 'Final') {
          tournamentBonusPerSet += 3; // Additional 3 points per set for Final
        } else if (phase === 'Semifinal') {
          tournamentBonusPerSet += 2; // Additional 2 points per set for Semifinal
        } else if (phase === 'Quarterfinal') {
          tournamentBonusPerSet += 1; // Additional 1 point per set for Quarterfinal
        }
        // Group phase matches only get the base 2 point bonus per set
      }
    }
  }
  
  let team1Points = 0;
  let team2Points = 0;
  
  // Calculate points for each set
  sets.forEach(set => {
    const team1Score = set.team1Score ?? 0;
    const team2Score = set.team2Score ?? 0;
    
    if (team1Score > team2Score) {
      // Team 1 won this set
      const gameDifference = team1Score - team2Score;
      team1Points += gameDifference + tournamentBonusPerSet;
    } else if (team2Score > team1Score) {
      // Team 2 won this set
      const gameDifference = team2Score - team1Score;
      team2Points += gameDifference + tournamentBonusPerSet;
    }
    // If scores are equal, no points (shouldn't happen in valid matches)
  });
  
  return {
    team1Points,
    team2Points
  };
};

