// Burraco Buddy - Offline PWA
const $ = s => document.querySelector(s);
const $$ = s => Array.from(document.querySelectorAll(s));

const KEYS = {
  live: 'bb_live',
  matches: 'bb_matches',
  settings: 'bb_settings',
  theme: 'bb_theme'
};

function load(k, d=null){ try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }
function save(k, v){ localStorage.setItem(k, JSON.stringify(v)); }

// Tabs
$$('.tab').forEach(b => b.addEventListener('click', ()=>{
  $$('.tab').forEach(x=>x.classList.remove('active'));
  b.classList.add('active');
  const id = b.dataset.tab;
  $$('.panel').forEach(p=>p.classList.remove('active'));
  $('#'+id).classList.add('active');
}));

// Theme
function setTheme(mode){
  document.documentElement.classList.remove('light');
  if(mode === 'light') document.documentElement.classList.add('light');
  save(KEYS.theme, mode);
}
$('#themeAuto').onclick = ()=> setTheme('auto');
$('#themeLight').onclick = ()=> setTheme('light');
$('#themeDark').onclick = ()=> setTheme('dark');
(function applyTheme(){
  const t = load(KEYS.theme, 'auto');
  if(t==='auto'){
    matchMedia('(prefers-color-scheme: light)').matches ? setTheme('light') : setTheme('dark');
  } else setTheme(t);
})();

// Settings (scoring)
const DEFAULTS = { puro:200, sporco:100, chiusura:100 };
function applySettingsUI(){
  const s = load(KEYS.settings, DEFAULTS);
  $('#s_puro').value = s.puro;
  $('#s_sporco').value = s.sporco;
  $('#s_chiusura').value = s.chiusura;
}
applySettingsUI();
['s_puro','s_sporco','s_chiusura'].forEach(id => {
  $('#'+id).addEventListener('change', () => {
    save(KEYS.settings, {
      puro: parseInt($('#s_puro').value,10)||200,
      sporco: parseInt($('#s_sporco').value,10)||100,
      chiusura: parseInt($('#s_chiusura').value,10)||100
    });
  });
});

// Mode switch
$('#mode').addEventListener('change', ()=>{
  const v = $('#mode').value;
  if(v==='2p'){ $('#players2').classList.remove('hidden'); $('#players4').classList.add('hidden'); }
  else { $('#players4').classList.remove('hidden'); $('#players2').classList.add('hidden'); }
});
// Initial ensure correct visibility
(function(){ const v = $('#mode').value; if(v==='2p'){ $('#players2').classList.remove('hidden'); $('#players4').classList.add('hidden'); } })();

// Live state
let live = load(KEYS.live, null);
let matches = load(KEYS.matches, []);

function startMatch(){
  const mode = $('#mode').value;
  const target = parseInt($('#target').value,10) || 2000;
  const name = $('#matchName').value.trim() || `Burraco ${new Date().toLocaleDateString()}`;

  let teamAName, teamBName, players = [];
  if(mode==='4p'){
    const A1 = $('#A1').value.trim() || 'Gioc A1';
    const A2 = $('#A2').value.trim() || 'Gioc A2';
    const B1 = $('#B1').value.trim() || 'Gioc B1';
    const B2 = $('#B2').value.trim() || 'Gioc B2';
    teamAName = `${A1} & ${A2}`;
    teamBName = `${B1} & ${B2}`;
    players = [A1,A2,B1,B2];
  } else {
    const A = $('#A').value.trim() || 'Gioc A';
    const B = $('#B').value.trim() || 'Gioc B';
    teamAName = A;
    teamBName = B;
    players = [A,B];
  }

  live = {
    id: 'm_'+Date.now(),
    mode, name, target,
    teamA: { name: teamAName, score: 0 },
    teamB: { name: teamBName, score: 0 },
    rounds: [],
    players,
    startedAt: new Date().toISOString(),
    finishedAt: null,
    winner: null,
    settings: load(KEYS.settings, DEFAULTS)
  };
  save(KEYS.live, live);
  renderLive();
}
$('#startMatch').addEventListener('click', startMatch);

