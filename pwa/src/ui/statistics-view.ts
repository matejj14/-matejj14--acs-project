/** Statistics view — renders game history and aggregated stats. */

import { GameRecord, getLevelDistribution } from '../storage/statistics.js';

let container: HTMLElement;
let onBackToGame: (() => void) | null = null;
let continueCallback: ((record: GameRecord) => void) | null = null;

/** Set the callback for navigating back to the game. */
export function setOnBackToGame(cb: () => void): void {
  onBackToGame = cb;
}

/** Set the callback for resuming a partial game from stats view (deprecated — use setContinueCallback instead). */
export function setResumeCallback(_cb: (date: string) => void): void {
  // Kept for backward compatibility — now unified with continueCallback
}

/** Set the callback for continuing a completed game from stats view. */
export function setContinueCallback(cb: (record: GameRecord) => void): void {
  continueCallback = cb;
}

/** Initialize the statistics view. Call once before using other methods. */
export function init(containerEl: HTMLElement): void {
  container = containerEl;
}

/** Build the statistics page HTML. */
export function build(): void {
  // Remove old event listeners by replacing the innerHTML
  container.innerHTML = `
    <div class="stats-view">
      <div class="stats-header">
        <h2 class="stats-title">Statistics</h2>
      </div>
      <div id="statsOverview"></div>
      <div id="levelDistribution" style="display:none;"></div>
      <div id="longestWordsSection" style="display:none;"></div>
      <div class="action-buttons" style="margin-top: var(--spacing-lg);">
        <button class="btn primary" id="backToGameBtn">Nazaj na igro</button>
      </div>
      <h3 class="end-section-title">Zadnje igre</h3>
      <div id="gameHistory"></div>
      <div class="action-buttons" style="margin-top: var(--spacing-lg);">
        <button class="btn primary" id="backToGameBtn2">Nazaj na igro</button>
      </div>
    </div>
  `;

  // Bind the "Nazaj na igro" button properly (use first one)
  const backBtn = document.getElementById('backToGameBtn');
  if (backBtn) {
    backBtn.addEventListener('click', () => {
      if (onBackToGame) {
        onBackToGame();
      }
    });
  }
}

/** Render the stats overview. */
export function renderOverview(totalGames: number, avgWordsPct: number, avgProgressPct: number, totalPangrams?: number): void {
  const overview = document.getElementById('statsOverview');
  if (!overview) return;

  const pangramCount = totalPangrams ?? 0;
  overview.innerHTML = `
    <div class="end-stats-wide">
      <div class="stat-card">
        <div class="stat-value">${totalGames}</div>
        <div class="stat-label">Igrane igre</div>
      </div>
      <div class="stat-card">
        <div class="stat-value">${avgWordsPct}%</div>
        <div class="stat-label">Povpr. besed</div>
      </div>
      <div class="stat-card">
        <div class="stat-value">${avgProgressPct}%</div>
        <div class="stat-label">Povpr. točk</div>
      </div>
      <div class="stat-card">
        <div class="stat-value">${pangramCount}</div>
        <div class="stat-label">Najdeni pangrami</div>
      </div>
    </div>
  `;
}

/** Render level distribution bar chart — shows ALL levels, even those with 0%. */
export function renderLevelDistribution(dist: Map<string, number>): void {
  const containerEl = document.getElementById('levelDistribution');
  if (!containerEl) return;

  // Show all ranks — sorted by threshold order
  const rankOrder = ['Začetnik', 'Dober začetek', 'Napredovanje', 'Dobro', 'Solidno',
                     'Lepo', 'Super', 'Neverjetno', 'Genialno', 'Čebelar'];

  let maxPercent = 0;
  for (const [, p] of dist) {
    if (p > maxPercent) maxPercent = p;
  }

  let html = '<div class="level-distribution">';
  html += '<h4 class="level-dist-title">Porazdelitev ravni:</h4>';
  html += '<div class="level-bars">';

  for (const rankName of rankOrder) {
    const pct = dist.get(rankName) ?? 0;
    // Scale the bar relative to the max percentage shown
    const barWidth = maxPercent > 0 ? Math.round((pct / maxPercent) * 100) : 0;
    html += '<div class="level-bar-row">';
    html += `<span class="level-name">${rankName}</span>`;
    html += '<div class="level-bar-track">';
    html += `<div class="level-bar-fill" style="width: ${barWidth}%;" title="${pct}%"></div>`;
    html += '</div>';
    html += `<span class="level-count">${pct}%</span>`;
    html += '</div>';
  }

  html += '</div></div>';
  containerEl.innerHTML = html;
  containerEl.style.display = 'block';
}

