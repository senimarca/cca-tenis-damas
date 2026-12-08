// Storage utilities - Supabase only

import { supabase } from '../lib/supabase'
import {
  calculateMatchPoints,
  ROUND_ROBIN_CHAMPION_BONUS_PER_PLAYER
} from './scoreCalculation'
export const getPlayers = async () => {
  const { data, error } = await supabase
    .from('players')
    .select('name')
    .order('created_at', { ascending: true });
  
  if (error) throw error;
  return data.map(p => p.name);
};

export const savePlayers = async (players) => {
  // Get existing players from database
  const { data: existingPlayers } = await supabase
    .from('players')
    .select('name');
  
  const existingNames = existingPlayers?.map(p => p.name) || [];
  const newPlayers = players.filter(name => !existingNames.includes(name));
  const removedPlayers = existingNames.filter(name => !players.includes(name));
  
  // Add new players
  if (newPlayers.length > 0) {
    const { error: insertError } = await supabase
      .from('players')
      .insert(newPlayers.map(name => ({ name })));
    
    if (insertError) throw insertError;
  }
  
  // Remove deleted players
  if (removedPlayers.length > 0) {
    const { error: deleteError } = await supabase
      .from('players')
      .delete()
      .in('name', removedPlayers);
    
    if (deleteError) throw deleteError;
  }
};

export const getMatches = async () => {
  const { data, error } = await supabase
    .from('matches')
    .select('*')
    .order('created_at', { ascending: true });
  
  if (error) throw error;
  
  return data.map(match => ({
    id: match.id,
    team1: [match.team1_player1, match.team1_player2],
    team2: [match.team2_player1, match.team2_player2],
    sets: match.sets,
    team1SetsWon: match.team1_sets_won,
    team2SetsWon: match.team2_sets_won,
    team1GamesWon: match.team1_games_won || 0,
    team2GamesWon: match.team2_games_won || 0,
    winners: [match.winner1, match.winner2],
    losers: [match.loser1, match.loser2],
    date: match.created_at
  }));
};

export const saveMatch = async (match, isTournament = false, tournamentMetadata = null) => {
  // Insert match and get the ID back
  const { data, error } = await supabase
    .from('matches')
    .insert({
      team1_player1: match.team1[0] || '',
      team1_player2: match.team1[1] || '',
      team2_player1: match.team2[0] || '',
      team2_player2: match.team2[1] || '',
      sets: match.sets || [],
      team1_sets_won: match.team1SetsWon || 0,
      team2_sets_won: match.team2SetsWon || 0,
      team1_games_won: (match.team1GamesWon ?? match.team1Score ?? 0),
      team2_games_won: (match.team2GamesWon ?? match.team2Score ?? 0),
      winner1: match.winners[0] || '',
      winner2: match.winners[1] || '',
      loser1: match.losers[0] || '',
      loser2: match.losers[1] || ''
    })
    .select('id, created_at')
    .single();
  
  if (error) throw error;
  
  const matchId = data.id;
  const matchDate = data.created_at;
  
  // Save pairing when match is saved (team1 and team2 are the pairs)
  // Only save if we have exactly 2 players per team (standard match format)
  if (match.team1?.length === 2 && match.team2?.length === 2) {
    const pairs = [
      [...match.team1].sort((a, b) => a.localeCompare(b)), // Sort to ensure consistent ordering
      [...match.team2].sort((a, b) => a.localeCompare(b))
    ];
    try {
      await savePairing(pairs);
    } catch (error) {
      console.error('Error saving pairing:', error);
      // Don't throw - pairing save is secondary to match save
    }
  }
  
  // Create score entries for all players
  await saveScores(match, matchId, matchDate, isTournament, tournamentMetadata);
};

/**
 * Save score entries for a match
 * Points: winning pair, or both pairs on a draw (see scoreCalculation).
 */
const saveScores = async (match, matchId, matchDate, isTournament = false, tournamentMetadata = null) => {
  const { team1Points, team2Points } = calculateMatchPoints(match, isTournament, tournamentMetadata);
  
  // Prepare score entries
  const scoreEntries = [];
  
  // Team 1 players, if they earned points
  if (team1Points > 0) {
    const team1 = match.team1 || [];
    team1.forEach(playerName => {
      if (playerName) {
        scoreEntries.push({
          match_id: matchId,
          player_name: playerName,
          points: team1Points,
          created_date: matchDate
        });
      }
    });
  }
  
  // Team 2 players, if they earned points
  if (team2Points > 0) {
    const team2 = match.team2 || [];
    team2.forEach(playerName => {
      if (playerName) {
        scoreEntries.push({
          match_id: matchId,
          player_name: playerName,
          points: team2Points,
          created_date: matchDate
        });
      }
    });
  }
  
  // Insert all score entries
  if (scoreEntries.length > 0) {
    const { error } = await supabase
      .from('score')
      .insert(scoreEntries);
    
    if (error) {
      console.error('Error saving scores to Supabase:', error);
      // Don't throw - match is already saved, scores are secondary
    }
  }
};

/**
 * One-time bonus per player on each champion pair when a round-robin (liga) tournament is completed.
 * Requires `score` rows to allow tournament_id without match_id (see supabase schema / alter script).
 */
