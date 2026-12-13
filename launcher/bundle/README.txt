Open File {{VERSION}}
==================

Learn and play chess offline. This folder includes the lessons, 48,000
puzzles, Stockfish 19 and the human-like opponent.

Start Open File
---------------

Extract the whole ZIP first. Keep the files together.

Windows    Double-click "Start Open File.exe" (x64).
macOS      Open "Start Open File.command" (Apple silicon or Intel).
Linux      Run ./start-open-file.sh in a terminal (x64 or Arm64).

If your computer blocks a launcher, leave its protections in place.
You can play in your browser instead.

    {{SITE_URL}}

The launcher opens a browser window. Its usual local address is

    http://localhost:{{PORT}}/

Keep the launcher open while you play. When you finish, press Ctrl+C
in that window or close it. Only this computer can reach the launcher.

Keep your progress
------------------

Open File saves progress in your browser, separately for each address.
To update, close the old launcher and start the new copy in the same
browser. If the launcher reports a different port, close the other
copy first and restart. Your usual profile uses the original port.

Before changing browsers, devices or addresses, export your progress
from Settings > Sync & data. Import the backup in the new browser.

Play without an internet connection
------------------------------------

In Settings, choose Engine for full Stockfish or Play for the human-like
opponent. Both load from this folder. Online games, sync and Lichess
features such as importing games require an internet connection.

Latest downloads
{{RELEASES_URL}}

Files and licences
------------------

app/                     The browser app, engine, lessons and puzzles
bin/                     Launchers used by the macOS and Linux scripts
licences/launcher.txt    Notices for the launchers

To host a copy yourself, serve app/ from the root of a site. Use
404.html for missing paths and application/wasm for .wasm files.

Open File uses the GNU General Public License, version 3 or later.
See app/licence.txt and app/notices.txt for licence terms and credits.

Source code
{{REPOSITORY_URL}}
