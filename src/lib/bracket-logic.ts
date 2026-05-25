export type Round = "R1" | "QF" | "SF" | "3RD" | "FINAL";

export interface Player {
  id: string;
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

export interface BracketSlot {
  round: Round;
  match_order: number;
  player1_seed: number | null;
  player2_seed: number | null;
  is_bye: boolean;
}

function shuffleArray<T>(array: T[]): T[] {
  const shuffled = [...array];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

/**
 * FORMATO JUSTO:
 * - 4 jogadores: Semi (todos jogam) → 3º + Final
 * - 5 jogadores: R1 (1 match play-in, 2 sorteados) → Semi (4) → 3º + Final
 * - 6 jogadores: R1 (3 matches, TODOS jogam) → Semi (3 winners + melhor perdedor) → 3º + Final
 * - 7 jogadores: R1 (3 matches, 6 jogam) + Repescagem (7º vs melhor perdedor R1) → Semi (4) → 3º + Final
 * - 8 jogadores: QF (4 matches, TODOS jogam) → Semi (4 winners) → 3º + Final
 */
export function generateBracket(playerCount: number): BracketSlot[] {
  const slots: BracketSlot[] = [];
  const seeds = shuffleArray(Array.from({ length: playerCount }, (_, i) => i + 1));

  if (playerCount === 4) {
    // Semi direto → 3º + Final (todos jogam desde o início)
    slots.push({ round: "SF", match_order: 1, player1_seed: seeds[0], player2_seed: seeds[1], is_bye: false });
    slots.push({ round: "SF", match_order: 2, player1_seed: seeds[2], player2_seed: seeds[3], is_bye: false });
    slots.push({ round: "3RD", match_order: 1, player1_seed: null, player2_seed: null, is_bye: false });
    slots.push({ round: "FINAL", match_order: 1, player1_seed: null, player2_seed: null, is_bye: false });
  } else if (playerCount === 5) {
    // Play-in: 2 jogadores sorteados jogam, perdedor eliminado → 4 vão pra Semi
    // O play-in é sorteio puro - todos têm a mesma chance de cair nele
    slots.push({ round: "R1", match_order: 1, player1_seed: seeds[3], player2_seed: seeds[4], is_bye: false });
    // Semi: 3 que não jogaram R1 + vencedor do play-in
    slots.push({ round: "SF", match_order: 1, player1_seed: seeds[0], player2_seed: seeds[1], is_bye: false });
    slots.push({ round: "SF", match_order: 2, player1_seed: seeds[2], player2_seed: null, is_bye: false }); // player2 = winner R1
    slots.push({ round: "3RD", match_order: 1, player1_seed: null, player2_seed: null, is_bye: false });
    slots.push({ round: "FINAL", match_order: 1, player1_seed: null, player2_seed: null, is_bye: false });
  } else if (playerCount === 6) {
    // TODOS jogam na Primeira Fase (3 matches)
    // 4 avançam: 3 vencedores + melhor perdedor (por saldo de gols)
    slots.push({ round: "R1", match_order: 1, player1_seed: seeds[0], player2_seed: seeds[5], is_bye: false });
    slots.push({ round: "R1", match_order: 2, player1_seed: seeds[1], player2_seed: seeds[4], is_bye: false });
    slots.push({ round: "R1", match_order: 3, player1_seed: seeds[2], player2_seed: seeds[3], is_bye: false });
    // Semi preenchida após R1 terminar (vazio por enquanto)
    slots.push({ round: "SF", match_order: 1, player1_seed: null, player2_seed: null, is_bye: false });
    slots.push({ round: "SF", match_order: 2, player1_seed: null, player2_seed: null, is_bye: false });
    slots.push({ round: "3RD", match_order: 1, player1_seed: null, player2_seed: null, is_bye: false });
    slots.push({ round: "FINAL", match_order: 1, player1_seed: null, player2_seed: null, is_bye: false });
  } else if (playerCount === 7) {
    // R1: 6 jogadores em 3 matches + 7º joga repescagem vs melhor perdedor
    // 4 avançam pra Semi
    slots.push({ round: "R1", match_order: 1, player1_seed: seeds[0], player2_seed: seeds[5], is_bye: false });
    slots.push({ round: "R1", match_order: 2, player1_seed: seeds[1], player2_seed: seeds[4], is_bye: false });
    slots.push({ round: "R1", match_order: 3, player1_seed: seeds[2], player2_seed: seeds[3], is_bye: false });
    // Repescagem: 7º jogador vs melhor perdedor da R1 (preenchido depois)
    slots.push({ round: "R1", match_order: 4, player1_seed: seeds[6], player2_seed: null, is_bye: false });
    // Semi (preenchida após R1)
    slots.push({ round: "SF", match_order: 1, player1_seed: null, player2_seed: null, is_bye: false });
    slots.push({ round: "SF", match_order: 2, player1_seed: null, player2_seed: null, is_bye: false });
    slots.push({ round: "3RD", match_order: 1, player1_seed: null, player2_seed: null, is_bye: false });
    slots.push({ round: "FINAL", match_order: 1, player1_seed: null, player2_seed: null, is_bye: false });
  } else {
    // 8 jogadores: Quartas (TODOS jogam) → Semi → 3º + Final
    slots.push({ round: "QF", match_order: 1, player1_seed: seeds[0], player2_seed: seeds[7], is_bye: false });
    slots.push({ round: "QF", match_order: 2, player1_seed: seeds[1], player2_seed: seeds[6], is_bye: false });
    slots.push({ round: "QF", match_order: 3, player1_seed: seeds[2], player2_seed: seeds[5], is_bye: false });
    slots.push({ round: "QF", match_order: 4, player1_seed: seeds[3], player2_seed: seeds[4], is_bye: false });
    slots.push({ round: "SF", match_order: 1, player1_seed: null, player2_seed: null, is_bye: false });
    slots.push({ round: "SF", match_order: 2, player1_seed: null, player2_seed: null, is_bye: false });
    slots.push({ round: "3RD", match_order: 1, player1_seed: null, player2_seed: null, is_bye: false });
    slots.push({ round: "FINAL", match_order: 1, player1_seed: null, player2_seed: null, is_bye: false });
  }

  return slots;
}

export function getRoundLabel(round: Round): string {
  switch (round) {
    case "R1": return "Primeira Fase";
    case "QF": return "Quartas de Final";
    case "SF": return "Semifinal";
    case "3RD": return "Disputa de 3º Lugar";
    case "FINAL": return "Final";
  }
}

export function getAggregateScore(legs: Leg[]): { player1Total: number; player2Total: number } {
  return legs.reduce(
    (acc, leg) => ({
      player1Total: acc.player1Total + leg.player1_score,
      player2Total: acc.player2Total + leg.player2_score,
    }),
    { player1Total: 0, player2Total: 0 }
  );
}
