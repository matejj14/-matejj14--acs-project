/** Statistics view — renders game history and aggregated stats. */

import { GameRecord, getLevelDistribution } from '../storage/statistics.js';

let container: HTMLElement;
let resumeCallback: ((date: string) => void) | null = null;

/** Set the callback for resuming a partial game from stats view. */
export function setResumeCallback(cb: (date: string) => void): void {
  resumeCallback = cb;
}

export function init(containerEl: HTMLElement): void {
  container = containerEl;
}

/** Build the statistics page HTML. */
export function build(): void {
  // Remove old event listeners by replacing the innerHTML
  container.innerHTML = `
    <div class="stats-view">
      <div class="stats-header">
        <h2 class="stats-title">📊 Statistika iger</h2>
      </div>
      <div id="statsOverview"></div>
      <div id="levelDistribution" style="display:none;"></div>
      <h3 class="end-section-title">Zadnje igre</h3>
      <div id="gameHistory"></div>
      <div class="action-buttons" style="margin-top: var(--spacing-lg);">
        <button class="btn primary" id="backToGameBtn">← Nazaj na igro</button>
      </div>
    </div>
  `;

  // Bind the "Nazaj na igro" button properly
  const backBtn = document.getElementById('backToGameBtn');
  if (backBtn) {
    backBtn.addEventListener('click', () => {
      history.pushState(null, '', '#');
    });
  }
}

/** Render the stats overview. */
export function renderOverview(totalGames: number, avgPct: number, avgPoints: number): void {
  const overview = document.getElementById('statsOverview');
  if (!overview) return;

  overview.innerHTML = `
    <div class="end-stats-wide">
      <div class="stat-card">
        <div class="stat-value">${totalGames}</div>
        <div class="stat-label">Igranje iger</div>
      </div>
      <div class="stat-card">
        <div class="stat-value">${avgPct}%</div>
        <div class="stat-label">Povpr. dosežek</div>
      </div>
      <div class="stat-card">
        <div class="stat-value">${avgPoints}</div>
        <div class="stat-label">Povpr. točke</div>
      </div>
    </div>
  `;
}

/** Render level distribution bar chart. */
export function renderLevelDistribution(dist: Map<string, number>, totalGames: number): void {
  const container = document.getElementById('levelDistribution');
  if (!container) return;

  // Only show if there are enough games to be meaningful
  if (totalGames < 3) {
    container.style.display = 'none';
    return;
  }

  // Show all ranks even if 0% — sorted by threshold
  const rankOrder = ['Začetnik', 'Dober začetek', 'Napredovanje', 'Dobro', 'Solidno', 
                     'Lepo', 'Super', 'Neverjetno', 'Genialno', 'Čebelar'];

  let maxCount = 0;
  for (const [, c] of dist) {
    if (c > maxCount) maxCount = c;
  }

  let html = '<div class="level-distribution">';
  html += '<h4 class="level-dist-title">Porazdelitev ravni:</h4>';
  html += '<div class="level-bars">';

  for (const rankName of rankOrder) {
    const count = dist.get(rankName) ?? 0;
    if (totalGames > 0 && maxCount > 0) {
      const pct = Math.round((count / Math.max(maxCount, 1)) * 100);
      const displayPct = totalGames > 0 ? Math.round((count / totalGames) * 100) : 0;
      html += `
        <div class="level-bar-row">
          <span class="level-name">${rankName}</span>
          <div class="level-bar-track">
            <div class="level-bar-fill" style="width: ${pct}%;" title="${count}x (${displayPct}%)"></div>
          </div>
          <span class="level-count">${count}x</span>
        </div>
      `;
    }
  }

  html += '</div></div>';
  container.innerHTML = html;
  container.style.display = 'block';
}

/** Render the game history list. */
export function renderHistory(records: GameRecord[]): void {
  const historyEl = document.getElementById('gameHistory');
  if (!historyEl) return;

  historyEl.innerHTML = '';

  if (records.length === 0) {
    historyEl.innerHTML = '<p style="color: var(--color-hint); text-align: center;">Še ni zabeleženih iger.</p>';
  // Also render level distribution as empty state
  renderLevelDistribution(new Map(), 0);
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
    if (record.completed) {
      card.className = 'history-card history-card-completed';
    } else {
      card.className = 'history-card history-card-partial';
    }

    // Header with date and letters
    const header = document.createElement('div');
    header.className = 'history-card-header';
    
    let lettersHtml = '';
    if (record.lettersList && record.lettersList.length > 0) {
      lettersHtml = `<span class="history-letters">Črke: ${record.lettersList.join(', ')}</span>`;
    }

    header.innerHTML = `
      <span class="history-date">${dateStr} ${timeStr}</span>
      ${lettersHtml}
      ${record.completed ? '' : '<span class="history-partial-badge">Shranjeno</span>'}
    `;
    card.appendChild(header);

    // Stats row
    const statsRow = document.createElement('div');
    statsRow.className = 'history-card-stats';

    if (record.completed) {
      const pct = record.maxPossibleScore > 0 ? Math.round((record.score / record.maxPossibleScore) * 100) : 0;
      statsRow.innerHTML = `
        <span class="history-stat">${record.foundWords}/${record.totalWords} besed</span>
        <span class="history-stat">${pct}%</span>
        <span class="history-stat-score">${record.score} točk</span>
      `;
    } else {
      statsRow.innerHTML = `
        <span class="history-stat">${record.foundWords}/${record.totalWords} besed</span>
        <span class="history-stat-score">${record.score} / ${record.maxPossibleScore} točk</span>
      `;
    }

    card.appendChild(statsRow);

    // Progress bar for completed games
    if (record.completed && record.maxPossibleScore > 0) {
      const pct = Math.round((record.score / record.maxPossibleScore) * 100);
      const progressBar = document.createElement('div');
      progressBar.className = 'history-progress-bar';
      progressBar.innerHTML = `<div class="history-progress-fill" style="width: ${pct}%"></div>`;
      card.appendChild(progressBar);
    }

    // Resume button for partial games
    if (!record.completed && record.lettersList && record.lettersList.length > 0) {
      const resumeBtn = document.createElement('button');
      resumeBtn.className = 'btn btn-resume';
      resumeBtn.textContent = '▶ Nadaljuj z igranjem';
      resumeBtn.addEventListener('click', () => {
        if (resumeCallback) {
          resumeCallback(record.date);
        } else {
          // Fallback to direct navigation
          history.pushState(null, '', `#resume:${encodeURIComponent(record.date)}`);
        }
      });
      card.appendChild(resumeBtn);
    }

    historyEl.appendChild(card);
  }

  // Also render level distribution
  const dist = getLevelDistribution(records);
  renderLevelDistribution(dist, records.length);
}
