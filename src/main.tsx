import { StrictMode } from 'react';
import { preload } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router/dom';
import '@lichess-org/chessground/assets/chessground.base.css';
import '@lichess-org/chessground/assets/chessground.brown.css';
// The default piece set; every other set's stylesheet loads when it is chosen (pieceStyles.ts).
import '@/components/board/pieces/classic.css';
import '@/styles/global.css';
import { setupInstallListeners } from '@/app/pwa';
import { warmUpAudioLater } from '@/lib/audioWarmUp';
import { watchInputModality } from '@/lib/inputModality';
import { createAppRouter } from '@/app/routes';
import { applyColorScheme, applyPieceSet } from '@/app/theme';
import { useSettings } from '@/store/settings';
import { useProgress } from '@/store/progress';
import { isReturningLearner } from '@/features/home/seenVersion';
import dawn from '@/features/home/afterglow-light.webp';
import dusk from '@/features/home/afterglow-dark.webp';

// Capture the browser's install prompt before React mounts.
setupInstallListeners();
// The sound engine loads on the first tap or key press, not at start-up.
warmUpAudioLater(() => useSettings.getState().sounds);
// Focus rings follow the keyboard, not a script's focus after a click (global.css).
watchInputModality();
// Avoid a flash of the wrong theme.
applyColorScheme(useSettings.getState().colorScheme);
// The device's fonts that stand in for the app's until those arrive (fonts.css). Firefox starts no
// second font for a text while the first is on its way, so it has to have them before.
for (const font of [
  '800 1em "Big Shoulders Stand-in"',
  '400 1em "Albert Stand-in"',
  '700 1em "Albert Stand-in"',
]) {
  // A device without any of them has none to load, and says so by a rejection.
  document.fonts.load(font).catch(() => undefined);
}
// Start loading the first-visit illustration alongside the lazy Home route.
if (location.pathname === import.meta.env.BASE_URL && !isReturningLearner(useProgress.getState())) {
  const light =
    document.querySelector('meta[name="color-scheme"]')?.getAttribute('content') === 'light';
  preload(light ? dawn : dusk, { as: 'image', fetchPriority: 'high' });
}
// Start fetching the chosen piece set's stylesheet before the first board renders.
applyPieceSet(useSettings.getState().pieceSet);

const container = document.getElementById('root');
if (!container) throw new Error('Root element #root not found');

createRoot(container).render(
  <StrictMode>
    <RouterProvider router={createAppRouter()} />
  </StrictMode>,
);
