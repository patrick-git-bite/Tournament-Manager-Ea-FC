import teamsData from "@/data/teams.json";

export interface Team {
  name: string;
  league: string;
  logo: string;
}

export const teams: Team[] = teamsData;

export function searchTeams(query: string): Team[] {
  if (!query.trim()) return teams;
  const lower = query.toLowerCase();
  return teams.filter(
    (t) =>
      t.name.toLowerCase().includes(lower) ||
      t.league.toLowerCase().includes(lower)
  );
}

export function getTeamByName(name: string): Team | undefined {
  return teams.find((t) => t.name === name);
}
