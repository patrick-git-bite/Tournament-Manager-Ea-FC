# ⚽ EA FC 25 — Tournament Manager

<p align="center">
  <img src="public/bg-trophy.png" width="400" alt="Tournament Manager" />
</p>

Tournament management web app for **EA FC 25** local matches.  
Run the admin panel on your notebook, share the spectator view via QR code, and everyone follows live on their phones.

## ✨ Features

- **Knockout bracket** for 4–8 players (automatic seeding & bye logic)
- **Home & Away legs** (ida e volta) with aggregate score tracking
- **Live spectator view** on phones via QR code scan
- **Real-time sync** — admin updates are pushed to all spectators instantly
- **Goal celebration overlay** with narrator audio + crowd sounds + vibration
- **Champion celebration** with confetti animation
- **Crowd ambient sound** during live matches
- **Cosmetic match timer** for TV-broadcast feel
- **Tournament stats** (top scorer, goals/match, biggest win)
- **Format explanation card** — shows how the bracket works for each player count
- **3rd place match** — losers of semifinals compete for bronze
- **Fair bracket system**:
  - 4 players: direct semifinals
  - 5 players: play-in (2 random) → 4 in semis
  - 6 players: all play R1 → 3 winners + best loser advance
  - 7 players: 3 R1 matches + repechage → 4 in semis
  - 8 players: quarterfinals → semis

## 🛠️ Tech Stack

- [Next.js 16](https://nextjs.org/) (App Router + Turbopack)
- [React 19](https://react.dev/)
- [TypeScript](https://www.typescriptlang.org/)
- [Tailwind CSS 4](https://tailwindcss.com/)
- [Framer Motion](https://www.framer.com/motion/)
- [Howler.js](https://howlerjs.com/) (audio)
- [qrcode.react](https://github.com/zpao/qrcode.react)

## 🚀 Getting Started

```bash
# Clone
git clone https://github.com/patrick-git-bite/Tournament-Manager-Ea-FC.git
cd Tournament-Manager-Ea-FC

# Install
npm install

# Run dev server
npm run dev
```

Open http://localhost:3000 on your browser (admin panel).  
Scan the QR code with your phone to get the live spectator view.

> **Note:** Both devices must be on the same Wi-Fi network.

## 📱 How It Works

1. **Create a tournament** — pick 4–8 players, give them names
2. **Admin controls** — start legs, set scores, finish matches
3. **Spectators scan QR** — phone shows live bracket, scores, celebrations
4. **Data syncs via API** — admin localStorage → server file → phone fetches every 2s

## 📂 Project Structure

```
src/
├── app/
│   ├── page.tsx                    # Home (create/list tournaments)
│   ├── api/store/route.ts          # API for cross-device sync
│   └── tournament/[id]/
│       ├── page.tsx                # Public spectator view
│       └── admin/page.tsx          # Admin control panel
├── lib/
│   ├── store.ts                    # Data layer (localStorage + API sync)
│   ├── bracket-logic.ts            # Bracket generation & scoring
│   └── teams.ts                    # EA FC team search (crests)
public/
├── bg-trophy.png                   # Stadium background
├── goal-sound.mp3                  # Goal celebration music
├── champion-sound.mp3              # Champion celebration
├── crowd-ambient.mp3               # Crowd noise during matches
└── Gol.mp4                         # Narrator "GOOOL" audio
```

## 🤝 Contributing

Contributions are welcome! Feel free to open issues and submit PRs.

### Ideas for contribution:
- [ ] Group stage format (round-robin → knockout)
- [ ] Player avatars / photos
- [ ] Match history with detailed stats
- [ ] Penalty shootout UI (visual ball-by-ball)
- [ ] Custom themes / team colors
- [ ] PWA support (installable on phone)
- [ ] Database backend (Supabase/Firebase) for remote hosting
- [ ] Bracket visualization with SVG lines connecting matches
- [ ] Sound pack selector (different narrators)
- [ ] Multi-language support

### How to contribute:
1. Fork this repository
2. Create your feature branch (`git checkout -b feature/my-feature`)
3. Commit your changes (`git commit -m 'Add my feature'`)
4. Push to the branch (`git push origin feature/my-feature`)
5. Open a Pull Request

## 📄 License

MIT — use it, fork it, have fun with it.

---

Made with 🎮 for FIFA nights with friends.