function renderLive(){
  const liveCard = $('#live');
  if(!live){ liveCard.classList.add('hidden'); return; }
  liveCard.classList.remove('hidden');
  $('#nameA').textContent = live.teamA.name;
  $('#nameB').textContent = live.teamB.name;
  $('#scoreA').textContent = live.teamA.score;
  $('#scoreB').textContent = live.teamB.score;
  $('#roundsMeta').textContent = `${live.rounds.length} ${live.rounds.length===1?'mano':'mani'}`;
  $('#targetMeta').textContent = live.target;
  // Render rounds list
  const ul = $('#roundsList'); ul.innerHTML = '';
  live.rounds.forEach((r,i)=>{
    const li = document.createElement('li');
    li.innerHTML = `<div><strong>Mano ${i+1}</strong><div class="meta">${new Date(r.at).toLocaleString()}</div></div>
    <div><strong>A:</strong> ${r.A} · <strong>B:</strong> ${r.B}${r.note?` <span class="meta">(${r.note})</span>`:''}</div>`;
    ul.appendChild(li);
  });
}
renderLive();

function addPoints(team, amount, note=''){
  if(!live) return;
  const val = parseInt(amount,10) || 0;
  if(val===0) return;
  if(team==='A') live.teamA.score += val;
  else live.teamB.score += val;
  live.rounds.push({A: team==='A'?val:0, B: team==='B'?val:0, at: new Date().toISOString(), note});
  save(KEYS.live, live);
  renderLive();
  checkWinner();
}
// Quick buttons
$$('[data-add]').forEach(btn => btn.addEventListener('click', ()=> addPoints(btn.dataset.team, btn.dataset.add)));
// Bonuses
$$('[data-bonus]').forEach(btn => btn.addEventListener('click', ()=> {
  const s = load(KEYS.settings, DEFAULTS);
  const type = btn.dataset.bonus;
  const value = type==='puro' ? s.puro : (type==='sporco' ? s.sporco : s.chiusura);
  addPoints(btn.dataset.team, value, type);
}));
// Custom
$$('[data-custom]').forEach(btn => btn.addEventListener('click', ()=>{
  const t = btn.dataset.custom;
  const input = t==='A' ? $('#customA') : $('#customB');
  const val = parseInt(input.value,10)||0; input.value='';
  addPoints(t, val, 'custom');
}));

// Undo
$('#undo').addEventListener('click', ()=>{
  if(!live || live.rounds.length===0) return;
  const last = live.rounds.pop();
  live.teamA.score -= last.A;
  live.teamB.score -= last.B;
  save(KEYS.live, live);
  renderLive();
});

// Reset
$('#reset').addEventListener('click', ()=>{
  if(!live) return;
  if(confirm('Azzerare punteggi e mani?')){
    live.teamA.score = 0;
    live.teamB.score = 0;
    live.rounds = [];
    save(KEYS.live, live);
    renderLive();
  }
});

// Finish
$('#finish').addEventListener('click', ()=>{
  if(!live) return;
  if(confirm('Termino la partita e salvo nello storico?')){
    live.finishedAt = new Date().toISOString();
    live.winner = live.teamA.score === live.teamB.score ? 'Pareggio' :
      (live.teamA.score > live.teamB.score ? live.teamA.name : live.teamB.name);
    matches.unshift(live);
    save(KEYS.matches, matches);
    save(KEYS.live, null);
    live = null;
    renderLive();
    renderHistory();
    renderStats();
  }
});

// History
function renderHistory(){
  const ul = $('#historyList'); ul.innerHTML = '';
  if(matches.length===0){ ul.innerHTML = '<li><span class="meta">Nessuna partita salvata</span></li>'; return; }
  matches.forEach(m => {
    const li = document.createElement('li');
    const date = new Date(m.startedAt).toLocaleString();
    li.innerHTML = `<div><strong>${m.name}</strong><div class="meta">${date}</div></div>
    <div><div><strong>${m.teamA.name}</strong> ${m.teamA.score} — <strong>${m.teamB.name}</strong> ${m.teamB.score}</div>
    <div class="meta">${m.rounds.length} mani · Target ${m.target} · ${m.winner?('Vincitore: '+m.winner):''}</div></div>`;
    ul.appendChild(li);
  });
}
renderHistory();

