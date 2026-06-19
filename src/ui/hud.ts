import type { HudSnapshot } from '../game/events';

const dispatch = (name: string) => window.dispatchEvent(new CustomEvent(name));
const bestScoreKey = 'signal-run:best-score';

const readBestScore = (): number => Number(window.localStorage.getItem(bestScoreKey) ?? 0);

const writeBestScore = (score: number): void => {
  window.localStorage.setItem(bestScoreKey, String(score));
};

export const bindHud = (): void => {
  const score = document.querySelector<HTMLElement>('#score');
  const wave = document.querySelector<HTMLElement>('#wave');
  const bestScore = document.querySelector<HTMLElement>('#best-score');
  const charge = document.querySelector<HTMLSpanElement>('#charge-meter');
  const overlay = document.querySelector<HTMLDivElement>('#overlay');
  const overlayTitle = overlay?.querySelector<HTMLHeadingElement>('h1');
  const overlayBody = overlay?.querySelector<HTMLParagraphElement>('p:last-of-type');
  const startButton = document.querySelector<HTMLButtonElement>('#start-button');
  const pauseButton = document.querySelector<HTMLButtonElement>('#pause-button');
  let best = readBestScore();
  let lastPhase: HudSnapshot['phase'] = 'menu';

  if (bestScore) bestScore.textContent = String(best);

  startButton?.addEventListener('click', () => {
    overlay?.classList.remove('is-visible');
    startButton.textContent = 'Restart';
    dispatch('signal-run:start');
  });

  pauseButton?.addEventListener('click', () => dispatch('signal-run:pause'));

  window.addEventListener('signal-run:hud', (event) => {
    const detail = (event as CustomEvent<HudSnapshot>).detail;
    const isNewRecord = detail.phase === 'lost' && lastPhase !== 'lost' && detail.score > best;
    if (score) score.textContent = String(detail.score);
    if (wave) wave.textContent = String(detail.wave);
    if (isNewRecord) {
      best = detail.score;
      writeBestScore(best);
    }
    if (bestScore) bestScore.textContent = String(best);
    if (charge) charge.style.width = `${Math.round(detail.charge * 100)}%`;
    document.body.classList.toggle('is-dashing', detail.dashInvulnerable > 0);
    if (pauseButton) {
      pauseButton.textContent = detail.phase === 'paused' ? 'Resume' : 'Pause';
      pauseButton.setAttribute('aria-pressed', String(detail.phase === 'paused'));
    }

    if (!overlay || !overlayTitle || !overlayBody || !startButton) return;

    if (detail.phase === 'paused') {
      overlayTitle.textContent = 'Paused';
      overlayBody.textContent = detail.message;
      startButton.textContent = 'Restart';
      overlay.classList.add('is-visible');
      lastPhase = detail.phase;
      return;
    }

    if (detail.phase === 'lost') {
      overlayTitle.textContent = isNewRecord ? `New best: ${detail.score}` : `Signal lost at ${detail.score}`;
      overlayBody.textContent = isNewRecord
        ? 'Clean run. The route is recorded; now make the next one uglier for the seekers.'
        : 'The seekers caught the carrier. Reset the route and push the wave higher.';
      startButton.textContent = 'Run again';
      overlay.classList.add('is-visible');
      lastPhase = detail.phase;
      return;
    }

    if (detail.phase === 'playing') overlay.classList.remove('is-visible');
    lastPhase = detail.phase;
  });
};
