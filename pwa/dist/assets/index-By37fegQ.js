(function(){const e=document.createElement("link").relList;if(e&&e.supports&&e.supports("modulepreload"))return;for(const s of document.querySelectorAll('link[rel="modulepreload"]'))o(s);new MutationObserver(s=>{for(const i of s)if(i.type==="childList")for(const a of i.addedNodes)a.tagName==="LINK"&&a.rel==="modulepreload"&&o(a)}).observe(document,{childList:!0,subtree:!0});function t(s){const i={};return s.integrity&&(i.integrity=s.integrity),s.referrerPolicy&&(i.referrerPolicy=s.referrerPolicy),s.crossOrigin==="use-credentials"?i.credentials="include":s.crossOrigin==="anonymous"?i.credentials="omit":i.credentials="same-origin",i}function o(s){if(s.ep)return;s.ep=!0;const i=t(s);fetch(s.href,i)}})();class S{words=[];wordSet=null;loaded=!1;source="cache";get isLoaded(){return this.loaded}get size(){return this.words.length}contains(e){if(!this.loaded)return!1;const t=e.toLowerCase();return this.wordSet===null&&(this.wordSet=new Set(this.words)),this.wordSet.has(t)}getAllWords(){return this.words}filter(e){return this.words.filter(e)}async loadFromText(e){const t=e.split(`
`);this.words=t.map(o=>o.trim().toLowerCase()).filter(o=>o.length>=4),this.wordSet=null,this.loaded=!0,this.source="remote"}saveToStorage(){try{localStorage.setItem("sb_words",JSON.stringify(this.words))}catch{}}static loadFromStorage(){try{const e=localStorage.getItem("sb_words");if(e)return JSON.parse(e)}catch{}return null}static async checkIndexedDbCached(){try{const o=(await S.openDb()).transaction("dictionary","readonly").objectStore("dictionary").count();return new Promise(s=>{o.onsuccess=()=>s(o.result>0),o.onerror=()=>s(!1)})}catch{return!1}}static async saveToIndexedDb(e){const s=(await S.openDb()).transaction("dictionary","readwrite").objectStore("dictionary");return new Promise((i,a)=>{const r=s.put(e,"all-words");r.onsuccess=()=>i(),r.onerror=()=>a(r.error)})}static async loadFromIndexedDb(){try{const t=(await S.openDb()).transaction("dictionary","readonly").objectStore("dictionary");return new Promise(o=>{const s=t.get("all-words");s.onsuccess=()=>o(s.result??null),s.onerror=()=>o(null)})}catch{return null}}static async openDb(){return new Promise((e,t)=>{const o=indexedDB.open("slovenian-bocma-dict",1);o.onupgradeneeded=()=>{const s=o.result;s.objectStoreNames.contains("dictionary")||s.createObjectStore("dictionary")},o.onsuccess=()=>e(o.result),o.onerror=()=>t(o.error)})}getStats(){const e=new Map,t=new Map;for(const o of this.words){e.set(o.length,(e.get(o.length)||0)+1);for(const s of new Set(o))t.set(s,(t.get(s)||0)+1)}return{totalWords:this.words.length,wordLengthDistribution:e,charFrequency:t}}}const ce=new Set(["a","e","i","o","u"]);function le(n){const e=new Map;for(let a=0;a<n.length;a++){const r=n[a];if(r.length<4)continue;const d=new Set(r.toLowerCase());for(const c of d){const m=e.get(c);m?m.push(a):e.set(c,[a])}}const t=new Map;for(const[a,r]of e)t.set(a,r.length);const o=Array.from(t.entries()).sort((a,r)=>r[1]-a[1]).slice(0,30).map(([a])=>a);O(o);const s=6,i=300;for(const a of o){const r=e.get(a);if(!r||r.length<s*2)continue;const d=Math.min(5e3,r.length),c=de(r,d),m=[];for(const g of c){const L=new Set(n[g].toLowerCase());L.size>=3&&L.size<=6&&m.push({wordIndex:g,charSet:L})}if(!(m.length<s))for(let g=0;g<i;g++){const L=O([...m]);let ae=new Set(L[0].charSet),w=new Set(ae);for(let u=1;u<L.length&&w.size<7;u++){const l=L[u];for(const v of l.charSet)w.has(v)||w.add(v)}if(w.size!==7)continue;let j=0;for(const u of w)ce.has(u)&&j++;if(j<2||j>3)continue;const P=[],V=new Set;for(const u of r){const l=n[u];if(l.length<7||V.has(l))continue;V.add(l);const v=new Set(l.toLowerCase());if(v.size===7&&v.has(a)&&I(w,v)&&(P.push(l),P.length>=500))break}let J=!1;const ie=Math.min(P.length,500);for(let u=0;u<ie;u++){const l=new Set(P[u].toLowerCase());if(l.size===7&&I(w,l)){J=!0;break}}if(!J)continue;const A=[],M=new Set;for(const u of P){const l=u.toLowerCase();M.has(l)||(M.add(l),A.push(l))}for(const u of r){const l=n[u].toLowerCase();if(!M.has(l)){const v=new Set(l);v.size>=3&&v.size<=6&&l.length>=4&&v.has(a)&&I(v,w)&&(M.add(l),A.push(l))}}const B=A.filter(u=>{const l=new Set(u.toLowerCase());return I(l,w)&&l.has(a)});if(B.length>=s&&B.filter(l=>new Set(l.toLowerCase()).size===7).length>=1)return{centerChar:a,letterSet:new Set(w),lettersList:Array.from(w).sort(),validWords:B,minWordLength:4,pangramBonus:7}}}throw new Error("Ni mogoče najti uganke z vsaj "+s+" besedami.")}function I(n,e){for(const t of n)if(!e.has(t))return!1;return!0}function O(n){const e=[...n];for(let t=e.length-1;t>0;t--){const o=Math.floor(Math.random()*(t+1));[e[t],e[o]]=[e[o],e[t]]}return e}function de(n,e){const t=O([...n]);return t.slice(0,Math.min(e,t.length))}const ue=4,fe=7;class ge{dictionary;constructor(e){this.dictionary=e}validate(e,t){const o=e.trim().toLowerCase();if(o.length<ue)return{word:o,valid:!1,points:null,isPangram:!1,errorMessage:"Prekratka! Najmanj 4 črke."};if(!new Set(o).has(t.centerChar))return{word:o,valid:!1,points:null,isPangram:!1,errorMessage:`Mora vsebovati črvo [${t.centerChar}]!`};if(!this.dictionary.has(o))return{word:o,valid:!1,points:null,isPangram:!1,errorMessage:"`"+e+"` ni v slovarju."};for(const c of o)if(!t.letterSet.has(c))return{word:o,valid:!1,points:null,isPangram:!1,errorMessage:"Neveljavna črva v besedi."};const r=new Set(o).size===t.letterSet.size&&o.length>=7;let d;return r?d=o.length+fe:d=o.length===4?1:o.length,{word:o,valid:!0,points:d,isPangram:r,errorMessage:null}}}class me{puzzle;foundWords;totalPoints=0;constructor(e){this.puzzle=e,this.foundWords=new Map}addFoundWord(e,t,o){return this.foundWords.has(e)?!1:(this.foundWords.set(e,{word:e,points:t,length:e.length,isPangram:o}),this.totalPoints+=t,!0)}get uniqueFoundCount(){return this.foundWords.size}get uniqueFoundLetters(){const e=new Set;for(const t of this.foundWords.keys())for(const o of new Set(t))this.puzzle.letterSet.has(o)&&e.add(o);return e.size}get pangramCount(){let e=0;for(const t of this.foundWords.values())t.isPangram&&e++;return e}groupByLength(){const e=new Map;for(const[t,o]of this.foundWords){const s=e.get(o.length)||[];s.push({word:t,points:o.points}),e.set(o.length,s)}for(const t of e.values())t.sort((o,s)=>o.word.localeCompare(s.word));return e}getPangrams(){const e=[];for(const[t,o]of this.foundWords)o.isPangram&&e.push({word:t,length:o.length});return e.sort((t,o)=>t.word.localeCompare(o.word))}maxPossibleScore(){let e=0;for(const t of this.puzzle.validWords)new Set(t).size===this.puzzle.letterSet.size&&t.length>=7?e+=t.length+this.puzzle.pangramBonus:t.length===4?e+=1:e+=t.length;return e}get progressPercentage(){const e=this.maxPossibleScore();return e===0?0:Math.round(this.totalPoints/e*100)}get progressRatio(){return{found:this.foundWords.size,total:this.puzzle.validWords.length}}}const z="slovenian-bocma-games";class T{static save(e){try{const t=this.loadHistory();t.push(e),t.length>100&&t.splice(0,t.length-100),localStorage.setItem(z,JSON.stringify(t))}catch{}}static loadHistory(e=20){try{const t=localStorage.getItem(z);return t?JSON.parse(t).slice(-e):[]}catch{return[]}}static getTotalGamesPlayed(){try{const e=localStorage.getItem(z);return e?JSON.parse(e).length:0}catch{return 0}}static getAverageScore(){try{const e=localStorage.getItem(z);if(!e)return 0;const t=JSON.parse(e);if(t.length===0)return 0;const o=t.reduce((s,i)=>s+i.score,0);return Math.round(o/t.length)}catch{return 0}}static clear(){try{localStorage.removeItem(z)}catch{}}}let Z,H,Q,$,X,ee,E,p=null;function he(n){Z=n,pe()}function pe(){Z.innerHTML=`
    <div class="offline-banner" id="offlineBanner">⚠ Deluje brez povezave</div>

    <!-- Loading Screen -->
    <div class="loading-screen" id="loadingScreen" style="display:none;">
      <div class="loading-spinner"></div>
      <div class="loading-text">Nalaganje...</div>
    </div>

    <!-- LEFT + RIGHT SPLIT GAME SCREEN -->
    <div id="gameScreen">
      <div class="game-panel-left">
        <h1 class="game-title">Slovenian Spelling Bee</h1>

        <!-- Honeycomb: 7 letters in tight cluster centered under title -->
        <div class="honeycomb-wrapper" id="honeycombContainer"></div>

        <!-- Input box (shows current word) -->
        <div class="input-box" id="currentWordDisplay">
          <span class="placeholder">Vnesi besedo...</span>
        </div>

        <!-- Feedback message -->
        <div class="feedback-area" id="feedbackArea"></div>
      </div>

      <div class="game-panel-right">
        <div class="score-header">
          <span class="score-label">Točke</span>
          <span class="score-value" id="scoreValue">0</span>
          <span class="score-progress" id="progressText"></span>
        </div>

        <div class="progress-track">
          <div class="progress-fill" id="progressFill"></div>
        </div>

        <div class="found-section">
          <div class="found-header">Najdene besede (<span class="found-count" id="foundCount">0</span>)</div>
          <div class="found-list" id="foundWordsList"></div>
        </div>

        <div class="action-buttons">
          <button class="btn" data-action="end-game">⏹ Končaj</button>
          <button class="btn" data-action="stats">📊 Statistika</button>
          <button class="btn primary" data-action="new-game">🔄 Nova uganka</button>
        </div>
      </div>
    </div>

    <!-- End Screen (full-width centered summary) -->
    <div id="endScreen" style="display:none;">
      <h2 class="end-title">Konec igre</h2>
      <div class="end-score-val" id="endScore"></div>

      <div class="end-stats-grid">
        <div class="stat-box"><div class="val" id="endFoundCount">0</div><div class="lbl">Najdene besede</div></div>
        <div class="stat-box"><div class="val" id="endPangramCount">0</div><div class="lbl">Pangrami</div></div>
        <div class="stat-box"><div class="val" id="endMaxWords">0</div><div class="lbl">Skupaj besed</div></div>
        <div class="stat-box"><div class="val" id="endMaxScore"></div><div class="lbl">Maks. točke</div></div>
      </div>

      <h3 class="end-group-title">Besede po dolžini</h3>
      <div id="endWordGroups"></div>

      <div class="action-buttons" style="margin-top:var(--spacing-lg);">
        <button class="btn" data-action2="stats">📊 Statistika</button>
        <button class="btn primary" data-action2="new-game">🔄 Nova uganka</button>
      </div>
    </div>
  `,H=document.getElementById("honeycombContainer"),Q=document.getElementById("currentWordDisplay"),$=document.getElementById("foundWordsList"),X=document.getElementById("scoreValue"),ee=document.getElementById("progressFill"),E=document.getElementById("feedbackArea"),window.__endScreenElements={score:document.getElementById("endScore"),foundCount:document.getElementById("endFoundCount"),pangramCount:document.getElementById("endPangramCount"),maxWords:document.getElementById("endMaxWords"),maxScore:document.getElementById("endMaxScore"),wordGroups:document.getElementById("endWordGroups")},document.addEventListener("click",n=>{const e=n.target,t=e.getAttribute("data-action"),o=e.getAttribute("data-action2");t==="new-game"&&p?.onNewGame?p.onNewGame():t==="stats"&&p?.onStats?p.onStats():t==="end-game"&&p?.onEndGame?p.onEndGame():o==="new-game"&&p?.onNewGame?p.onNewGame():o==="stats"&&p?.onStats&&p.onStats()})}function ve(){C("loadingScreen").style.display="flex",C("gameScreen").style.display="none",C("endScreen").style.display="none"}function _(){C("loadingScreen").style.display="none",C("gameScreen").style.display="flex",C("endScreen").style.display="none"}function ye(){C("loadingScreen").style.display="none",C("gameScreen").style.display="none",C("endScreen").style.display="block"}function we(n){H.innerHTML="";const e="50%",t="50%",o=[{x:`calc(${e} - 42px)`,y:`calc(${t} - 42px)`},{x:e,y:`calc(${t} - 76px)`},{x:`calc(${e} + 42px)`,y:`calc(${t} - 42px)`},{x:`calc(${e} - 84px)`,y:`calc(${t} - 17px)`},{x:e,y:t},{x:`calc(${e} + 84px)`,y:`calc(${t} - 17px)`},{x:`calc(${e} - 42px)`,y:t},{x:`calc(${e} + 42px)`,y:t}];for(let s=0;s<n.letterSet.size&&s<o.length;s++){const i=n.lettersList[s],a=i===n.centerChar,r=document.createElement("button");r.className="honeycomb-letter"+(a?" center":""),r.textContent=i,r.setAttribute("data-letter",i),r.setAttribute("aria-label",`Črka ${i}${a?" — obvezna črka":""}`),r.style.left=o[s].x,r.style.top=o[s].y,r.style.position="absolute",r.style.transform="translate(-50%, -50%)",r.addEventListener("click",()=>{p?.onLetterClick&&p.onLetterClick(i)}),H.appendChild(r)}}function x(n){Q.innerHTML=n.length>0?`<span class="word-text">${Le(n)}</span>`:'<span class="placeholder">Vnesi besedo...</span>'}function Se(n){const e=n.size,t=document.getElementById("foundCount");if(t&&(t.textContent=String(e)),$.innerHTML="",e===0){$.innerHTML='<span style="color:var(--color-text-light)">Še ni najdenih besed</span>';return}for(const o of Array.from(n.keys()).sort()){const s=n.get(o),i=document.createElement("span");i.className="found-chip"+(s.isPangram?" pangram":""),i.textContent=o+(s.isPangram?" ★":""),i.title=s.points+" točk",$.appendChild(i)}}function te(n,e){if(X.textContent=String(n),e){const t=document.getElementById("progressText");t&&(t.textContent=`${e.found}/${e.total}`)}}function ne(n){ee.style.width=`${Math.max(0,Math.min(100,n))}%`}function N(n,e){E.innerHTML=`<span class="feedback-msg ${e}">${n}</span>`,setTimeout(()=>{const t=E.querySelector(".feedback-msg");t&&(t.style.opacity="0",t.style.transition="opacity 0.3s"),setTimeout(()=>{E.querySelector(".feedback-msg")&&(E.innerHTML="")},300)},1800)}function be(){E.innerHTML=""}function Ce(n,e,t,o){const s=window.__endScreenElements;if(!s)return;const i=Array.from(e.values()).filter(r=>r.isPangram).length;s.score.textContent=String(n),s.foundCount.textContent=String(e.size),s.pangramCount.textContent=String(i),s.maxWords.textContent=String(t),s.maxScore.textContent=String(o);const a=new Map;for(const[r,d]of e){let c=a.get(d.length);c||(c=[],a.set(d.length,c)),c.push({word:r,pangram:d.isPangram}),a.set(d.length,c)}s.wordGroups.innerHTML="";for(const r of Array.from(a.keys()).sort()){const d=a.get(r).sort((m,g)=>m.word.localeCompare(g.word)),c=document.createElement("div");c.style.flexWrap="wrap",c.className="found-list",c.innerHTML=`<span style="padding:2px 8px;font-size:0.8125rem;color:var(--color-text-light)">[${r} črke — ${d.length}]</span>`,d.forEach(m=>{const g=document.createElement("span");g.className="end-chip"+(m.pangram?" pangram":""),g.textContent=m.word+(m.pangram?" ★":""),c.appendChild(g)}),s.wordGroups.appendChild(c)}}function F(n){const e=document.getElementById("offlineBanner");e&&(n?e.classList.add("visible"):e.classList.remove("visible"))}function xe(n){p=n}function Le(n){const e=document.createElement("div");return e.textContent=n,e.innerHTML}function C(n){return document.getElementById(n)}let G;function Ee(n){G=n}function ke(){G.innerHTML=`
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
  `,G.querySelector(".back-btn")?.addEventListener("click",()=>{window.location.hash="game"})}function Pe(n,e){const t=document.getElementById("statsOverview");t&&(t.innerHTML=`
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
  `)}function ze(n){const e=document.getElementById("gameHistory");if(!e)return;if(e.innerHTML="",n.length===0){e.innerHTML='<p style="color: var(--color-hint); text-align: center;">Še ni zabeleženih iger.</p>';return}const t=n.slice().reverse();for(const o of t){const s=new Date(o.date),i=s.toLocaleDateString("sl-SI",{day:"numeric",month:"short",year:"numeric"}),a=s.toLocaleTimeString("sl-SI",{hour:"2-digit",minute:"2-digit"}),r=document.createElement("div");r.className="end-word-group";const d=document.createElement("div");d.className="end-word-group-header",d.textContent=`${i} ${a} — Črke: ${o.lettersCount}`,r.appendChild(d);const c=document.createElement("div");c.style.display="flex",c.style.justifyContent="space-between",c.style.alignItems="center";const m=document.createElement("span");m.textContent=`Najdenih: ${o.foundWords}/${o.totalWords}`,m.style.fontSize="0.875rem",c.appendChild(m);const g=document.createElement("span");g.style.fontSize="1.25rem",g.style.fontWeight="700",g.style.color="var(--color-primary-dark)",g.textContent=`${o.score}/${o.maxPossibleScore}`,c.appendChild(g),r.appendChild(c),e.appendChild(r)}}const K="toast-container";function W(n){const e=We(),t=document.createElement("div");t.className=`toast ${n.type||"info"}`,t.textContent=n.message,e.appendChild(t);const o=n.duration||2500;setTimeout(()=>{t.parentNode&&t.remove()},o)}function We(){let n=document.querySelector("."+K);return n||(n=document.createElement("div"),n.className=K,document.body.appendChild(n)),n}let b=new S,y=null,h=null,D=null,f="",k=!1,R=!1;async function Me(){ve();const n=await S.loadFromIndexedDb();if(n&&n.length>8e4)return b=new S,await b.loadFromText(n.join(`
`)),W({message:"Slovar nalagan iz predpomnilnika ✓",type:"success"}),!0;const e=S.loadFromStorage();if(e&&e.length>0)return b=new S,await b.loadFromText(e.join(`
`)),W({message:"Slovar nalagan iz predpomnilnika ✓",type:"success"}),!0;try{const t=await fetch("./data/slovar.txt");if(!t.ok)throw new Error("Network error loading dictionary");const o=await t.text();await b.loadFromText(o);try{const s=b.getAllWords();await S.saveToIndexedDb(s),W({message:"Slovar nalagan in predpomnilnik ✓",type:"success"})}catch{try{b.saveToStorage(),W({message:"Slovar shranjen v predpomnilnik (omejeno)",type:"info"})}catch{}}return!0}catch(t){return console.error("Failed to load dictionary:",t),W({message:"Napaka pri nalaganju slovarja!",type:"error"}),_(),!1}}function q(){const n=b.getAllWords();y=le(n),D=new ge(new Set(n)),h=new me(y),f="",k=!0,R=!1,F(!1),_(),we(y),x(""),te(0,{found:0,total:y.validWords.length}),ne(0),be()}function oe(){if(!k||!y||!D)return;const n=f.trim();if(n.length===0)return;if(h.foundWords.has(n.toLowerCase())){N("To besedo si že našel!","error"),f="",x(f);return}const e=D.validate(n,y);if(!e.valid){N(e.errorMessage,"error"),f="",x(f);return}h.addFoundWord(e.word,e.points,e.isPangram);const t=h.progressPercentage;if(e.isPangram)N(`★ PANGRAM! "${n}" — ${e.points} točk (+7 bonus)!`,"pangram");else{const s=e.word.length===4?"točka":"točk";N(`✓ "${n}" — ${e.points} ${s}`,"success")}f="",x(f),te(h.totalPoints,h.progressRatio),ne(t),Se(h.foundWords)}function se(){f.length>0&&(f=f.slice(0,-1),x(f))}function Ie(n){k&&(f+=n.toLowerCase(),x(f))}function Ne(){if(!y||!h)return;k=!1,R=!0;const n={date:new Date().toISOString(),puzzleCenter:y.centerChar,lettersCount:y.letterSet.size,foundWords:h.uniqueFoundCount,totalWords:y.validWords.length,score:h.totalPoints,maxPossibleScore:h.maxPossibleScore(),pangramsFound:h.pangramCount};T.save(n),Ce(h.totalPoints,h.foundWords,y.validWords.length,h.maxPossibleScore()),ye()}function re(){const n=T.getTotalGamesPlayed(),e=T.getAverageScore();ke(),Pe(n,e),ze(T.loadHistory(20))}function Te(n){if(!k||R)return;const e=n.key;if(e==="Enter"){n.preventDefault(),oe();return}if(e==="Backspace"){n.preventDefault(),se();return}if(e==="Escape"){f="",x(f);return}e.length===1&&/^[a-zčšž]$/.test(e.toLowerCase())&&(f+=e.toLowerCase(),x(f))}function $e(){function n(){const e=navigator.onLine;!e&&b.isLoaded?F(!0):e&&F(!1)}window.addEventListener("online",n),window.addEventListener("offline",n)}function U(){window.location.hash==="#stats"?re():(!k&&!y&&q(),_())}async function Y(){const n=document.getElementById("app");if(!n){console.error("#app element not found!");return}he(n),Ee(n),xe({onLetterClick:Ie,onSubmit:oe,onDelete:se,onNewGame:q,onEndGame:Ne,onStats:re}),document.addEventListener("keydown",Te),$e(),window.addEventListener("hashchange",U),await Me()?(q(),U()):n.innerHTML=`
      <div style="text-align: center; padding: var(--spacing-xl);">
        <h2>Napaka</h2>
        <p>Ni mogoče naložiti slovarja. Preveri svojo internetno povezavo in osveži stran.</p>
        <button onclick="location.reload()" style="margin-top: var(--spacing-lg); padding: var(--spacing-sm) var(--spacing-lg); border-radius: var(--radius-md); border: 2px solid var(--color-border); background: var(--color-surface); font-size: 1rem; cursor: pointer;">
          Osveži stran
        </button>
      </div>
    `}document.readyState==="loading"?document.addEventListener("DOMContentLoaded",Y):Y();
