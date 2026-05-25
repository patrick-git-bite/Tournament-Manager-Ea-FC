import { v4 as uuidv4 } from "uuid";
import { generateBracket, BracketSlot, Round } from "./bracket-logic";

export interface Tournament {
  id: string;
  name: string;
  player_count: number;
  status: "setup" | "active" | "finished";
  champion_id: string | null;
  created_at: string;
}

export interface Player {
  id: string;
  tournament_id: string;
  name: string;
  seed: number;
}

export interface Match {
  id: string;
  tournament_id: string;
  round: Round;
  match_order: number;
  player1_id: string | null;
  player2_id: string | null;
  winner_id: string | null;
  loser_id: string | null;
  is_bye: boolean;
  status: "pending" | "live" | "finished";
}

export interface Leg {
  id: string;
  match_id: string;
  leg_number: 1 | 2;
  player1_team: string | null;
  player2_team: string | null;
  player1_score: number;
  player2_score: number;
  decided_by: "normal" | "penalties" | "extra_time" | null;
  status: "pending" | "live" | "finished";
}

interface StoreData {
  tournaments: Tournament[];
  players: Player[];
  matches: Match[];
  legs: Leg[];
}

const STORAGE_KEY = "fc25_tournament_data";

function getStore(): StoreData {
  if (typeof window === "undefined") return { tournaments: [], players: [], matches: [], legs: [] };
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return { tournaments: [], players: [], matches: [], legs: [] };
  return JSON.parse(raw);
}

function saveStore(data: StoreData) {
  if (typeof window === "undefined") return;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  // Dispatch event for realtime sync across tabs
  window.dispatchEvent(new StorageEvent("storage", { key: STORAGE_KEY }));
  // Sync to server for cross-device access
  syncToServer(data);
}

function syncToServer(data: StoreData) {
  fetch("/api/store", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  }).catch(() => { /* ignore network errors */ });
}

// --- Tournament ---
export function createTournament(name: string, playerCount: number, playerNames: string[]): Tournament {
  const store = getStore();
  const tournament: Tournament = {
    id: uuidv4(),
    name,
    player_count: playerCount,
    status: "setup",
    champion_id: null,
    created_at: new Date().toISOString(),
  };

  const players: Player[] = playerNames.map((pName, i) => ({
    id: uuidv4(),
    tournament_id: tournament.id,
    name: pName,
    seed: i + 1,
  }));

  // Generate bracket
  const bracketSlots = generateBracket(playerCount);
  const matches: Match[] = [];
  const legs: Leg[] = [];

  for (const slot of bracketSlots) {
    const player1 = slot.player1_seed ? players[slot.player1_seed - 1] : null;
    const player2 = slot.player2_seed ? players[slot.player2_seed - 1] : null;

    const match: Match = {
      id: uuidv4(),
      tournament_id: tournament.id,
      round: slot.round,
      match_order: slot.match_order,
      player1_id: player1?.id || null,
      player2_id: player2?.id || null,
      winner_id: null,
      loser_id: null,
      is_bye: slot.is_bye,
      status: "pending",
    };
    matches.push(match);

    // Create 2 legs for each non-bye match
    if (!slot.is_bye) {
      legs.push({
        id: uuidv4(),
        match_id: match.id,
        leg_number: 1,
        player1_team: null,
        player2_team: null,
        player1_score: 0,
        player2_score: 0,
        decided_by: null,
        status: "pending",
      });
      legs.push({
        id: uuidv4(),
        match_id: match.id,
        leg_number: 2,
        player1_team: null,
        player2_team: null,
        player1_score: 0,
        player2_score: 0,
        decided_by: null,
        status: "pending",
      });
    }
  }

  // Set first round matches as ready (they have both players)
  const firstRoundMatches = matches.filter(
    (m) => m.player1_id && m.player2_id && m.round !== "3RD" && m.round !== "FINAL"
  );
  // First match of first round starts as pending but playable
  tournament.status = "active";

  store.tournaments.push(tournament);
  store.players.push(...players);
  store.matches.push(...matches);
  store.legs.push(...legs);
  saveStore(store);

  return tournament;
}

export function getTournaments(): Tournament[] {
  return getStore().tournaments.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
}

export function getTournament(id: string): Tournament | undefined {
  return getStore().tournaments.find((t) => t.id === id);
}

export function getPlayers(tournamentId: string): Player[] {
  return getStore().players.filter((p) => p.tournament_id === tournamentId).sort((a, b) => a.seed - b.seed);
}

export function getMatches(tournamentId: string): Match[] {
  return getStore().matches.filter((m) => m.tournament_id === tournamentId);
}

export function getLegs(matchId: string): Leg[] {
  return getStore().legs.filter((l) => l.match_id === matchId).sort((a, b) => a.leg_number - b.leg_number);
}

export function getAllLegs(tournamentId: string): Leg[] {
  const matches = getMatches(tournamentId);
  const matchIds = new Set(matches.map((m) => m.id));
  return getStore().legs.filter((l) => matchIds.has(l.match_id));
}

