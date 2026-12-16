/** Statistics view — renders game history and aggregated stats. */

import { GameRecord } from '../storage/statistics.js';

let container: HTMLElement;

export function init(containerEl: HTMLElement): void {
  container = containerEl;
}

/** Build the statistics page HTML. */
export function build(): void {
  container.innerHTML = `
    <div class="stats-view">
      <div class="stats-header">
        <h2 class="stats-title">📊 Statistika iger</h2>
      </div>
      <div id="statsOverview"></div>
      <h3 class="end-section-title">Zadnje igre</h3>
      <div id="gameHistory"></div>
      <div class="action-buttons" style="margin-top: var(--spacing-lg);">
        <button class="action-button back-btn">← Nazaj na igro</button>
      </div>
    </div>
  `;

  const backBtn = container.querySelector('.back-btn') as HTMLButtonElement | null;
  backBtn?.addEventListener('click', () => {
    window.location.hash = 'game';
  });
}

/** Render the stats overview. */
export function renderOverview(totalGames: number, averageScore: number): void {
  const overview = document.getElementById('statsOverview');
  if (!overview) return;

  overview.innerHTML = `
    <div class="end-stats">
      <div class="stat-card">
        <div class="stat-value">${totalGames}</div>
        <div class="stat-label">Igranje iger</div>
      </div>
      <div class="stat-card">
        <div class="stat-value">${averageScore}</div>
        <div class="stat-label">Povprečne točke</div>
      </div>
    </div>
  `;
}

/** Render the game history list. */
export function renderHistory(records: GameRecord[]): void {
  const historyEl = document.getElementById('gameHistory');
  if (!historyEl) return;

  historyEl.innerHTML = '';

  if (records.length === 0) {
    historyEl.innerHTML = '<p style="color: var(--color-hint); text-align: center;">Še ni zabeleženih iger.</p>';
    return;
  }

  // Show last 20 games (most recent first)
  const displayRecords = records.slice().reverse();

  for (const record of displayRecords) {
    const date = new Date(record.date);
    const dateStr = date.toLocaleDateString('sl-SI', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
    const timeStr = date.toLocaleTimeString('sl-SI', {
      hour: '2-digit',
      minute: '2-digit',
    });

    const card = document.createElement('div');
    card.className = 'end-word-group';

    const header = document.createElement('div');
    header.className = 'end-word-group-header';
    header.textContent = `${dateStr} ${timeStr} — Črke: ${record.lettersCount}`;
    card.appendChild(header);

    const details = document.createElement('div');
    details.style.display = 'flex';
    details.style.justifyContent = 'space-between';
    details.style.alignItems = 'center';

    const leftInfo = document.createElement('span');
    leftInfo.textContent = `Najdenih: ${record.foundWords}/${record.totalWords}`;
    leftInfo.style.fontSize = '0.875rem';
    details.appendChild(leftInfo);

    const scoreInfo = document.createElement('span');
    scoreInfo.style.fontSize = '1.25rem';
    scoreInfo.style.fontWeight = '700';
    scoreInfo.style.color = 'var(--color-primary-dark)';
    scoreInfo.textContent = `${record.score}/${record.maxPossibleScore}`;
    details.appendChild(scoreInfo);

    card.appendChild(details);
    historyEl.appendChild(card);
  }
}
