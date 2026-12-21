# open-file

Learn and play chess in your browser, offline

<picture>
  <source media="(prefers-reduced-motion: reduce) and (prefers-color-scheme: light)" srcset="docs/assets/cover-light-still.png">
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/assets/cover-dark-still.png">
  <source media="(prefers-color-scheme: light)" srcset="docs/assets/cover-light.svg">
  <img src="docs/assets/cover-dark.svg" width="100%" alt="Open File. An ivory rook faces a steel knight on a lakeside chessboard. Sunlight marks the open file.">
</picture>

## Start playing

[Open the chessboard](https://real-fruit-snacks.github.io/open-file/) or
[download the offline ZIP](https://github.com/Real-Fruit-Snacks/open-file/releases/latest)
for Windows, macOS or Linux. No account required.

- **Learn** with a coach who explains why a move works.
- **Practise** with 48,000 puzzles, opening repertoires and endgame drills.
- **Play** against Stockfish or Maia, share one board or join an online game.
- **Review** a game move by move and turn your mistakes into puzzles.

Your browser saves your progress on this device. Use Settings to export a
backup before clearing site data. Sync and online games are optional.

## Run from source

Use Node.js 22.22 or later. The first development run downloads the engines.

```sh
git clone https://github.com/Real-Fruit-Snacks/open-file.git
cd open-file
npm ci
npm run dev
```

## Guides

[Install and use Open File](docs/USAGE.md) · [Features](docs/FEATURES.md) · [Self-host](docs/DEPLOYMENT.md)

[Architecture](docs/ARCHITECTURE.md) · [Write a lesson](docs/CONTENT_GUIDE.md) · [Contribute](CONTRIBUTING.md)

[Discussions](https://github.com/Real-Fruit-Snacks/open-file/discussions) · [Issues](https://github.com/Real-Fruit-Snacks/open-file/issues)

## License

[GPL-3.0-or-later](LICENSE). See [third-party notices](THIRD_PARTY_NOTICES.md)
for AGPL components and the four noncommercial piece sets to remove from commercial forks.