/** Render the game history list. */
export function renderHistory(records: GameRecord[]): void {
  const historyEl = document.getElementById('gameHistory');
  if (!historyEl) return;

  historyEl.innerHTML = '';

  if (records.length === 0) {
    historyEl.innerHTML = '<p style="color: var(--color-hint); text-align: center;">Še ni zabeleženih iger.</p>';
    // Show level distribution as empty state
    renderLevelDistribution(new Map());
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

    const headerHTML = `
      <span class="history-date">${dateStr} ${timeStr}</span>
      ${lettersHtml}
      ${record.completed ? '' : '<span class="history-partial-badge">Shranjeno</span>'}
    `;
    header.innerHTML = headerHTML;
    card.appendChild(header);

    // Stats row
    const statsRow = document.createElement('div');
    statsRow.className = 'history-card-stats';

    if (record.completed) {
      const wordsPct = record.totalWords > 0 ? Math.round((record.foundWords / record.totalWords) * 100) : 0;
      // Older records without hintsUsed are treated as zero hints.
      const hints = record.hintsUsed ?? 0;
      statsRow.innerHTML = `
        <span class="history-stat">${wordsPct}% (${record.foundWords}/${record.totalWords} besed)</span>
        <span class="history-stat-score">${record.score}/${record.maxPossibleScore} točk</span>
        <span class="history-stat-hints" title="Uporabljeni namigi">💡 ${hints} namigov</span>
      `;
    } else {
      const wordsPct = record.totalWords > 0 ? Math.round((record.foundWords / record.totalWords) * 100) : 0;
      // Older records without hintsUsed are treated as zero hints.
      const hints = record.hintsUsed ?? 0;
      statsRow.innerHTML = `
        <span class="history-stat">${wordsPct}% (${record.foundWords}/${record.totalWords} besed)</span>
        <span class="history-stat-score">${record.score}/${record.maxPossibleScore} točk</span>
        <span class="history-stat-hints" title="Uporabljeni namigi">💡 ${hints} namigov</span>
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

    // Continue/Resume button for all games
    const continueBtn = document.createElement('button');
    continueBtn.className = 'btn btn-resume';
    if (record.completed) {
      continueBtn.textContent = '▶ Nadaljuj z igro';
    } else {
      continueBtn.textContent = '▶ Nadaljuj z igranjem';
    }
    continueBtn.addEventListener('click', () => {
      if (continueCallback) {
        continueCallback(record);
      }
    });
    card.appendChild(continueBtn);

    historyEl.appendChild(card);
  }

  // Also render level distribution
  const dist = getLevelDistribution(records);
  renderLevelDistribution(dist);
}

/** Render the top 10 longest words list. */
export function renderLongestWords(words: Array<{ word: string; length: number }>): void {
  const sectionEl = document.getElementById('longestWordsSection');
  if (!sectionEl) return;

  if (words.length === 0) {
    sectionEl.innerHTML = '';
    sectionEl.style.display = 'none';
    return;
  }

  let html = '<div class="longest-words-list">';
  html += '<h4 class="level-dist-title">Najdaljše besede:</h4>';

  // Position-based icons
  const medals = ['🥇', '🥈', '🥉'];

  for (let i = 0; i < words.length; i++) {
    const word = words[i];
    const medal = i < 3 ? medals[i] : `${i + 1}.`;
    html += `<div class="longest-word-row">`;
    html += `<span class="longest-word-rank">${medal}</span>`;
    html += `<span class="longest-word-name">${word.word}</span>`;
    html += `<span class="longest-word-length">${word.length} črke</span>`;
    html += `</div>`;
  }

  html += '</div>';
  sectionEl.innerHTML = html;
  sectionEl.style.display = 'block';
}
