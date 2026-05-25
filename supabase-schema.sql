-- FC25 Tournament Manager - Supabase Schema
-- Run this in Supabase SQL Editor

CREATE TABLE tournaments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL DEFAULT 'Campeonato FC25',
  player_count INTEGER NOT NULL CHECK (player_count >= 4 AND player_count <= 8),
  status TEXT NOT NULL DEFAULT 'setup' CHECK (status IN ('setup', 'active', 'finished')),
  champion_id UUID,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE players (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tournament_id UUID NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  seed INTEGER NOT NULL
);

CREATE TABLE matches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tournament_id UUID NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE,
  round TEXT NOT NULL CHECK (round IN ('QF', 'SF', '3RD', 'FINAL')),
  match_order INTEGER NOT NULL,
  player1_id UUID REFERENCES players(id),
  player2_id UUID REFERENCES players(id),
  winner_id UUID REFERENCES players(id),
  loser_id UUID REFERENCES players(id),
  is_bye BOOLEAN DEFAULT FALSE,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'live', 'finished'))
);

CREATE TABLE legs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  match_id UUID NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
  leg_number INTEGER NOT NULL CHECK (leg_number IN (1, 2)),
  player1_team TEXT,
  player2_team TEXT,
  player1_score INTEGER DEFAULT 0,
  player2_score INTEGER DEFAULT 0,
  decided_by TEXT CHECK (decided_by IN ('normal', 'penalties', 'extra_time')),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'live', 'finished'))
);

-- Enable Realtime
ALTER PUBLICATION supabase_realtime ADD TABLE legs;
ALTER PUBLICATION supabase_realtime ADD TABLE matches;
ALTER PUBLICATION supabase_realtime ADD TABLE tournaments;

-- Indexes
CREATE INDEX idx_matches_tournament ON matches(tournament_id);
CREATE INDEX idx_legs_match ON legs(match_id);
CREATE INDEX idx_players_tournament ON players(tournament_id);

-- RLS (open access - no auth required)
ALTER TABLE tournaments ENABLE ROW LEVEL SECURITY;
ALTER TABLE players ENABLE ROW LEVEL SECURITY;
ALTER TABLE matches ENABLE ROW LEVEL SECURITY;
ALTER TABLE legs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public read/write tournaments" ON tournaments FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Public read/write players" ON players FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Public read/write matches" ON matches FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Public read/write legs" ON legs FOR ALL USING (true) WITH CHECK (true);
