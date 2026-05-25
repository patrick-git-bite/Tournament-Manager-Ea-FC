"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { createTournament, getTournaments, deleteTournament, Tournament } from "@/lib/store";
import { motion } from "framer-motion";

export default function Home() {
  const router = useRouter();
  const [step, setStep] = useState<"home" | "count" | "names">("home");
  const [playerCount, setPlayerCount] = useState(4);
  const [playerNames, setPlayerNames] = useState<string[]>([]);
  const [tournamentName, setTournamentName] = useState("Campeonato FC25");
  const [tournaments, setTournaments] = useState<Tournament[]>([]);

  useEffect(() => {
    const id = setTimeout(() => setTournaments(getTournaments()), 0);
    return () => clearTimeout(id);
  }, []);

  function handleSelectCount(count: number) {
    setPlayerCount(count);
    setPlayerNames(Array(count).fill(""));
    setStep("names");
  }

  function handleCreate() {
    if (playerNames.some((n) => !n.trim())) return;
    const tournament = createTournament(tournamentName, playerCount, playerNames);
    router.push(`/tournament/${tournament.id}/admin`);
  }

  if (step === "count") {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-6">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-lg"
        >
          <h1 className="text-3xl font-bold text-center mb-2 text-gold">Novo Campeonato</h1>
          <p className="text-center text-gray-400 mb-8">Quantos jogadores vão participar?</p>

          <div className="grid grid-cols-5 gap-3 mb-8">
            {[4, 5, 6, 7, 8].map((n) => (
              <button
                key={n}
                onClick={() => handleSelectCount(n)}
                className="aspect-square rounded-xl glass-card border-2 border-card-border hover:border-gold transition-all text-2xl font-bold hover:scale-110 active:scale-95 hover:shadow-lg hover:shadow-gold/20"
              >
                {n}
              </button>
            ))}
          </div>

          <button
            onClick={() => setStep("home")}
            className="w-full py-3 text-gray-400 hover:text-white transition"
          >
            ← Voltar
          </button>
        </motion.div>
      </div>
    );
  }

  if (step === "names") {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-6">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-lg"
        >
          <h1 className="text-3xl font-bold text-center mb-2 text-gold">Jogadores</h1>
          <p className="text-center text-gray-400 mb-6">Insira o nome dos {playerCount} participantes</p>

          <input
            type="text"
            value={tournamentName}
            onChange={(e) => setTournamentName(e.target.value)}
            className="w-full mb-6 px-4 py-3 glass-card rounded-xl text-center text-lg focus:outline-none focus:border-gold transition"
            placeholder="Nome do campeonato"
          />

          <div className="space-y-3 mb-8">
            {playerNames.map((name, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: i * 0.05 }}
              >
                <input
                  type="text"
                  value={name}
                  onChange={(e) => {
                    const updated = [...playerNames];
                    updated[i] = e.target.value;
                    setPlayerNames(updated);
                  }}
                  className="w-full px-4 py-3 glass-card rounded-xl focus:outline-none focus:border-gold transition"
                  placeholder={`Jogador ${i + 1}`}
                  autoFocus={i === 0}
                />
              </motion.div>
            ))}
          </div>

          <button
            onClick={handleCreate}
            disabled={playerNames.some((n) => !n.trim())}
            className="w-full py-4 bg-gold text-black font-bold rounded-xl text-lg hover:bg-gold-light transition disabled:opacity-40 disabled:cursor-not-allowed"
          >
            Criar Campeonato 🏆
          </button>

          <button
            onClick={() => setStep("count")}
            className="w-full py-3 mt-3 text-gray-400 hover:text-white transition"
          >
            ← Voltar
          </button>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-6">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="w-full max-w-lg text-center"
      >
        <div className="mb-8">
          <h1 className="text-6xl font-black text-transparent bg-clip-text bg-linear-to-b from-gold-light to-gold mb-3">⚽ FC25</h1>
          <h2 className="text-2xl font-bold text-white/90 tracking-wide">Tournament Manager</h2>
          <p className="text-gray-400 mt-3 text-sm">Organize seu campeonato mata-mata</p>
        </div>

        <button
          onClick={() => setStep("count")}
          className="w-full py-4 bg-gold text-black font-bold rounded-xl text-lg hover:bg-gold-light transition hover:scale-[1.02] active:scale-[0.98]"
        >
          + Novo Campeonato
        </button>

        {tournaments.length > 0 && (
          <div className="mt-10">
            <h3 className="text-lg font-semibold text-gray-300 mb-4">Histórico</h3>
            <div className="space-y-3">
              {tournaments.map((t) => (
                <TournamentCard key={t.id} tournament={t} onDelete={() => {
                  deleteTournament(t.id);
                  setTournaments(getTournaments());
                }} />
              ))}
            </div>
          </div>
        )}
      </motion.div>
    </div>
  );
}

function TournamentCard({ tournament, onDelete }: { tournament: Tournament; onDelete: () => void }) {
  const router = useRouter();
  const statusColors: Record<string, string> = {
    setup: "text-yellow-400",
    active: "text-neon-green",
    finished: "text-gray-400",
  };
  const statusLabels: Record<string, string> = {
    setup: "Configurando",
    active: "Em andamento",
    finished: "Finalizado",
  };

  return (
    <div className="glass-card glass-card-hover rounded-xl p-4 flex items-center justify-between transition-all duration-300">
      <div
        className="flex-1 cursor-pointer"
        onClick={() => router.push(`/tournament/${tournament.id}/admin`)}
      >
        <p className="font-semibold">{tournament.name}</p>
        <p className="text-sm text-gray-400">
          {tournament.player_count} jogadores •{" "}
          <span className={statusColors[tournament.status]}>{statusLabels[tournament.status]}</span>
        </p>
      </div>
      <div className="flex gap-2">
        <button
          onClick={() => router.push(`/tournament/${tournament.id}`)}
          className="px-3 py-1 text-sm bg-card-border rounded-lg hover:bg-gold hover:text-black transition"
        >
          Ver
        </button>
        <button
          onClick={(e) => { e.stopPropagation(); onDelete(); }}
          className="px-3 py-1 text-sm bg-red-900/30 text-red-400 rounded-lg hover:bg-red-900/60 transition"
        >
          ✕
        </button>
      </div>
    </div>
  );
}
