"use client";

import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import {
  getTournament,
  getPlayers,
  getMatches,
  getAllLegs,
  onRealtimeUpdate,
  Tournament,
  Player,
  Match,
  Leg,
} from "@/lib/store";
import { getRoundLabel, getAggregateScore, Round } from "@/lib/bracket-logic";
import { getTeamByName } from "@/lib/teams";
import { motion, AnimatePresence } from "framer-motion";
import { Howl } from "howler";

export default function PublicPage() {
  const params = useParams();
  const tournamentId = params.id as string;
  const [tournament, setTournament] = useState<Tournament | null>(null);
  const [players, setPlayers] = useState<Player[]>([]);
  const [matches, setMatches] = useState<Match[]>([]);
  const [legs, setLegs] = useState<Leg[]>([]);
  const [goalFlash, setGoalFlash] = useState(false);
  const [showChampion, setShowChampion] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(false);
  const soundEnabledRef = useRef(false);
  const prevLegsRef = useRef<Leg[]>([]);
  const prevChampionRef = useRef<string | null>(null);
  const hasLoadedRef = useRef(false);
  const narratorSoundRef = useRef<Howl | null>(null);
  const goalSoundRef = useRef<Howl | null>(null);
  const championSoundRef = useRef<Howl | null>(null);
  const crowdSoundRef = useRef<Howl | null>(null);
  const goalTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    narratorSoundRef.current = new Howl({
      src: ["/Gol.mp4"],
      html5: true,
      volume: 1.0,
      preload: false,
    });
    goalSoundRef.current = new Howl({
      src: ["/goal-sound.mp3"],
      volume: 0.7,
      preload: false,
    });
    championSoundRef.current = new Howl({
      src: ["/champion-sound.mp3"],
      volume: 1.0,
      preload: false,
    });
    crowdSoundRef.current = new Howl({
      src: ["/crowd-ambient.mp3"],
      html5: true,
      volume: 0.15,
      loop: true,
      preload: false,
    });
    return () => {
      narratorSoundRef.current?.unload();
      goalSoundRef.current?.unload();
      championSoundRef.current?.unload();
      crowdSoundRef.current?.unload();
    };
  }, []);

  function enableSound() {
    // Load all audio files now (deferred from page load)
    narratorSoundRef.current?.load();
    goalSoundRef.current?.load();
    championSoundRef.current?.load();
    crowdSoundRef.current?.load();

    // Unlock audio context
    if (narratorSoundRef.current) {
      narratorSoundRef.current.volume(0);
      narratorSoundRef.current.play();
      setTimeout(() => {
        narratorSoundRef.current?.stop();
        narratorSoundRef.current?.volume(1.0);
      }, 100);
    }
    if (goalSoundRef.current) {
      goalSoundRef.current.volume(0);
      goalSoundRef.current.play();
      setTimeout(() => {
        goalSoundRef.current?.stop();
        goalSoundRef.current?.volume(0.7);
      }, 100);
    }
    setSoundEnabled(true);
    soundEnabledRef.current = true;
  }

  function playGoalSequence() {
    // Stop previous goal sequence if still playing
    if (goalTimeoutRef.current) {
      clearTimeout(goalTimeoutRef.current);
    }
    narratorSoundRef.current?.stop();
    goalSoundRef.current?.stop();

    // Vibrate phone
    if (navigator.vibrate) {
      navigator.vibrate([200, 100, 200, 100, 400]);
    }

    // Narrador grita GOL primeiro
    if (narratorSoundRef.current) {
      narratorSoundRef.current.play();
    }
    // Música do Sport Interativo começa 6s depois (narrador termina primeiro)
    goalTimeoutRef.current = setTimeout(() => {
      if (goalSoundRef.current) {
        goalSoundRef.current.play();
      }
    }, 6000);
  }

  const reload = useCallback(async () => {
    // Try server API first (works cross-device), fallback to localStorage
    let t: Tournament | undefined;
    let newPlayers: Player[] = [];
    let newMatches: Match[] = [];
    let newLegs: Leg[] = [];

    try {
      const res = await fetch(`/api/store?tournamentId=${tournamentId}`);
      if (res.ok) {
        const data = await res.json();
        if (data.tournament) {
          t = data.tournament;
          newPlayers = data.players || [];
          newMatches = data.matches || [];
          newLegs = data.legs || [];
        }
      }
    } catch {
      // Fallback to localStorage
    }

    if (!t) {
      t = getTournament(tournamentId);
      if (!t) return;
      newPlayers = getPlayers(tournamentId);
      newMatches = getMatches(tournamentId);
      newLegs = getAllLegs(tournamentId);
    }

    setTournament(t);
    setPlayers(newPlayers);
    setMatches(newMatches);

    // Detect goal
    if (hasLoadedRef.current) {
      const prevTotal = prevLegsRef.current.reduce((sum, l) => sum + l.player1_score + l.player2_score, 0);
      const newTotal = newLegs.reduce((sum, l) => sum + l.player1_score + l.player2_score, 0);
      if (newTotal > prevTotal) {
        setGoalFlash(true);
        if (soundEnabledRef.current) {
          playGoalSequence();
        }
        setTimeout(() => setGoalFlash(false), 8000);
      }
    }

    // Detect champion
    if (t.champion_id && prevChampionRef.current !== t.champion_id) {
      setShowChampion(true);
      // Stop goal sounds and crowd before champion
      narratorSoundRef.current?.stop();
      goalSoundRef.current?.stop();
      crowdSoundRef.current?.stop();
      if (soundEnabledRef.current && championSoundRef.current) {
        championSoundRef.current.play();
      }
      // Vibrate for champion!
      if (navigator.vibrate) {
        navigator.vibrate([300, 100, 300, 100, 300, 100, 600]);
      }
    }

    // Manage crowd ambient sound based on live match
    const hasLive = newMatches.some((m) => m.status === "live");
    if (hasLive && soundEnabledRef.current && crowdSoundRef.current && !crowdSoundRef.current.playing()) {
      crowdSoundRef.current.play();
    } else if (!hasLive && crowdSoundRef.current?.playing()) {
      crowdSoundRef.current.fade(0.15, 0, 2000);
      setTimeout(() => crowdSoundRef.current?.stop(), 2100);
    }
    prevChampionRef.current = t.champion_id;
    hasLoadedRef.current = true;
    prevLegsRef.current = newLegs;
    setLegs(newLegs);
  }, [tournamentId]);

  useEffect(() => {
    const id = setTimeout(() => reload(), 0);
    const unsubscribe = onRealtimeUpdate(() => reload());
    const interval = setInterval(reload, 2000);
    return () => { clearTimeout(id); unsubscribe(); clearInterval(interval); };
  }, [reload]);

  // Pre-generate random values for particles/confetti (must be before early return)
  const particles = useMemo(() => Array.from({ length: 20 }, (_, i) => ({
    x: `${((i * 37 + 13) % 100)}%`,
    y: `${((i * 53 + 7) % 100)}%`,
    delay: (i * 0.015),
  })), []);

  const confettiItems = useMemo(() => Array.from({ length: 50 }, (_, i) => ({
    left: `${((i * 41 + 17) % 100)}%`,
    delay: `${(i * 0.04)}s`,
    duration: `${2 + (i % 5) * 0.6}s`,
    color: ["#d4af37", "#f4d03f", "#fff", "#1e90ff", "#39ff14"][i % 5],
  })), []);

  if (!tournament) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="w-8 h-8 border-2 border-gold border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-gray-400">Carregando torneio...</p>
        </div>
      </div>
    );
  }

  const getPlayer = (id: string | null) => players.find((p) => p.id === id);
  const getMatchLegs = (matchId: string) => legs.filter((l) => l.match_id === matchId).sort((a, b) => a.leg_number - b.leg_number);

  const liveMatch = matches.find((m) => m.status === "live");
  const roundOrder: Round[] = ["R1", "QF", "SF", "3RD", "FINAL"];
  const matchesByRound = roundOrder
    .map((round) => ({
      round,
      matches: matches.filter((m) => m.round === round).sort((a, b) => a.match_order - b.match_order),
    }))
    .filter((r) => r.matches.length > 0);

  return (
    <div className="min-h-screen p-4 md:p-8 relative overflow-hidden">
      {/* Goal Flash Overlay */}
      <AnimatePresence>
        {goalFlash && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center pointer-events-none"
          >
            {/* Background flash */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: [0, 0.4, 0, 0.2, 0] }}
              transition={{ duration: 1.5 }}
              className="absolute inset-0 bg-gold"
            />
            {/* GOL text */}
            <motion.div
              initial={{ scale: 0.3, opacity: 0 }}
              animate={{ scale: [0.3, 1.3, 1], opacity: [0, 1, 1] }}
              exit={{ scale: 2, opacity: 0 }}
              transition={{ duration: 0.6 }}
              className="relative"
            >
              <span className="text-7xl md:text-[10rem] font-black text-transparent bg-clip-text bg-linear-to-b from-gold-light to-gold drop-shadow-2xl"
                style={{ textShadow: "0 0 60px rgba(212,175,55,0.8), 0 0 120px rgba(212,175,55,0.4)" }}>
                GOL!
              </span>
            </motion.div>
            {/* Particles */}
            <div className="absolute inset-0 overflow-hidden">
              {particles.map((p, i) => (
                <motion.div
                  key={i}
                  initial={{ x: "50%", y: "50%", opacity: 1 }}
                  animate={{
                    x: p.x,
                    y: p.y,
                    opacity: 0,
                    scale: [1, 0],
                  }}
                  transition={{ duration: 1.5, delay: p.delay }}
                  className="absolute w-3 h-3 rounded-full"
                  style={{ backgroundColor: i % 2 === 0 ? "#d4af37" : "#f4d03f" }}
                />
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Champion Celebration Overlay */}
      <AnimatePresence>
        {showChampion && tournament.champion_id && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="fixed inset-0 z-60 flex items-center justify-center bg-black/80 backdrop-blur-sm"
            onClick={() => setShowChampion(false)}
          >
            {/* Confetti */}
            <div className="absolute inset-0 overflow-hidden pointer-events-none">
              {confettiItems.map((item, i) => (
                <div
                  key={i}
                  className="absolute animate-confetti"
                  style={{
                    left: item.left,
                    animationDelay: item.delay,
                    animationDuration: item.duration,
                  }}
                >
                  <div
                    className="w-3 h-3 rounded-sm"
                    style={{
                      backgroundColor: item.color,
                    }}
                  />
                </div>
              ))}
            </div>

            <motion.div
              initial={{ scale: 0.5, y: 50 }}
              animate={{ scale: 1, y: 0 }}
              transition={{ type: "spring", damping: 12 }}
              className="text-center relative z-10"
            >
              <motion.p
                initial={{ scale: 0 }}
                animate={{ scale: [0, 1.2, 1] }}
                transition={{ delay: 0.3 }}
                className="text-8xl mb-6"
              >
                🏆
              </motion.p>
              <h2 className="text-5xl md:text-7xl font-black text-gold animate-champion-glow mb-4">
                {getPlayer(tournament.champion_id)?.name}
              </h2>
              <p className="text-2xl text-gold-light font-bold tracking-wider uppercase">
                Campeão!
              </p>
              <p className="text-sm text-gray-400 mt-6">Toque para fechar</p>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Header */}
      <div className="max-w-5xl mx-auto text-center mb-8">
        <Link href={`/tournament/${tournamentId}/admin`} className="text-gray-400 hover:text-gold text-sm transition inline-block mb-3">← Painel Admin</Link>
        <motion.h1
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-3xl md:text-5xl font-black text-transparent bg-clip-text bg-linear-to-r from-gold-light via-gold to-gold-light"
        >
          {tournament.name}
        </motion.h1>
        <p className="text-gray-400 mt-2 text-sm tracking-wide uppercase">{tournament.player_count} jogadores • Mata-mata • Ida e Volta</p>
        <FormatExplanation playerCount={tournament.player_count} />
        {!soundEnabled ? (
          <button
            onClick={enableSound}
            className="mt-4 px-5 py-2.5 glass-card rounded-full text-sm hover:border-gold transition-all hover:scale-105 active:scale-95"
          >
            🔊 Ativar Som
          </button>
        ) : (
          <p className="mt-4 text-xs text-neon-green flex items-center justify-center gap-1">
            <span className="w-2 h-2 rounded-full bg-neon-green animate-pulse"></span>
            Som ativado
          </p>
        )}
      </div>

      {/* Live Match Highlight */}
      {liveMatch && (
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="max-w-5xl mx-auto mb-10"
        >
          <LiveMatchCard
            match={liveMatch}
            legs={getMatchLegs(liveMatch.id)}
            getPlayer={getPlayer}
          />
        </motion.div>
      )}

      {/* Bracket - Tree Style */}
      <div className="max-w-5xl mx-auto">
        <div className="space-y-10">
          {matchesByRound.map(({ round, matches: roundMatches }) => (
            <motion.div
              key={round}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
            >
              <div className="flex items-center gap-4 mb-5">
                <div className="flex-1 h-px bg-linear-to-r from-transparent to-card-border"></div>
                <h3 className="text-sm font-bold text-gold uppercase tracking-widest">
                  {getRoundLabel(round)}
                </h3>
                <div className="flex-1 h-px bg-linear-to-l from-transparent to-card-border"></div>
              </div>
              <div className={`grid gap-4 ${
                roundMatches.length === 1 ? "grid-cols-1 max-w-md mx-auto" :
                roundMatches.length === 2 ? "grid-cols-1 sm:grid-cols-2 max-w-2xl mx-auto" :
                "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3"
              }`}>
                {roundMatches.map((match, i) => (
                  <motion.div
                    key={match.id}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: i * 0.1 }}
                  >
                    <PublicMatchCard
                      match={match}
                      legs={getMatchLegs(match.id)}
                      getPlayer={getPlayer}
                    />
                  </motion.div>
                ))}
              </div>
              {/* Connector arrow to next round */}
              {round !== "FINAL" && round !== "3RD" && (
                <div className="flex justify-center mt-4">
                  <div className="w-px h-8 bg-linear-to-b from-gold/40 to-transparent"></div>
                </div>
              )}
            </motion.div>
          ))}
        </div>
      </div>

      {/* Statistics when tournament is finished */}
      {tournament.status === "finished" && matches.length > 0 && (
        <TournamentStats matches={matches} legs={legs} getPlayer={getPlayer} />
      )}

      {/* Footer */}
      <div className="max-w-5xl mx-auto mt-12 text-center">
        <p className="text-xs text-gray-600">FC25 Tournament Manager</p>
      </div>
    </div>
  );
}