$('#exportData').addEventListener('click', ()=>{
  const data = JSON.stringify({matches, exportedAt:new Date().toISOString()}, null, 2);
  const blob = new Blob([data], {type:'application/json'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = 'burraco-buddy-export.json'; document.body.appendChild(a); a.click(); a.remove();
  URL.revokeObjectURL(url);
});
$('#clearHistory').addEventListener('click', ()=>{
  if(confirm('Sicuro di voler cancellare tutto lo storico?')){
    matches = []; save(KEYS.matches, matches); renderHistory(); renderStats();
  }
});

// Stats
function computeStats(){
  const s = {
    total: matches.length,
    winsA: 0, winsB: 0, draws: 0,
    topScore: 0, topName: '',
    avgA: 0, avgB: 0,
    byPlayer: {}
  };
  if(matches.length===0) return s;
  let sumA=0, sumB=0;
  matches.forEach(m => {
    sumA += m.teamA.score; sumB += m.teamB.score;
    if(m.winner === m.teamA.name) s.winsA++;
    else if(m.winner === m.teamB.name) s.winsB++;
    else s.draws++;
    const maxTeamScore = Math.max(m.teamA.score, m.teamB.score);
    const maxName = m.teamA.score>=m.teamB.score ? m.teamA.name : m.teamB.name;
    if(maxTeamScore > s.topScore){ s.topScore = maxTeamScore; s.topName = maxName; }
    // per-player appearances (rough: split team names)
    (m.players || []).forEach(p => {
      if(!s.byPlayer[p]) s.byPlayer[p] = {played:0, wins:0};
      s.byPlayer[p].played++;
      if(m.winner && m.winner.includes(p)) s.byPlayer[p].wins++;
    });
  });
  s.avgA = Math.round(sumA / matches.length);
  s.avgB = Math.round(sumB / matches.length);
  return s;
}
function renderStats(){
  const stats = computeStats();
  const ul = $('#statsList'); ul.innerHTML = '';
  const items = [
    ['Partite totali', String(stats.total)],
    ['Vittorie lato A', String(stats.winsA)],
    ['Vittorie lato B', String(stats.winsB)],
    ['Pareggi', String(stats.draws)],
    ['Punteggio medio A', String(stats.avgA)],
    ['Punteggio medio B', String(stats.avgB)],
    ['Top punteggio', stats.topName ? `${stats.topName} (${stats.topScore})` : '—']
  ];
  items.forEach(([k,v])=>{
    const li = document.createElement('li');
    li.innerHTML = `<div>${k}</div><div><strong>${v}</strong></div>`;
    ul.appendChild(li);
  });
  // players
  const players = stats.byPlayer;
  if(Object.keys(players).length){
    const hr = document.createElement('li'); hr.innerHTML = `<div class="meta">Per giocatore</div><div></div>`; ul.appendChild(hr);
    Object.entries(players).forEach(([p, rec])=>{
      const li = document.createElement('li');
      li.innerHTML = `<div>${p}</div><div><strong>${rec.wins}</strong>/<span class="meta">${rec.played}</span> vittorie</div>`;
      ul.appendChild(li);
    });
  }
}
renderStats();

function checkWinner(){
  if(!live) return;
  const t = live.target;
  if(live.teamA.score >= t || live.teamB.score >= t){
    live.finishedAt = new Date().toISOString();
    live.winner = live.teamA.score >= t ? live.teamA.name : live.teamB.name;
    matches.unshift(live);
    save(KEYS.matches, matches);
    save(KEYS.live, null);
    live = null;
    alert('Partita finita!');
    renderLive(); renderHistory(); renderStats();
  }
}

// Service worker registered in HTML
