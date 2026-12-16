(function(){const e=document.createElement("link").relList;if(e&&e.supports&&e.supports("modulepreload"))return;for(const s of document.querySelectorAll('link[rel="modulepreload"]'))o(s);new MutationObserver(s=>{for(const a of s)if(a.type==="childList")for(const r of a.addedNodes)r.tagName==="LINK"&&r.rel==="modulepreload"&&o(r)}).observe(document,{childList:!0,subtree:!0});function t(s){const a={};return s.integrity&&(a.integrity=s.integrity),s.referrerPolicy&&(a.referrerPolicy=s.referrerPolicy),s.crossOrigin==="use-credentials"?a.credentials="include":s.crossOrigin==="anonymous"?a.credentials="omit":a.credentials="same-origin",a}function o(s){if(s.ep)return;s.ep=!0;const a=t(s);fetch(s.href,a)}})();class b{words=[];wordSet=null;loaded=!1;source="cache";get isLoaded(){return this.loaded}get size(){return this.words.length}contains(e){if(!this.loaded)return!1;const t=e.toLowerCase();return this.wordSet===null&&(this.wordSet=new Set(this.words)),this.wordSet.has(t)}getAllWords(){return this.words}filter(e){return this.words.filter(e)}async loadFromText(e){const t=e.split(`
`);this.words=t.map(o=>o.trim().toLowerCase()).filter(o=>o.length>=4),this.wordSet=null,this.loaded=!0,this.source="remote"}saveToStorage(){try{localStorage.setItem("sb_words",JSON.stringify(this.words))}catch{}}static loadFromStorage(){try{const e=localStorage.getItem("sb_words");if(e)return JSON.parse(e)}catch{}return null}static async checkIndexedDbCached(){try{const o=(await b.openDb()).transaction("dictionary","readonly").objectStore("dictionary").count();return new Promise(s=>{o.onsuccess=()=>s(o.result>0),o.onerror=()=>s(!1)})}catch{return!1}}static async saveToIndexedDb(e){const s=(await b.openDb()).transaction("dictionary","readwrite").objectStore("dictionary");return new Promise((a,r)=>{const i=s.put(e,"all-words");i.onsuccess=()=>a(),i.onerror=()=>r(i.error)})}static async loadFromIndexedDb(){try{const t=(await b.openDb()).transaction("dictionary","readonly").objectStore("dictionary");return new Promise(o=>{const s=t.get("all-words");s.onsuccess=()=>o(s.result??null),s.onerror=()=>o(null)})}catch{return null}}static async openDb(){return new Promise((e,t)=>{const o=indexedDB.open("slovenian-bocma-dict",1);o.onupgradeneeded=()=>{const s=o.result;s.objectStoreNames.contains("dictionary")||s.createObjectStore("dictionary")},o.onsuccess=()=>e(o.result),o.onerror=()=>t(o.error)})}getStats(){const e=new Map,t=new Map;for(const o of this.words){e.set(o.length,(e.get(o.length)||0)+1);for(const s of new Set(o))t.set(s,(t.get(s)||0)+1)}return{totalWords:this.words.length,wordLengthDistribution:e,charFrequency:t}}}const ae=new Set(["a","e","i","o","u"]);function ie(n){const e=new Map;for(let r=0;r<n.length;r++){const i=n[r];if(i.length<4)continue;const l=new Set(i.toLowerCase());for(const d of l){const h=e.get(d);h?h.push(r):e.set(d,[r])}}const t=new Map;for(const[r,i]of e)t.set(r,i.length);const o=Array.from(t.entries()).sort((r,i)=>i[1]-r[1]).slice(0,30).map(([r])=>r);O(o);const s=6,a=300;for(const r of o){const i=e.get(r);if(!i||i.length<s*2)continue;const l=Math.min(5e3,i.length),d=ce(i,l),h=[];for(const g of d){const S=new Set(n[g].toLowerCase());S.size>=3&&S.size<=6&&h.push({wordIndex:g,charSet:S})}if(!(h.length<s))for(let g=0;g<a;g++){const S=O([...h]);let L=new Set(S[0].charSet),m=new Set(L);for(let u=1;u<S.length&&m.size<7;u++){const c=S[u];for(const w of c.charSet)m.has(w)||m.add(w)}if(m.size!==7)continue;let T=0;for(const u of m)ae.has(u)&&T++;if(T<2||T>3)continue;const k=[],V=new Set;for(const u of i){const c=n[u];if(c.length<7||V.has(c))continue;V.add(c);const w=new Set(c.toLowerCase());if(w.size===7&&w.has(r)&&M(m,w)&&(k.push(c),k.length>=500))break}let J=!1;const re=Math.min(k.length,500);for(let u=0;u<re;u++){const c=new Set(k[u].toLowerCase());if(c.size===7&&M(m,c)){J=!0;break}}if(!J)continue;const j=[],z=new Set;for(const u of k){const c=u.toLowerCase();z.has(c)||(z.add(c),j.push(c))}for(const u of i){const c=n[u].toLowerCase();if(!z.has(c)){const w=new Set(c);w.size>=3&&w.size<=6&&c.length>=4&&w.has(r)&&M(w,m)&&(z.add(c),j.push(c))}}const A=j.filter(u=>{const c=new Set(u.toLowerCase());return M(c,m)&&c.has(r)});if(A.length>=s&&A.filter(c=>new Set(c.toLowerCase()).size===7).length>=1)return{centerChar:r,letterSet:new Set(m),lettersList:Array.from(m).sort(),validWords:A,minWordLength:4,pangramBonus:7}}}throw new Error("Ni mogoče najti uganke z vsaj "+s+" besedami.")}function M(n,e){for(const t of n)if(!e.has(t))return!1;return!0}function O(n){const e=[...n];for(let t=e.length-1;t>0;t--){const o=Math.floor(Math.random()*(t+1));[e[t],e[o]]=[e[o],e[t]]}return e}function ce(n,e){const t=O([...n]);return t.slice(0,Math.min(e,t.length))}const de=4,le=7;class ue{dictionary;constructor(e){this.dictionary=e}validate(e,t){const o=e.trim().toLowerCase();if(o.length<de)return{word:o,valid:!1,points:null,isPangram:!1,errorMessage:"Prekratka! Najmanj 4 črke."};if(!new Set(o).has(t.centerChar))return{word:o,valid:!1,points:null,isPangram:!1,errorMessage:`Mora vsebovati črvo [${t.centerChar}]!`};if(!this.dictionary.has(o))return{word:o,valid:!1,points:null,isPangram:!1,errorMessage:"`"+e+"` ni v slovarju."};for(const d of o)if(!t.letterSet.has(d))return{word:o,valid:!1,points:null,isPangram:!1,errorMessage:"Neveljavna črva v besedi."};const i=new Set(o).size===t.letterSet.size&&o.length>=7;let l;return i?l=o.length+le:l=o.length===4?1:o.length,{word:o,valid:!0,points:l,isPangram:i,errorMessage:null}}}class fe{puzzle;foundWords;totalPoints=0;constructor(e){this.puzzle=e,this.foundWords=new Map}addFoundWord(e,t,o){return this.foundWords.has(e)?!1:(this.foundWords.set(e,{word:e,points:t,length:e.length,isPangram:o}),this.totalPoints+=t,!0)}get uniqueFoundCount(){return this.foundWords.size}get uniqueFoundLetters(){const e=new Set;for(const t of this.foundWords.keys())for(const o of new Set(t))this.puzzle.letterSet.has(o)&&e.add(o);return e.size}get pangramCount(){let e=0;for(const t of this.foundWords.values())t.isPangram&&e++;return e}groupByLength(){const e=new Map;for(const[t,o]of this.foundWords){const s=e.get(o.length)||[];s.push({word:t,points:o.points}),e.set(o.length,s)}for(const t of e.values())t.sort((o,s)=>o.word.localeCompare(s.word));return e}getPangrams(){const e=[];for(const[t,o]of this.foundWords)o.isPangram&&e.push({word:t,length:o.length});return e.sort((t,o)=>t.word.localeCompare(o.word))}maxPossibleScore(){let e=0;for(const t of this.puzzle.validWords)new Set(t).size===this.puzzle.letterSet.size&&t.length>=7?e+=t.length+this.puzzle.pangramBonus:t.length===4?e+=1:e+=t.length;return e}get progressPercentage(){const e=this.maxPossibleScore();return e===0?0:Math.round(this.totalPoints/e*100)}get progressRatio(){return{found:this.foundWords.size,total:this.puzzle.validWords.length}}}const x="slovenian-bocma-games";class B{static save(e){try{const t=this.loadHistory();t.push(e),t.length>100&&t.splice(0,t.length-100),localStorage.setItem(x,JSON.stringify(t))}catch{}}static loadHistory(e=20){try{const t=localStorage.getItem(x);return t?JSON.parse(t).slice(-e):[]}catch{return[]}}static getTotalGamesPlayed(){try{const e=localStorage.getItem(x);return e?JSON.parse(e).length:0}catch{return 0}}static getAverageScore(){try{const e=localStorage.getItem(x);if(!e)return 0;const t=JSON.parse(e);if(t.length===0)return 0;const o=t.reduce((s,a)=>s+a.score,0);return Math.round(o/t.length)}catch{return 0}}static clear(){try{localStorage.removeItem(x)}catch{}}}let Z,$,F,Q,X,W,v=null;function ge(n){Z=n,me()}function me(){Z.innerHTML=`
    <!-- Offline Banner -->
    <div class="offline-banner" id="offlineBanner">
      ⚠ Deluje brez povezave (predpomnjeno)
    </div>

    <!-- Loading Screen -->
    <div class="loading-screen" id="loadingScreen">
      <div class="loading-spinner"></div>
      <div class="loading-text">Nalaganje...</div>
    </div>

    <!-- Game Screen -->
    <div id="gameScreen" style="display: none;">
      <div class="game-header">
        <h1 class="game-title">Slovenska Bocma</h1>
        <p class="game-subtitle">Poišči čim več besed iz sedmih črk!</p>
      </div>

      <!-- Score Bar -->
      <div class="score-bar">
        <span class="score-label">Točke</span>
        <span class="score-value" id="scoreValue">0</span>
        <span class="score-progress" id="progressText"></span>
      </div>

      <!-- Progress Bar -->
      <div class="progress-bar-container">
        <div class="progress-bar-fill" id="progressFill"></div>
      </div>

      <!-- Honeycomb Letters -->
      <div class="honeycomb-container" id="honeycombContainer"></div>

      <!-- Current Word -->
      <div class="current-word-display">
        <span class="current-word" id="currentWordDisplay"></span>
      </div>

      <!-- Feedback -->
      <div class="feedback-area" id="feedbackArea"></div>

      <!-- Found Words -->
      <div class="found-words-container">
        <div class="found-words-header">
          Najdene besede (<span class="found-words-count" id="foundCount">0</span>)
        </div>
        <div class="found-words-list" id="foundWordsList"></div>
      </div>

      <!-- On-screen Keyboard -->
      <div class="keyboard-row" id="keyboardRow"></div>

      <!-- Action Buttons -->
      <div class="action-buttons">
        <button class="action-button" data-action="end-game">⏹ Končaj</button>
        <button class="action-button" data-action="stats">📊 Statistika</button>
        <button class="action-button primary" data-action="new-game">🔄 Nova uganka</button>
      </div>
    </div>

    <!-- End Screen -->
    <div class="end-screen" id="endScreen" style="display: none;">
      <div class="end-summary-header">
        <h2 class="end-summary-title">Konec igre</h2>
        <div class="end-score" id="endScore"></div>
      </div>

      <div class="end-stats">
        <div class="stat-card">
          <div class="stat-value" id="endFoundCount">0</div>
          <div class="stat-label">Najdene besede</div>
        </div>
        <div class="stat-card">
          <div class="stat-value" id="endPangramCount">0</div>
          <div class="stat-label">Pangrami</div>
        </div>
        <div class="stat-card">
          <div class="stat-value" id="endMaxWords">0</div>
          <div class="stat-label">Skupaj besed</div>
        </div>
        <div class="stat-card">
          <div class="stat-value" id="endMaxScore"></div>
          <div class="stat-label">Maks. točke</div>
        </div>
      </div>

      <h3 class="end-section-title">Besede po dolžini</h3>
      <div id="endWordGroups"></div>

      <div class="action-buttons" style="margin-top: var(--spacing-lg);">
        <button class="action-button" data-action2="stats">📊 Statistika</button>
        <button class="action-button primary" data-action2="new-game">🔄 Nova uganka</button>
      </div>
    </div>
  `,$=document.getElementById("honeycombContainer"),F=document.getElementById("currentWordDisplay"),document.getElementById("foundWordsList"),Q=document.getElementById("scoreValue"),X=document.getElementById("progressFill"),W=document.getElementById("feedbackArea"),window.__endScreenElements={score:document.getElementById("endScore"),foundCount:document.getElementById("endFoundCount"),pangramCount:document.getElementById("endPangramCount"),maxWords:document.getElementById("endMaxWords"),maxScore:document.getElementById("endMaxScore"),wordGroups:document.getElementById("endWordGroups")},document.addEventListener("click",n=>{const e=n.target,t=e.getAttribute("data-action"),o=e.getAttribute("data-action2");t==="new-game"&&v?.onNewGame?v.onNewGame():t==="stats"&&v?.onStats?v.onStats():t==="end-game"&&v?.onEndGame?v.onEndGame():o==="new-game"&&v?.onNewGame?v.onNewGame():o==="stats"&&v?.onStats&&v.onStats()})}function he(){const n=document.getElementById("loadingScreen"),e=document.getElementById("gameScreen"),t=document.getElementById("endScreen");n&&(n.style.display="flex"),e&&(e.style.display="none"),t&&(t.style.display="none")}function _(){const n=document.getElementById("loadingScreen"),e=document.getElementById("gameScreen"),t=document.getElementById("endScreen");n&&(n.style.display="none"),e&&(e.style.display="block"),t&&(t.style.display="none")}function pe(){const n=document.getElementById("loadingScreen"),e=document.getElementById("gameScreen"),t=document.getElementById("endScreen");n&&(n.style.display="none"),e&&(e.style.display="none"),t&&(t.style.display="block")}function ve(n){$.innerHTML="";const e=[{rowPct:0,colPct:1},{rowPct:0,colPct:2.5},{rowPct:0,colPct:4},{rowPct:1.5,colPct:.5},{rowPct:1.5,colPct:2},{rowPct:1.5,colPct:3.5},{rowPct:3,colPct:1},{rowPct:3,colPct:2.5},{rowPct:3,colPct:4}];for(let t=0;t<n.letterSet.size&&t<e.length;t++){const o=n.lettersList[t],s=o===n.centerChar,a=document.createElement("button");a.className="key-button"+(s?" center-key":""),a.textContent=o,a.setAttribute("data-letter",o),a.setAttribute("aria-label",`Črka ${o}${s?" — obvezna črka":""}`);const r=e[t];r&&(a.style.top=`${r.rowPct/4*100}%`,a.style.left=`${r.colPct/5*80}%`),a.style.position="absolute",a.style.transform="translate(-50%, -50%)",a.addEventListener("click",()=>{v?.onLetterClick&&v.onLetterClick(o)}),$.appendChild(a)}}function P(n){n.length>0?F.innerHTML=`<span class="current-word">${be(n)}</span>`:F.innerHTML='<span class="current-word-placeholder">Vnesi besedo...</span>'}function ee(n,e){if(Q.textContent=String(n),e){const t=document.getElementById("progressText");t&&(t.textContent=`${e.found}/${e.total}`)}}function te(n){X.style.width=`${Math.min(100,Math.max(0,n))}%`}function N(n,e){W.innerHTML=`<span class="feedback-message ${e} fade-in">${n}</span>`,setTimeout(()=>{const t=W.querySelector(".feedback-message");t&&(t.style.opacity="0",t.style.transition="opacity 0.3s ease",setTimeout(()=>{t.parentNode&&(W.innerHTML="")},300))},1800)}function we(){W.innerHTML=""}function ye(n,e,t,o){const s=window.__endScreenElements;if(!s)return;const a=Array.from(e.values()).filter(i=>i.isPangram).length;s.score.textContent=String(n),s.foundCount.textContent=String(e.size),s.pangramCount.textContent=String(a),s.maxWords.textContent=String(t),s.maxScore.textContent=String(o);const r=new Map;for(const[i,l]of e){const d=r.get(l.length)||[];d.push({word:i,pangram:l.isPangram}),r.set(l.length,d)}s.wordGroups.innerHTML="";for(const i of Array.from(r.keys()).sort()){const l=r.get(i);l.sort((S,L)=>S.word.localeCompare(L.word));const d=document.createElement("div");d.className="end-word-group";const h=document.createElement("div");h.className="end-word-group-header",h.textContent=`${l[0].word.length} črke — ${l.length} besed`,d.appendChild(h);const g=document.createElement("div");g.className="end-word-list";for(const{word:S,pangram:L}of l){const m=document.createElement("span");m.className="end-word-chip"+(L?" pangram":""),m.textContent=S+(L?" ★":""),g.appendChild(m)}d.appendChild(g),s.wordGroups.appendChild(d)}}function H(n){const e=document.getElementById("offlineBanner");e&&(n?e.classList.add("visible"):e.classList.remove("visible"))}function Se(n){v=n}function be(n){const e=document.createElement("div");return e.textContent=n,e.innerHTML}let D;function Ce(n){D=n}function Pe(){D.innerHTML=`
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
  `,D.querySelector(".back-btn")?.addEventListener("click",()=>{window.location.hash="game"})}function Le(n,e){const t=document.getElementById("statsOverview");t&&(t.innerHTML=`
    <div class="end-stats">
      <div class="stat-card">
        <div class="stat-value">${n}</div>
        <div class="stat-label">Igranje iger</div>
      </div>
      <div class="stat-card">
        <div class="stat-value">${e}</div>
        <div class="stat-label">Povprečne točke</div>
      </div>
    </div>
  `)}function Ee(n){const e=document.getElementById("gameHistory");if(!e)return;if(e.innerHTML="",n.length===0){e.innerHTML='<p style="color: var(--color-hint); text-align: center;">Še ni zabeleženih iger.</p>';return}const t=n.slice().reverse();for(const o of t){const s=new Date(o.date),a=s.toLocaleDateString("sl-SI",{day:"numeric",month:"short",year:"numeric"}),r=s.toLocaleTimeString("sl-SI",{hour:"2-digit",minute:"2-digit"}),i=document.createElement("div");i.className="end-word-group";const l=document.createElement("div");l.className="end-word-group-header",l.textContent=`${a} ${r} — Črke: ${o.lettersCount}`,i.appendChild(l);const d=document.createElement("div");d.style.display="flex",d.style.justifyContent="space-between",d.style.alignItems="center";const h=document.createElement("span");h.textContent=`Najdenih: ${o.foundWords}/${o.totalWords}`,h.style.fontSize="0.875rem",d.appendChild(h);const g=document.createElement("span");g.style.fontSize="1.25rem",g.style.fontWeight="700",g.style.color="var(--color-primary-dark)",g.textContent=`${o.score}/${o.maxPossibleScore}`,d.appendChild(g),i.appendChild(d),e.appendChild(i)}}const K="toast-container";function I(n){const e=ke(),t=document.createElement("div");t.className=`toast ${n.type||"info"}`,t.textContent=n.message,e.appendChild(t);const o=n.duration||2500;setTimeout(()=>{t.parentNode&&t.remove()},o)}function ke(){let n=document.querySelector("."+K);return n||(n=document.createElement("div"),n.className=K,document.body.appendChild(n)),n}let C=new b,y=null,p=null,G=null,f="",E=!1,R=!1;async function xe(){he();const n=await b.loadFromIndexedDb();if(n&&n.length>8e4)return C=new b,await C.loadFromText(n.join(`
`)),I({message:"Slovar nalagan iz predpomnilnika ✓",type:"success"}),!0;const e=b.loadFromStorage();if(e&&e.length>0)return C=new b,await C.loadFromText(e.join(`
`)),I({message:"Slovar nalagan iz predpomnilnika ✓",type:"success"}),!0;try{const t=await fetch("./data/slovar.txt");if(!t.ok)throw new Error("Network error loading dictionary");const o=await t.text();await C.loadFromText(o);try{const s=C.getAllWords();await b.saveToIndexedDb(s),I({message:"Slovar nalagan in predpomnilnik ✓",type:"success"})}catch{try{C.saveToStorage(),I({message:"Slovar shranjen v predpomnilnik (omejeno)",type:"info"})}catch{}}return!0}catch(t){return console.error("Failed to load dictionary:",t),I({message:"Napaka pri nalaganju slovarja!",type:"error"}),_(),!1}}function q(){const n=C.getAllWords();y=ie(n),G=new ue(new Set(n)),p=new fe(y),f="",E=!0,R=!1,H(!1),_(),ve(y),P(""),ee(0,{found:0,total:y.validWords.length}),te(0),we()}function ne(){if(!E||!y||!G)return;const n=f.trim();if(n.length===0)return;if(p.foundWords.has(n.toLowerCase())){N("To besedo si že našel!","error"),f="",P(f);return}const e=G.validate(n,y);if(!e.valid){N(e.errorMessage,"error"),f="",P(f);return}p.addFoundWord(e.word,e.points,e.isPangram);const t=p.progressPercentage;if(e.isPangram)N(`★ PANGRAM! "${n}" — ${e.points} točk (+7 bonus)!`,"pangram");else{const s=e.word.length===4?"točka":"točk";N(`✓ "${n}" — ${e.points} ${s}`,"success")}f="",P(f),ee(p.totalPoints,p.progressRatio),te(t)}function oe(){f.length>0&&(f=f.slice(0,-1),P(f))}function Ie(n){E&&(f+=n.toLowerCase(),P(f))}function We(){if(!y||!p)return;E=!1,R=!0;const n={date:new Date().toISOString(),puzzleCenter:y.centerChar,lettersCount:y.letterSet.size,foundWords:p.uniqueFoundCount,totalWords:y.validWords.length,score:p.totalPoints,maxPossibleScore:p.maxPossibleScore(),pangramsFound:p.pangramCount};B.save(n),ye(p.totalPoints,p.foundWords,y.validWords.length,p.maxPossibleScore()),pe()}function se(){const n=B.getTotalGamesPlayed(),e=B.getAverageScore();Pe(),Le(n,e),Ee(B.loadHistory(20))}function ze(n){if(!E||R)return;const e=n.key;if(e==="Enter"){n.preventDefault(),ne();return}if(e==="Backspace"){n.preventDefault(),oe();return}if(e==="Escape"){f="",P(f);return}e.length===1&&/^[a-zčšž]$/.test(e.toLowerCase())&&(f+=e.toLowerCase(),P(f))}function Me(){function n(){const e=navigator.onLine;!e&&C.isLoaded?H(!0):e&&H(!1)}window.addEventListener("online",n),window.addEventListener("offline",n)}function U(){window.location.hash==="#stats"?se():(!E&&!y&&q(),_())}async function Y(){const n=document.getElementById("app");if(!n){console.error("#app element not found!");return}ge(n),Ce(n),Se({onLetterClick:Ie,onSubmit:ne,onDelete:oe,onNewGame:q,onEndGame:We,onStats:se}),document.addEventListener("keydown",ze),Me(),window.addEventListener("hashchange",U),await xe()?(q(),U()):n.innerHTML=`
      <div style="text-align: center; padding: var(--spacing-xl);">
        <h2>Napaka</h2>
        <p>Ni mogoče naložiti slovarja. Preveri svojo internetno povezavo in osveži stran.</p>
        <button onclick="location.reload()" style="margin-top: var(--spacing-lg); padding: var(--spacing-sm) var(--spacing-lg); border-radius: var(--radius-md); border: 2px solid var(--color-border); background: var(--color-surface); font-size: 1rem; cursor: pointer;">
          Osveži stran
        </button>
      </div>
    `}document.readyState==="loading"?document.addEventListener("DOMContentLoaded",Y):Y();