function LiveMatchCard({
  match,
  legs,
  getPlayer,
}: {
  match: Match;
  legs: Leg[];
  getPlayer: (id: string | null) => Player | undefined;
}) {
  const p1 = getPlayer(match.player1_id);
  const p2 = getPlayer(match.player2_id);
  const currentLeg = legs.find((l) => l.status === "live");
  const aggregate = getAggregateScore(legs);
  const p1Team = currentLeg?.player1_team ? getTeamByName(currentLeg.player1_team) : null;
  const p2Team = currentLeg?.player2_team ? getTeamByName(currentLeg.player2_team) : null;

  // Cosmetic timer
  const [elapsed, setElapsed] = useState(0);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  useEffect(() => {
    if (currentLeg?.status === "live") {
      timerRef.current = setInterval(() => setElapsed((e) => e + 1), 1000);
    }
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, [currentLeg?.status, currentLeg?.id]);

  const minutes = Math.floor(elapsed / 60);
  const seconds = elapsed % 60;
  const timerDisplay = `${minutes.toString().padStart(2, "0")}:${seconds.toString().padStart(2, "0")}`;

  return (
    <div className="relative glass-card rounded-2xl p-6 md:p-8 border-2 border-blue-glow/50 overflow-hidden">
      {/* Glow effect */}
      <div className="absolute inset-0 bg-linear-to-b from-blue-glow/5 to-transparent pointer-events-none" />

      {/* Live badge + timer */}
      <div className="flex items-center justify-center gap-3 mb-6 relative">
        <span className="live-badge animate-pulse-live">● AO VIVO</span>
        <span className="text-xs text-gray-400">
          {getRoundLabel(match.round)} {currentLeg ? `• Jogo ${currentLeg.leg_number}` : ""}
        </span>
        <span className="font-mono text-sm text-white bg-black/60 px-3 py-1 rounded-md border border-card-border/50">
          {timerDisplay}
        </span>
      </div>

      {/* Score display - TV broadcast style */}
      <div className="flex items-center justify-between relative">
        {/* Player 1 */}
        <div className="flex-1 text-center">
          {p1Team ? (
            <img src={p1Team.logo} alt={p1Team.name} className="w-16 h-16 md:w-24 md:h-24 mx-auto mb-3 object-contain drop-shadow-lg" />
          ) : (
            <div className="w-16 h-16 md:w-24 md:h-24 mx-auto mb-3 rounded-full bg-card-border/30 flex items-center justify-center text-2xl">⚽</div>
          )}
          <p className="font-bold text-base md:text-xl">{p1?.name}</p>
          {p1Team && <p className="text-xs text-gray-400 mt-1">{p1Team.name}</p>}
        </div>

        {/* Score */}
        <div className="px-4 md:px-8 text-center">
          {currentLeg && (
            <div className="score-box">
              <div className="text-4xl md:text-7xl font-black tracking-tight">
                <motion.span
                  key={`p1-${currentLeg.player1_score}`}
                  className="inline-block animate-score-pop"
                >
                  {currentLeg.player1_score}
                </motion.span>
                <span className="text-gray-600 mx-2 md:mx-4 text-3xl md:text-5xl">:</span>
                <motion.span
                  key={`p2-${currentLeg.player2_score}`}
                  className="inline-block animate-score-pop"
                >
                  {currentLeg.player2_score}
                </motion.span>
              </div>
            </div>
          )}
          {legs.filter(l => l.status === "finished").length > 0 && (
            <p className="text-xs text-gray-400 mt-3 font-mono">
              Agregado: {aggregate.player1Total} - {aggregate.player2Total}
            </p>
          )}
        </div>

        {/* Player 2 */}
        <div className="flex-1 text-center">
          {p2Team ? (
            <img src={p2Team.logo} alt={p2Team.name} className="w-16 h-16 md:w-24 md:h-24 mx-auto mb-3 object-contain drop-shadow-lg" />
          ) : (
            <div className="w-16 h-16 md:w-24 md:h-24 mx-auto mb-3 rounded-full bg-card-border/30 flex items-center justify-center text-2xl">⚽</div>
          )}
          <p className="font-bold text-base md:text-xl">{p2?.name}</p>
          {p2Team && <p className="text-xs text-gray-400 mt-1">{p2Team.name}</p>}
        </div>
      </div>

      {/* Previous legs */}
      {legs.filter((l) => l.status === "finished").length > 0 && (
        <div className="mt-4 pt-4 border-t border-card-border/50 text-center">
          {legs.filter((l) => l.status === "finished").map((l) => (
            <span key={l.id} className="text-xs text-gray-500 mx-2">
              Jogo {l.leg_number}: {l.player1_score} - {l.player2_score}
              {l.decided_by && l.decided_by !== "normal" ? ` (${l.decided_by === "penalties" ? "pên" : "prorr"})` : ""}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

function TournamentStats({
  matches,
  legs,
  getPlayer,
}: {
  matches: Match[];
  legs: Leg[];
  getPlayer: (id: string | null) => Player | undefined;
}) {
  // Calculate goals per player
  const goalsByPlayer: Record<string, number> = {};
  for (const match of matches) {
    const matchLegs = legs.filter((l) => l.match_id === match.id);
    for (const leg of matchLegs) {
      if (match.player1_id) {
        goalsByPlayer[match.player1_id] = (goalsByPlayer[match.player1_id] || 0) + leg.player1_score;
      }
      if (match.player2_id) {
        goalsByPlayer[match.player2_id] = (goalsByPlayer[match.player2_id] || 0) + leg.player2_score;
      }
    }
  }

  // Top scorer
  const topScorerId = Object.entries(goalsByPlayer).sort(([, a], [, b]) => b - a)[0]?.[0];
  const topScorerGoals = topScorerId ? goalsByPlayer[topScorerId] : 0;
  const topScorer = getPlayer(topScorerId || null);

  // Biggest win (single leg)
  let biggestWin = { player: "", score: "", diff: 0 };
  for (const match of matches) {
    const matchLegs = legs.filter((l) => l.match_id === match.id && l.status === "finished");
    for (const leg of matchLegs) {
      const diff = Math.abs(leg.player1_score - leg.player2_score);
      if (diff > biggestWin.diff) {
        const winnerId = leg.player1_score > leg.player2_score ? match.player1_id : match.player2_id;
        biggestWin = {
          player: getPlayer(winnerId)?.name || "",
          score: `${leg.player1_score} - ${leg.player2_score}`,
          diff,
        };
      }
    }
  }

  // Total goals
  const totalGoals = Object.values(goalsByPlayer).reduce((sum, g) => sum + g, 0);
  const totalMatches = legs.filter((l) => l.status === "finished").length;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-5xl mx-auto mt-10"
    >
      <div className="flex items-center gap-4 mb-5">
        <div className="flex-1 h-px bg-linear-to-r from-transparent to-card-border"></div>
        <h3 className="text-sm font-bold text-gold uppercase tracking-widest">
          📊 Estatísticas
        </h3>
        <div className="flex-1 h-px bg-linear-to-l from-transparent to-card-border"></div>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="glass-card rounded-xl p-4 text-center">
          <p className="text-3xl font-black text-gold">{totalGoals}</p>
          <p className="text-xs text-gray-400 mt-1">Gols Totais</p>
        </div>
        <div className="glass-card rounded-xl p-4 text-center">
          <p className="text-3xl font-black text-gold">{totalMatches > 0 ? (totalGoals / totalMatches).toFixed(1) : "0"}</p>
          <p className="text-xs text-gray-400 mt-1">Gols/Jogo</p>
        </div>
        <div className="glass-card rounded-xl p-4 text-center">
          <p className="text-lg font-black text-gold">{topScorer?.name || "—"}</p>
          <p className="text-2xl font-black text-gold-light">{topScorerGoals} gols</p>
          <p className="text-xs text-gray-400 mt-1">🥇 Artilheiro</p>
        </div>
        <div className="glass-card rounded-xl p-4 text-center">
          <p className="text-lg font-black text-gold">{biggestWin.score || "—"}</p>
          <p className="text-xs text-gray-400 mt-1">{biggestWin.player ? `🏹 ${biggestWin.player}` : "Maior Goleada"}</p>
        </div>
      </div>
    </motion.div>
  );
}

function PublicMatchCard({
  match,
  legs,
  getPlayer,
}: {
  match: Match;
  legs: Leg[];
  getPlayer: (id: string | null) => Player | undefined;
}) {
  const p1 = getPlayer(match.player1_id);
  const p2 = getPlayer(match.player2_id);
  const aggregate = getAggregateScore(legs);
  const isLive = match.status === "live";
  const isFinished = match.status === "finished";

  if (!match.player1_id && !match.player2_id) {
    return (
      <div className="glass-card rounded-xl p-4 opacity-40">
        <p className="text-center text-gray-600 text-sm italic">Aguardando classificados</p>
      </div>
    );
  }

  return (
    <div className={`glass-card rounded-xl p-4 transition-all duration-300 ${
      isLive ? "border-2 border-blue-glow/60 shadow-lg shadow-blue-glow/10" :
      isFinished ? "border border-card-border/50" :
      "border border-card-border/30 glass-card-hover"
    }`}>
      {isLive && (
        <div className="flex items-center gap-2 mb-3">
          <span className="live-badge text-[10px] animate-pulse-live">● LIVE</span>
        </div>
      )}

      {/* Match rows */}
      <div className="space-y-2">
        {/* Player 1 row */}
        <div className={`flex items-center justify-between p-2 rounded-lg ${
          isFinished && match.winner_id === match.player1_id ? "bg-gold/10" : ""
        }`}>
          <div className="flex items-center gap-3 flex-1 min-w-0">
            {isFinished && match.winner_id === match.player1_id && (
              <span className="text-gold text-xs">▶</span>
            )}
            <p className={`font-semibold truncate ${
              match.winner_id === match.player1_id ? "text-gold winner-glow" : ""
            }`}>
              {p1?.name || "—"}
            </p>
          </div>
          {legs.length > 0 && (isLive || isFinished) && (
            <span className={`font-mono font-bold text-lg min-w-6 text-right ${
              match.winner_id === match.player1_id ? "text-gold" : ""
            }`}>
              {aggregate.player1Total}
            </span>
          )}
        </div>

        {/* Player 2 row */}
        <div className={`flex items-center justify-between p-2 rounded-lg ${
          isFinished && match.winner_id === match.player2_id ? "bg-gold/10" : ""
        }`}>
          <div className="flex items-center gap-3 flex-1 min-w-0">
            {isFinished && match.winner_id === match.player2_id && (
              <span className="text-gold text-xs">▶</span>
            )}
            <p className={`font-semibold truncate ${
              match.winner_id === match.player2_id ? "text-gold winner-glow" : ""
            }`}>
              {p2?.name || "—"}
            </p>
          </div>
          {legs.length > 0 && (isLive || isFinished) && (
            <span className={`font-mono font-bold text-lg min-w-6 text-right ${
              match.winner_id === match.player2_id ? "text-gold" : ""
            }`}>
              {aggregate.player2Total}
            </span>
          )}
        </div>
      </div>

      {/* Leg details */}
      {isFinished && legs.length > 0 && (
        <div className="mt-3 pt-3 border-t border-card-border/30 flex gap-3 justify-center">
          {legs.map((l) => (
            <span key={l.id} className="text-[11px] text-gray-500 font-mono">
              J{l.leg_number}: {l.player1_score}-{l.player2_score}
              {l.decided_by && l.decided_by !== "normal" ? ` (${l.decided_by === "penalties" ? "pen" : "prorr"})` : ""}
            </span>
          ))}
        </div>
      )}

      {match.status === "pending" && match.player1_id && match.player2_id && (
        <p className="text-[11px] text-gray-600 mt-3 text-center italic">Próximo confronto</p>
      )}
    </div>
  );
}

function FormatExplanation({ playerCount }: { playerCount: number }) {
  const [open, setOpen] = useState(false);

  const explanations: Record<number, { rounds: string; detail: string }> = {
    4: {
      rounds: "Semi → 3º Lugar → Final",
      detail: "Todos jogam desde o início. 2 semifinais, perdedores disputam 3º lugar, vencedores vão à Final.",
    },
    5: {
      rounds: "Play-in (2) → Semi (4) → 3º → Final",
      detail: "2 jogadores sorteados disputam um play-in (eliminatório). O vencedor se junta aos outros 3 nas Semifinais. Total: 1 eliminado na Primeira Fase.",
    },
    6: {
      rounds: "R1 (todos jogam) → Semi (4) → 3º → Final",
      detail: "3 jogos na Primeira Fase (todos jogam). 3 vencedores + melhor perdedor (por saldo de gols) avançam para as Semifinais.",
    },
    7: {
      rounds: "R1 (3 jogos) + Repescagem → Semi (4) → 3º → Final",
      detail: "6 jogadores se enfrentam em 3 jogos. O 7º jogador enfrenta o melhor perdedor da R1 em uma Repescagem. 3 vencedores da R1 + vencedor da Repescagem vão à Semi.",
    },
    8: {
      rounds: "Quartas (todos jogam) → Semi → 3º → Final",
      detail: "4 jogos nas Quartas de Final (todos jogam). 4 vencedores avançam para as Semifinais.",
    },
  };

  const info = explanations[playerCount];
  if (!info) return null;

  return (
    <div className="mt-3">
      <button
        onClick={() => setOpen(!open)}
        className="text-xs text-gray-500 hover:text-gold transition underline underline-offset-2"
      >
        {open ? "Ocultar formato" : "Como funciona?"}
      </button>
      {open && (
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: "auto" }}
          exit={{ opacity: 0, height: 0 }}
          className="mt-3 glass-card rounded-xl p-4 text-left max-w-md mx-auto"
        >
          <p className="text-xs font-bold text-gold mb-1">{playerCount} jogadores — Formato:</p>
          <p className="text-xs text-gray-300 font-mono mb-2">{info.rounds}</p>
          <p className="text-xs text-gray-400 leading-relaxed">{info.detail}</p>
          <p className="text-xs text-gray-500 mt-2 italic">📌 Todas as fases são ida e volta (2 jogos).</p>
        </motion.div>
      )}
    </div>
  );
}
