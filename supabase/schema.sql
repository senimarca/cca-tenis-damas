-- Create tables for CCA Tenis Damas app (Club de Campo Armenia - Women's Tennis)

-- Players table
CREATE TABLE IF NOT EXISTS players (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc', NOW()) NOT NULL
);

-- Matches table
CREATE TABLE IF NOT EXISTS matches (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  team1_player1 TEXT NOT NULL,
  team1_player2 TEXT NOT NULL,
  team2_player1 TEXT NOT NULL,
  team2_player2 TEXT NOT NULL,
  sets JSONB NOT NULL,
  team1_sets_won INTEGER NOT NULL DEFAULT 0,
  team2_sets_won INTEGER NOT NULL DEFAULT 0,
  team1_games_won INTEGER NOT NULL DEFAULT 0,
  team2_games_won INTEGER NOT NULL DEFAULT 0,
  winner1 TEXT NOT NULL,
  winner2 TEXT NOT NULL,
  loser1 TEXT NOT NULL,
  loser2 TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc', NOW()) NOT NULL
);

-- Pair history table
CREATE TABLE IF NOT EXISTS pair_history (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  pair1_player1 TEXT NOT NULL,
  pair1_player2 TEXT NOT NULL,
  pair2_player1 TEXT NOT NULL,
  pair2_player2 TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc', NOW()) NOT NULL
);

-- Tournaments table
CREATE TABLE IF NOT EXISTS tournaments (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  config JSONB NOT NULL,
  structure JSONB NOT NULL,
  pairs JSONB NOT NULL,
  group_phase JSONB,
  knockout_bracket JSONB NOT NULL,
  matches_per_pair JSONB NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  results JSONB,
  winner TEXT[],
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc', NOW()) NOT NULL
);

-- Score table (points per match won; optional tournament bonus rows use tournament_id only)
CREATE TABLE IF NOT EXISTS score (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  match_id UUID REFERENCES matches(id) ON DELETE CASCADE,
  tournament_id UUID REFERENCES tournaments(id) ON DELETE CASCADE,
  player_name TEXT NOT NULL,
  points INTEGER NOT NULL,
  created_date TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc', NOW()) NOT NULL,
  CONSTRAINT score_source CHECK (
    (match_id IS NOT NULL AND tournament_id IS NULL)
    OR (match_id IS NULL AND tournament_id IS NOT NULL)
  )
);

-- Enable Row Level Security (RLS)
ALTER TABLE players ENABLE ROW LEVEL SECURITY;
ALTER TABLE matches ENABLE ROW LEVEL SECURITY;
ALTER TABLE pair_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE tournaments ENABLE ROW LEVEL SECURITY;
ALTER TABLE score ENABLE ROW LEVEL SECURITY;

-- Create policies to allow all operations (since this is a private app)
-- In production, you might want to add authentication

-- Players policies
CREATE POLICY "Allow all operations on players" ON players
  FOR ALL USING (true) WITH CHECK (true);

-- Matches policies
CREATE POLICY "Allow all operations on matches" ON matches
  FOR ALL USING (true) WITH CHECK (true);

-- Pair history policies
CREATE POLICY "Allow all operations on pair_history" ON pair_history
  FOR ALL USING (true) WITH CHECK (true);

-- Tournaments policies
CREATE POLICY "Allow all operations on tournaments" ON tournaments
  FOR ALL USING (true) WITH CHECK (true);

-- Score policies
CREATE POLICY "Allow all operations on score" ON score
  FOR ALL USING (true) WITH CHECK (true);

-- Create indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_matches_created_at ON matches(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_pair_history_created_at ON pair_history(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_tournaments_created_at ON tournaments(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_score_match_id ON score(match_id);
CREATE INDEX IF NOT EXISTS idx_score_created_date ON score(created_date DESC);