// --- Leg operations ---
export function updateLegTeam(legId: string, player: "player1" | "player2", teamName: string) {
  const store = getStore();
  const leg = store.legs.find((l) => l.id === legId);
  if (!leg) return;
  if (player === "player1") leg.player1_team = teamName;
  else leg.player2_team = teamName;
  saveStore(store);
}

export function startLeg(legId: string) {
  const store = getStore();
  const leg = store.legs.find((l) => l.id === legId);
  if (!leg) return;
  leg.status = "live";
  // Also set parent match to live
  const match = store.matches.find((m) => m.id === leg.match_id);
  if (match) match.status = "live";
  saveStore(store);
}

export function updateScore(legId: string, player: "player1" | "player2", delta: number) {
  const store = getStore();
  const leg = store.legs.find((l) => l.id === legId);
  if (!leg) return;
  if (player === "player1") {
    leg.player1_score = Math.max(0, leg.player1_score + delta);
  } else {
    leg.player2_score = Math.max(0, leg.player2_score + delta);
  }
  saveStore(store);
}

export function finishLeg(legId: string, decidedBy: "normal" | "penalties" | "extra_time") {
  const store = getStore();
  const leg = store.legs.find((l) => l.id === legId);
  if (!leg) return;
  leg.status = "finished";
  leg.decided_by = decidedBy;
  saveStore(store);
}

export function finishMatch(matchId: string, winnerId: string) {
  const store = getStore();
  const match = store.matches.find((m) => m.id === matchId);
  if (!match) return;
  match.status = "finished";
  match.winner_id = winnerId;
  match.loser_id = match.player1_id === winnerId ? match.player2_id : match.player1_id;

  const tournament = store.tournaments.find((t) => t.id === match.tournament_id);
  if (!tournament) return;

  const tournamentMatches = store.matches.filter((m) => m.tournament_id === match.tournament_id);
  const sfMatches = tournamentMatches.filter((m) => m.round === "SF").sort((a, b) => a.match_order - b.match_order);
  const finalMatch = tournamentMatches.find((m) => m.round === "FINAL");
  const thirdMatch = tournamentMatches.find((m) => m.round === "3RD");

  if (match.round === "R1") {
    // Handle R1 advancement based on player count
    const r1Matches = tournamentMatches.filter((m) => m.round === "R1");

    if (tournament.player_count === 5) {
      // 5 jogadores: winner do play-in vai pra SF2 como player2
      const sf2 = sfMatches[1];
      if (sf2) sf2.player2_id = winnerId;

    } else if (tournament.player_count === 6) {
      // 6 jogadores: todos 3 matches de R1 devem terminar
      // Depois: 3 winners + melhor perdedor → Semi
      const allR1Done = r1Matches.every((m) => m.status === "finished");
      if (allR1Done) {
        const winners = r1Matches
          .sort((a, b) => a.match_order - b.match_order)
          .map((m) => m.winner_id!);
        const losers = r1Matches
          .sort((a, b) => a.match_order - b.match_order)
          .map((m) => m.loser_id!);

        // Determinar melhor perdedor (menor déficit no agregado)
        const bestLoser = getBestLoser(losers, r1Matches, store.legs);

        // SF1: Winner(M1) vs Winner(M3)
        // SF2: Winner(M2) vs Melhor Perdedor
        if (sfMatches[0]) {
          sfMatches[0].player1_id = winners[0];
          sfMatches[0].player2_id = winners[2];
        }
        if (sfMatches[1]) {
          sfMatches[1].player1_id = winners[1];
          sfMatches[1].player2_id = bestLoser;
        }
      }

    } else if (tournament.player_count === 7) {
      // 7 jogadores: R1 matches 1-3 são a primeira fase, match 4 é repescagem
      const mainR1 = r1Matches.filter((m) => m.match_order <= 3);
      const repechage = r1Matches.find((m) => m.match_order === 4);

      // Quando os 3 main matches terminam, preencher repescagem com melhor perdedor
      const allMainDone = mainR1.every((m) => m.status === "finished");
      if (allMainDone && repechage && !repechage.player2_id) {
        const losers = mainR1
          .sort((a, b) => a.match_order - b.match_order)
          .map((m) => m.loser_id!);
        const bestLoser = getBestLoser(losers, mainR1, store.legs);
        repechage.player2_id = bestLoser;
      }

      // Quando TUDO de R1 termina (incluindo repescagem), preencher Semi
      const allR1Done = r1Matches.every((m) => m.status === "finished");
      if (allR1Done) {
        const mainWinners = mainR1
          .sort((a, b) => a.match_order - b.match_order)
          .map((m) => m.winner_id!);
        const repWinner = repechage?.winner_id;

        // SF1: Winner(M1) vs Winner(M3)
        // SF2: Winner(M2) vs Winner(Repescagem)
        if (sfMatches[0]) {
          sfMatches[0].player1_id = mainWinners[0];
          sfMatches[0].player2_id = mainWinners[2];
        }
        if (sfMatches[1]) {
          sfMatches[1].player1_id = mainWinners[1];
          sfMatches[1].player2_id = repWinner || null;
        }
      }
    }

  } else if (match.round === "QF") {
    // 8 jogadores: QF winners → SF
    if (match.match_order <= 2) {
      const sf = sfMatches[0];
      if (sf) {
        if (!sf.player1_id) sf.player1_id = winnerId;
        else if (!sf.player2_id) sf.player2_id = winnerId;
      }
    } else {
      const sf = sfMatches[1];
      if (sf) {
        if (!sf.player1_id) sf.player1_id = winnerId;
        else if (!sf.player2_id) sf.player2_id = winnerId;
      }
    }

  } else if (match.round === "SF") {
    // Winner → Final, Loser → 3rd
    if (finalMatch) {
      if (!finalMatch.player1_id) finalMatch.player1_id = winnerId;
      else if (!finalMatch.player2_id) finalMatch.player2_id = winnerId;
    }
    if (thirdMatch && match.loser_id) {
      if (!thirdMatch.player1_id) thirdMatch.player1_id = match.loser_id;
      else if (!thirdMatch.player2_id) thirdMatch.player2_id = match.loser_id;
    }

  } else if (match.round === "FINAL") {
    tournament.champion_id = winnerId;
    tournament.status = "finished";
  }

  // Create legs for newly populated matches
  const allMatches = store.matches.filter((m) => m.tournament_id === match.tournament_id);
  for (const m of allMatches) {
    if (m.player1_id && m.player2_id && m.status === "pending") {
      const existingLegs = store.legs.filter((l) => l.match_id === m.id);
      if (existingLegs.length === 0) {
        store.legs.push({
          id: uuidv4(),
          match_id: m.id,
          leg_number: 1,
          player1_team: null,
          player2_team: null,
          player1_score: 0,
          player2_score: 0,
          decided_by: null,
          status: "pending",
        });
        store.legs.push({
          id: uuidv4(),
          match_id: m.id,
          leg_number: 2,
          player1_team: null,
          player2_team: null,
          player1_score: 0,
          player2_score: 0,
          decided_by: null,
          status: "pending",
        });
      }
    }
  }

  saveStore(store);
}

