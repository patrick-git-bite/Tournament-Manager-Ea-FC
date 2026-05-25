import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";

const DATA_FILE = path.join(process.cwd(), ".tournament-data.json");

function readData(): Record<string, unknown> {
  try {
    if (fs.existsSync(DATA_FILE)) {
      return JSON.parse(fs.readFileSync(DATA_FILE, "utf-8"));
    }
  } catch {
    // ignore
  }
  return { tournaments: [], players: [], matches: [], legs: [] };
}

function writeData(data: Record<string, unknown>) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(data));
}

// GET: return all data (or filtered by tournamentId)
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const tournamentId = searchParams.get("tournamentId");
  const data = readData() as { tournaments: Array<Record<string, string>>; players: Array<Record<string, string>>; matches: Array<Record<string, string>>; legs: Array<Record<string, string>> };

  if (tournamentId) {
    const tournament = data.tournaments?.find((t) => t.id === tournamentId);
    const players = data.players?.filter((p) => p.tournament_id === tournamentId) || [];
    const matches = data.matches?.filter((m) => m.tournament_id === tournamentId) || [];
    const matchIds = new Set(matches.map((m) => m.id));
    const legs = data.legs?.filter((l) => matchIds.has(l.match_id)) || [];
    return NextResponse.json({ tournament, players, matches, legs });
  }

  return NextResponse.json(data);
}

// POST: sync full store from admin
export async function POST(request: NextRequest) {
  const body = await request.json();
  writeData(body);
  return NextResponse.json({ ok: true });
}
