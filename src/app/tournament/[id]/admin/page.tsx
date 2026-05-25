"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  getTournament,
  getPlayers,
  getMatches,
  getAllLegs,
  getLegs,
  updateLegTeam,
  startLeg,
  updateScore,
  finishLeg,
  finishMatch,
  broadcastUpdate,
  Tournament,
  Player,
  Match,
  Leg,
} from "@/lib/store";
import { getRoundLabel, getAggregateScore, Round } from "@/lib/bracket-logic";
import { searchTeams, Team, getTeamByName } from "@/lib/teams";
import { QRCodeSVG } from "qrcode.react";
import { motion, AnimatePresence } from "framer-motion";

export default function AdminPage() {
  const params = useParams();
  const router = useRouter();
  const tournamentId = params.id as string;
  const [tournament, setTournament] = useState<Tournament | null>(null);
  const [players, setPlayers] = useState<Player[]>([]);
  const [matches, setMatches] = useState<Match[]>([]);
  const [legs, setLegs] = useState<Leg[]>([]);
  const [showQR, setShowQR] = useState(false);
  const [activeMatchId, setActiveMatchId] = useState<string | null>(null);

  const reload = useCallback(() => {
    const t = getTournament(tournamentId);
    if (!t) return;
    setTournament(t);
    setPlayers(getPlayers(tournamentId));
    setMatches(getMatches(tournamentId));
    setLegs(getAllLegs(tournamentId));
  }, [tournamentId]);

  useEffect(() => {
    reload();
    // Sync localStorage to server on load so phone can access
    const raw = localStorage.getItem("fc25_tournament_data");
    if (raw) {
      fetch("/api/store", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: raw,
      }).catch(() => {});
    }
  }, [reload]);

  if (!tournament) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-gray-400">Torneio não encontrado</p>
      </div>
    );
  }

  const getPlayer = (id: string | null) => players.find((p) => p.id === id);
  const getMatchLegs = (matchId: string) => legs.filter((l) => l.match_id === matchId).sort((a, b) => a.leg_number - b.leg_number);

  const roundOrder: Round[] = ["R1", "QF", "SF", "3RD", "FINAL"];
  const matchesByRound = roundOrder
    .map((round) => ({
      round,
      matches: matches.filter((m) => m.round === round).sort((a, b) => a.match_order - b.match_order),
    }))
    .filter((r) => r.matches.length > 0);

  const publicUrl = typeof window !== "undefined" ? `${window.location.origin}/tournament/${tournamentId}` : "";

  return (
    <div className="min-h-screen p-4 md:p-8">
      {/* Header */}
      <div className="max-w-6xl mx-auto mb-8">
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div>
            <button onClick={() => router.push("/")} className="text-gray-400 hover:text-white text-sm mb-2 hover:text-gold transition">← Início</button>
            <h1 className="text-3xl font-black text-transparent bg-clip-text bg-linear-to-r from-gold-light to-gold">{tournament.name}</h1>
            <p className="text-gray-400 text-sm">{tournament.player_count} jogadores • Painel Admin</p>
            <FormatExplanation playerCount={tournament.player_count} />
          </div>
          <div className="flex gap-3">
            <button
              onClick={() => router.push(`/tournament/${tournamentId}`)}
              className="px-4 py-2 glass-card rounded-xl hover:border-gold transition text-sm"
            >
              👁 View Pública
            </button>
            <button
              onClick={() => setShowQR(!showQR)}
              className="px-4 py-2 glass-card rounded-xl hover:border-gold transition text-sm"
            >
              📱 QR Code
            </button>
          </div>
        </div>

        {/* QR Code Modal */}
        <AnimatePresence>
          {showQR && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="mt-4 glass-card rounded-xl p-6 flex flex-col items-center"
            >
              <p className="text-sm text-gray-400 mb-4">Jogadores escaneiam para acompanhar ao vivo:</p>
              <div className="bg-white p-4 rounded-xl shadow-lg">
                <QRCodeSVG value={publicUrl} size={200} />
              </div>
              <p className="text-xs text-gray-500 mt-3 break-all font-mono">{publicUrl}</p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Champion Banner */}
      {tournament.status === "finished" && tournament.champion_id && (
        <motion.div
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="max-w-6xl mx-auto mb-8 glass-card rounded-2xl p-8 text-center border-2 border-gold/50"
        >
          <p className="text-6xl mb-4">🏆</p>
          <h2 className="text-4xl font-black text-gold animate-champion-glow">
            {getPlayer(tournament.champion_id)?.name}
          </h2>
          <p className="text-gold-light mt-2 text-lg">Campeão!</p>
        </motion.div>
      )}

      {/* Bracket */}
      <div className="max-w-6xl mx-auto">
        <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-4">
          {matchesByRound.map(({ round, matches: roundMatches }) => (
            <div key={round}>
              <h3 className="text-lg font-bold text-gold-light mb-4 text-center">
                {getRoundLabel(round)}
              </h3>
              <div className="space-y-4">
                {roundMatches.map((match) => (
                  <MatchCard
                    key={match.id}
                    match={match}
                    legs={getMatchLegs(match.id)}
                    getPlayer={getPlayer}
                    isActive={activeMatchId === match.id}
                    onSelect={() => setActiveMatchId(activeMatchId === match.id ? null : match.id)}
                    onUpdate={() => { broadcastUpdate(tournamentId); reload(); }}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Active Match Control */}
      <AnimatePresence>
        {activeMatchId && (
          <MatchControl
            matchId={activeMatchId}
            tournamentId={tournamentId}
            getPlayer={getPlayer}
            onClose={() => setActiveMatchId(null)}
            onUpdate={() => { broadcastUpdate(tournamentId); reload(); }}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

function MatchCard({
  match,
  legs,
  getPlayer,
  isActive,
  onSelect,
  onUpdate,
}: {
  match: Match;
  legs: Leg[];
  getPlayer: (id: string | null) => Player | undefined;
  isActive: boolean;
  onSelect: () => void;
  onUpdate: () => void;
}) {
  const p1 = getPlayer(match.player1_id);
  const p2 = getPlayer(match.player2_id);
  const aggregate = getAggregateScore(legs);
  const isLive = match.status === "live";
  const isReady = match.player1_id && match.player2_id && match.status === "pending";

  return (
    <div
      onClick={isReady || match.status === "live" ? onSelect : undefined}
      className={`bg-card-bg border rounded-xl p-4 transition cursor-pointer ${
        isActive ? "border-gold shadow-lg shadow-gold/10" : isLive ? "border-neon-green" : "border-card-border hover:border-card-border/80"
      }`}
    >
      {isLive && (
        <div className="flex items-center gap-2 mb-2">
          <span className="w-2 h-2 rounded-full bg-live-red animate-pulse-live"></span>
          <span className="text-xs font-bold text-live-red uppercase">Ao Vivo</span>
        </div>
      )}

      <div className="flex items-center justify-between">
        <div className="flex-1">
          <p className={`font-semibold ${match.winner_id === match.player1_id ? "text-gold" : ""}`}>
            {p1?.name || "—"}
          </p>
          <p className={`font-semibold ${match.winner_id === match.player2_id ? "text-gold" : ""}`}>
            {p2?.name || "—"}
          </p>
        </div>
        {legs.length > 0 && (
          <div className="text-right">
            <p className="font-mono text-lg font-bold">{aggregate.player1Total}</p>
            <p className="font-mono text-lg font-bold">{aggregate.player2Total}</p>
          </div>
        )}
      </div>

      {match.status === "finished" && (
        <div className="mt-2 text-xs text-gray-500">
          {legs.map((l) => (
            <span key={l.id} className="mr-3">
              Jogo {l.leg_number}: {l.player1_score}-{l.player2_score}
              {l.decided_by && l.decided_by !== "normal" ? ` (${l.decided_by === "penalties" ? "pen" : "prorr"})` : ""}
            </span>
          ))}
        </div>
      )}

      {isReady && match.status === "pending" && (
        <p className="text-xs text-gold mt-2">Clique para iniciar →</p>
      )}
    </div>
  );
}

function MatchControl({
  matchId,
  tournamentId,
  getPlayer,
  onClose,
  onUpdate,
}: {
  matchId: string;
  tournamentId: string;
  getPlayer: (id: string | null) => Player | undefined;
  onClose: () => void;
  onUpdate: () => void;
}) {
  const [match, setMatch] = useState<Match | null>(null);
  const [matchLegs, setMatchLegs] = useState<Leg[]>([]);
  const [teamSearch, setTeamSearch] = useState("");
  const [searchTarget, setSearchTarget] = useState<{ legId: string; player: "player1" | "player2" } | null>(null);
  const [searchResults, setSearchResults] = useState<Team[]>([]);

  const reload = useCallback(() => {
    const matches = getMatches(tournamentId);
    const m = matches.find((mm) => mm.id === matchId);
    if (m) {
      setMatch(m);
      setMatchLegs(getLegs(matchId));
    }
  }, [matchId, tournamentId]);

  useEffect(() => {
    reload();
  }, [reload]);

  useEffect(() => {
    setSearchResults(searchTeams(teamSearch));
  }, [teamSearch]);

  if (!match) return null;

  const p1 = getPlayer(match.player1_id);
  const p2 = getPlayer(match.player2_id);
  const currentLeg = matchLegs.find((l) => l.status === "live") || matchLegs.find((l) => l.status === "pending");
  const allLegsFinished = matchLegs.length > 0 && matchLegs.every((l) => l.status === "finished");
  const aggregate = getAggregateScore(matchLegs);

  function handleSelectTeam(team: Team) {
    if (!searchTarget) return;
    updateLegTeam(searchTarget.legId, searchTarget.player, team.name);
    setSearchTarget(null);
    setTeamSearch("");
    reload();
    onUpdate();
  }

  function handleStartLeg(legId: string) {
    startLeg(legId);
    reload();
    onUpdate();
  }

  function handleScore(legId: string, player: "player1" | "player2", delta: number) {
    updateScore(legId, player, delta);
    reload();
    onUpdate();
  }

  function handleFinishLeg(legId: string, decidedBy: "normal" | "penalties" | "extra_time") {
    finishLeg(legId, decidedBy);
    reload();
    onUpdate();
  }

  function handleFinishMatch(winnerId: string) {
    finishMatch(matchId, winnerId);
    reload();
    onUpdate();
    onClose();
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 50 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 50 }}
      className="fixed inset-x-0 bottom-0 z-50 bg-card-bg border-t border-gold rounded-t-3xl p-6 max-h-[80vh] overflow-y-auto shadow-2xl"
    >
      <div className="max-w-2xl mx-auto">
        <div className="flex items-center justify-between mb-6">
          <h3 className="text-xl font-bold text-gold">
            {getRoundLabel(match.round)} — Jogo {match.match_order}
          </h3>
          <button onClick={onClose} className="text-gray-400 hover:text-white text-2xl">✕</button>
        </div>

        {/* Players header */}
        <div className="flex items-center justify-between mb-6 text-center">
          <div className="flex-1">
            <p className="text-lg font-bold">{p1?.name}</p>
          </div>
          <div className="px-4 text-2xl font-bold text-gold">
            {aggregate.player1Total} - {aggregate.player2Total}
          </div>
          <div className="flex-1">
            <p className="text-lg font-bold">{p2?.name}</p>
          </div>
        </div>

        {/* Legs */}
        {matchLegs.map((leg) => (
          <LegControl
            key={leg.id}
            leg={leg}
            p1={p1}
            p2={p2}
            onSelectTeam={(legId, player) => {
              setSearchTarget({ legId, player });
              setTeamSearch("");
            }}
            onStart={() => handleStartLeg(leg.id)}
            onScore={(player, delta) => handleScore(leg.id, player, delta)}
            onFinish={(decidedBy) => handleFinishLeg(leg.id, decidedBy)}
          />
        ))}

        {/* Finish match */}
        {allLegsFinished && !match.winner_id && (
          <div className="mt-6 p-4 bg-background rounded-xl border border-gold">
            <p className="text-center font-semibold mb-4">
              Agregado: {aggregate.player1Total} - {aggregate.player2Total}
            </p>
            {aggregate.player1Total !== aggregate.player2Total ? (
              <button
                onClick={() => handleFinishMatch(
                  aggregate.player1Total > aggregate.player2Total ? match.player1_id! : match.player2_id!
                )}
                className="w-full py-3 bg-gold text-black font-bold rounded-xl"
              >
                Confirmar: {aggregate.player1Total > aggregate.player2Total ? p1?.name : p2?.name} avança! ✓
              </button>
            ) : (
              <div>
                <p className="text-center text-sm text-gray-400 mb-3">Empate no agregado! Quem venceu?</p>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    onClick={() => handleFinishMatch(match.player1_id!)}
                    className="py-3 bg-gold text-black font-bold rounded-xl"
                  >
                    {p1?.name}
                  </button>
                  <button
                    onClick={() => handleFinishMatch(match.player2_id!)}
                    className="py-3 bg-gold text-black font-bold rounded-xl"
                  >
                    {p2?.name}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Team Search Modal */}
        <AnimatePresence>
          {searchTarget && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-60 bg-black/80 flex items-center justify-center p-4"
              onClick={() => setSearchTarget(null)}
            >
              <motion.div
                initial={{ scale: 0.9 }}
                animate={{ scale: 1 }}
                exit={{ scale: 0.9 }}
                className="bg-card-bg border border-card-border rounded-2xl p-6 w-full max-w-md max-h-[70vh] flex flex-col"
                onClick={(e) => e.stopPropagation()}
              >
                <h4 className="text-lg font-bold mb-4 text-gold">Escolher Time</h4>
                <input
                  type="text"
                  value={teamSearch}
                  onChange={(e) => setTeamSearch(e.target.value)}
                  className="w-full px-4 py-3 bg-background border border-card-border rounded-xl mb-4 focus:outline-none focus:border-gold"
                  placeholder="Buscar time..."
                  autoFocus
                />
                <div className="flex-1 overflow-y-auto space-y-2">
                  {searchResults.slice(0, 20).map((team) => (
                    <button
                      key={team.name}
                      onClick={() => handleSelectTeam(team)}
                      className="w-full flex items-center gap-3 p-3 bg-background rounded-xl hover:bg-card-border transition text-left"
                    >
                      <img
                        src={team.logo}
                        alt={team.name}
                        className="w-8 h-8 object-contain"
                        onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }}
                      />
                      <div>
                        <p className="font-semibold">{team.name}</p>
                        <p className="text-xs text-gray-400">{team.league}</p>
                      </div>
                    </button>
                  ))}
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  );
}

function LegControl({
  leg,
  p1,
  p2,
  onSelectTeam,
  onStart,
  onScore,
  onFinish,
}: {
  leg: Leg;
  p1: Player | undefined;
  p2: Player | undefined;
  onSelectTeam: (legId: string, player: "player1" | "player2") => void;
  onStart: () => void;
  onScore: (player: "player1" | "player2", delta: number) => void;
  onFinish: (decidedBy: "normal" | "penalties" | "extra_time") => void;
}) {
  const [showFinish, setShowFinish] = useState(false);
  const p1Team = leg.player1_team ? getTeamByName(leg.player1_team) : null;
  const p2Team = leg.player2_team ? getTeamByName(leg.player2_team) : null;

  return (
    <div className={`mb-4 p-4 rounded-xl border ${
      leg.status === "live" ? "border-neon-green bg-neon-green/5" : leg.status === "finished" ? "border-gray-700 bg-gray-900/30" : "border-card-border"
    }`}>
      <div className="flex items-center justify-between mb-3">
        <span className="text-sm font-semibold text-gray-400">Jogo {leg.leg_number}</span>
        {leg.status === "live" && (
          <span className="text-xs font-bold text-neon-green flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-neon-green animate-pulse-live"></span>
            AO VIVO
          </span>
        )}
        {leg.status === "finished" && <span className="text-xs text-gray-500">Finalizado</span>}
      </div>

      {/* Team selection */}
      <div className="grid grid-cols-2 gap-3 mb-3">
        <button
          onClick={() => leg.status !== "finished" && onSelectTeam(leg.id, "player1")}
          className="flex items-center gap-2 p-2 bg-background rounded-lg border border-card-border hover:border-gold transition text-sm"
          disabled={leg.status === "finished"}
        >
          {p1Team ? (
            <>
              <img src={p1Team.logo} alt={p1Team.name} className="w-6 h-6 object-contain" />
              <span className="truncate">{p1Team.name}</span>
            </>
          ) : (
            <span className="text-gray-500">Time {p1?.name}</span>
          )}
        </button>
        <button
          onClick={() => leg.status !== "finished" && onSelectTeam(leg.id, "player2")}
          className="flex items-center gap-2 p-2 bg-background rounded-lg border border-card-border hover:border-gold transition text-sm"
          disabled={leg.status === "finished"}
        >
          {p2Team ? (
            <>
              <img src={p2Team.logo} alt={p2Team.name} className="w-6 h-6 object-contain" />
              <span className="truncate">{p2Team.name}</span>
            </>
          ) : (
            <span className="text-gray-500">Time {p2?.name}</span>
          )}
        </button>
      </div>

      {/* Score control */}
      {leg.status === "live" && (
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <button
              onClick={() => onScore("player1", -1)}
              className="w-8 h-8 rounded-lg bg-red-900/40 text-red-400 font-bold hover:bg-red-900/60"
            >
              -
            </button>
            <span className="text-2xl font-bold w-8 text-center">{leg.player1_score}</span>
            <button
              onClick={() => onScore("player1", 1)}
              className="w-8 h-8 rounded-lg bg-green-900/40 text-green-400 font-bold hover:bg-green-900/60"
            >
              +
            </button>
          </div>

          <span className="text-gray-500 font-bold">×</span>

          <div className="flex items-center gap-2">
            <button
              onClick={() => onScore("player2", -1)}
              className="w-8 h-8 rounded-lg bg-red-900/40 text-red-400 font-bold hover:bg-red-900/60"
            >
              -
            </button>
            <span className="text-2xl font-bold w-8 text-center">{leg.player2_score}</span>
            <button
              onClick={() => onScore("player2", 1)}
              className="w-8 h-8 rounded-lg bg-green-900/40 text-green-400 font-bold hover:bg-green-900/60"
            >
              +
            </button>
          </div>
        </div>
      )}

      {/* Finished score display */}
      {leg.status === "finished" && (
        <div className="flex items-center justify-center gap-4 text-lg font-bold text-gray-400">
          <span>{leg.player1_score}</span>
          <span className="text-sm">-</span>
          <span>{leg.player2_score}</span>
          {leg.decided_by && leg.decided_by !== "normal" && (
            <span className="text-xs text-gray-500">
              ({leg.decided_by === "penalties" ? "pên" : "prorr"})
            </span>
          )}
        </div>
      )}

      {/* Actions */}
      {leg.status === "pending" && (
        <button
          onClick={onStart}
          className="w-full mt-3 py-2 bg-neon-green/20 text-neon-green font-semibold rounded-lg hover:bg-neon-green/30 transition"
        >
          ▶ Iniciar Jogo {leg.leg_number}
        </button>
      )}

      {leg.status === "live" && !showFinish && (
        <button
          onClick={() => setShowFinish(true)}
          className="w-full mt-3 py-2 bg-gold/20 text-gold font-semibold rounded-lg hover:bg-gold/30 transition"
        >
          Finalizar Jogo {leg.leg_number}
        </button>
      )}

      {leg.status === "live" && showFinish && (
        <div className="mt-3 flex gap-2">
          <button
            onClick={() => { onFinish("normal"); setShowFinish(false); }}
            className="flex-1 py-2 bg-green-900/40 text-green-400 rounded-lg text-sm font-semibold"
          >
            Normal
          </button>
          <button
            onClick={() => { onFinish("extra_time"); setShowFinish(false); }}
            className="flex-1 py-2 bg-yellow-900/40 text-yellow-400 rounded-lg text-sm font-semibold"
          >
            Prorrogação
          </button>
          <button
            onClick={() => { onFinish("penalties"); setShowFinish(false); }}
            className="flex-1 py-2 bg-red-900/40 text-red-400 rounded-lg text-sm font-semibold"
          >
            Pênaltis
          </button>
        </div>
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
    <div className="mt-2">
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
          className="mt-2 glass-card rounded-xl p-4 text-left"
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