/**
 * Determina o melhor perdedor entre os losers de R1.
 * Critério: menor déficit no agregado (ida + volta).
 * Empate: mais gols marcados. Ainda empate: primeiro na lista (sorte).
 */
function getBestLoser(loserIds: string[], r1Matches: Match[], allLegs: Leg[]): string {
  let bestId = loserIds[0];
  let bestDeficit = Infinity;
  let bestGoalsScored = -1;

  for (const loserId of loserIds) {
    // Encontrar o match onde esse jogador perdeu
    const match = r1Matches.find(
      (m) => m.loser_id === loserId
    );
    if (!match) continue;

    const matchLegs = allLegs.filter((l) => l.match_id === match.id);
    const isPlayer1 = match.player1_id === loserId;

    let goalsFor = 0;
    let goalsAgainst = 0;
    for (const leg of matchLegs) {
      if (isPlayer1) {
        goalsFor += leg.player1_score;
        goalsAgainst += leg.player2_score;
      } else {
        goalsFor += leg.player2_score;
        goalsAgainst += leg.player1_score;
      }
    }

    const deficit = goalsAgainst - goalsFor;
    if (deficit < bestDeficit || (deficit === bestDeficit && goalsFor > bestGoalsScored)) {
      bestDeficit = deficit;
      bestGoalsScored = goalsFor;
      bestId = loserId;
    }
  }

  return bestId;
}

export function deleteTournament(id: string) {
  const store = getStore();
  store.tournaments = store.tournaments.filter((t) => t.id !== id);
  const matchIds = new Set(store.matches.filter((m) => m.tournament_id === id).map((m) => m.id));
  store.matches = store.matches.filter((m) => m.tournament_id !== id);
  store.legs = store.legs.filter((l) => !matchIds.has(l.match_id));
  store.players = store.players.filter((p) => p.tournament_id !== id);
  saveStore(store);
}

// --- Realtime via BroadcastChannel ---
const CHANNEL_NAME = "fc25_realtime";

export function broadcastUpdate(tournamentId: string) {
  if (typeof window === "undefined") return;
  const bc = new BroadcastChannel(CHANNEL_NAME);
  bc.postMessage({ type: "update", tournamentId, timestamp: Date.now() });
  bc.close();
}

export function onRealtimeUpdate(callback: (tournamentId: string) => void): () => void {
  if (typeof window === "undefined") return () => {};
  const bc = new BroadcastChannel(CHANNEL_NAME);
  const handler = (event: MessageEvent) => {
    if (event.data?.type === "update") {
      callback(event.data.tournamentId);
    }
  };
  bc.addEventListener("message", handler);

  // Also listen for localStorage changes (cross-tab)
  const storageHandler = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) {
      callback("all");
    }
  };
  window.addEventListener("storage", storageHandler);

  return () => {
    bc.removeEventListener("message", handler);
    bc.close();
    window.removeEventListener("storage", storageHandler);
  };
}