export const saveRoundRobinChampionBonusScores = async (tournamentId, championPairs) => {
  if (!tournamentId || !championPairs?.length) return;

  const createdDate = new Date().toISOString();
  const scoreEntries = [];

  for (const pair of championPairs) {
    if (!Array.isArray(pair)) continue;
    for (const playerName of pair) {
      if (!playerName) continue;
      scoreEntries.push({
        match_id: null,
        tournament_id: tournamentId,
        player_name: playerName,
        points: ROUND_ROBIN_CHAMPION_BONUS_PER_PLAYER,
        created_date: createdDate
      });
    }
  }

  if (scoreEntries.length === 0) return;

  const { error } = await supabase.from('score').insert(scoreEntries);

  if (error) {
    console.error('Error saving round-robin champion bonus scores:', error);
  }
};

export const getScores = async (startDate = null, endDate = null) => {
  let query = supabase
    .from('score')
    .select('*')
    .order('created_date', { ascending: false });
  
  // Filter by date range if provided
  if (startDate) {
    query = query.gte('created_date', startDate);
  }
  if (endDate) {
    query = query.lte('created_date', endDate);
  }
  
  const { data, error } = await query;
  
  if (error) throw error;
  
  return data.map(score => ({
    id: score.id,
    matchId: score.match_id,
    tournamentId: score.tournament_id,
    playerName: score.player_name,
    points: score.points,
    createdDate: score.created_date
  }));
};

export const getPairHistory = async () => {
  const { data, error } = await supabase
    .from('pair_history')
    .select('*')
    .order('created_at', { ascending: false });
  
  if (error) throw error;
  
  return data.map(item => ({
    id: item.id,
    pairs: [
      [item.pair1_player1, item.pair1_player2],
      [item.pair2_player1, item.pair2_player2]
    ],
    date: item.created_at
  }));
};

export const getPairHistoryPerPlayer = async (playerName) => {
  const { data, error } = await supabase
    .from('pair_history')
    .select('*')
    .or(`pair1_player1.eq.${playerName},pair1_player2.eq.${playerName},pair2_player1.eq.${playerName},pair2_player2.eq.${playerName}`)
    .order('created_at', { ascending: false });

  if (error) throw error;

  return data.map(item => {
    // Check which pair the player is in
    if (item.pair1_player1 === playerName || item.pair1_player2 === playerName) {
      return {
        id: item.id,
        pair: [item.pair1_player1, item.pair1_player2],
        partner: item.pair1_player1 === playerName ? item.pair1_player2 : item.pair1_player1,
        date: item.created_at
      };
    } else {
      return {
        id: item.id,
        pair: [item.pair2_player1, item.pair2_player2],
        partner: item.pair2_player1 === playerName ? item.pair2_player2 : item.pair2_player1,
        date: item.created_at
      };
    }
  });
};

export const savePairing = async (pairs) => {
  const { error } = await supabase
    .from('pair_history')
    .insert({
      pair1_player1: pairs[0][0] || '',
      pair1_player2: pairs[0][1] || '',
      pair2_player1: pairs[1][0] || '',
      pair2_player2: pairs[1][1] || ''
    });
  
  if (error) throw error;
};

// Tournament storage functions
export const getTournaments = async () => {
  const { data, error } = await supabase
    .from('tournaments')
    .select('*')
    .order('created_at', { ascending: false });
  
  if (error) throw error;
  
  return data.map(tournament => ({
    id: tournament.id,
    date: tournament.created_at,
    config: tournament.config,
    structure: tournament.structure,
    pairs: tournament.pairs,
    groupPhase: tournament.group_phase,
    knockoutBracket: tournament.knockout_bracket,
    matchesPerPair: tournament.matches_per_pair,
    status: tournament.status,
    results: tournament.results,
    winner: tournament.winner
  }));
};

// Returns the tournament with the id and date assigned by the database; later updates need that id.
export const saveTournament = async (tournament) => {
  const { data, error } = await supabase
    .from('tournaments')
    .insert({
      config: tournament.config,
      structure: tournament.structure,
      pairs: tournament.pairs,
      group_phase: tournament.groupPhase,
      knockout_bracket: tournament.knockoutBracket,
      matches_per_pair: tournament.matchesPerPair,
      status: tournament.status,
      results: tournament.results || null,
      winner: tournament.winner || null
    })
    .select('id, created_at')
    .single();
  
  if (error) throw error;

  return { ...tournament, id: data.id, date: data.created_at };
};

export const updateTournament = async (tournament) => {
  const { error } = await supabase
    .from('tournaments')
    .update({
      config: tournament.config,
      structure: tournament.structure,
      pairs: tournament.pairs,
      group_phase: tournament.groupPhase,
      knockout_bracket: tournament.knockoutBracket,
      matches_per_pair: tournament.matchesPerPair,
      status: tournament.status,
      results: tournament.results || null,
      winner: tournament.winner || null
    })
    .eq('id', tournament.id);
  
  if (error) throw error;
};

export const deleteTournament = async (tournamentId) => {
  const { error } = await supabase
    .from('tournaments')
    .delete()
    .eq('id', tournamentId);
  
  if (error) throw error;
};

