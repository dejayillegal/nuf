// client.js - improved polished client with server websocket support
let ws=null, gameId=null;
const canvas = document.getElementById('boardCanvas');
const ctx = canvas.getContext('2d');
const diceEl = document.getElementById('dice');
const rollBtn = document.getElementById('rollBtn');
const playersEl = document.getElementById('players');
const logEl = document.getElementById('log');
const cardInner = document.getElementById('cardInner');
let players = [];

function drawBoard() {
  const w = canvas.width, h = canvas.height;
  ctx.clearRect(0,0,w,h);
  // polished background and board rim
  ctx.fillStyle = '#34221f';
  ctx.fillRect(0,0,w,h);
  ctx.fillStyle = '#2b1a17';
  ctx.fillRect(20,20,w-40,h-40);
  // draw simple tiles around perimeter (28)
  const cols = 7, rows=4;
  const tileW = (w-40)/cols, tileH = (h-40)/rows;
  ctx.fillStyle = '#6b3a2f';
  for(let i=0;i<cols;i++){ctx.fillRect(20+i*tileW, h-60, tileW-6, 40); ctx.fillRect(20+i*tileW, 20, tileW-6, 40);}
  for(let r=0;r<rows;r++){ctx.fillRect(20, 60 + r*tileH, 40, tileH-6); ctx.fillRect(w-60, 60 + r*tileH, 40, tileH-6);}
  // tokens
  players.forEach((p,idx)=>{
    const pos = p.pos || 0;
    const t = positionToCoords(pos);
    ctx.beginPath(); ctx.fillStyle = idx===0? '#c96':'#6ac'; ctx.arc(t.x,t.y,14,0,Math.PI*2); ctx.fill();
    ctx.fillStyle='#111'; ctx.fillText(idx===0?'♥':'★', t.x-6, t.y+6);
  });
}

function positionToCoords(pos){
  const w = canvas.width, h = canvas.height;
  pos = pos%28;
  const side = Math.floor(pos/7), offset = pos%7;
  const tileW = (w-40)/7, tileH = (h-120)/4;
  if(side===0) return {x:20+offset*tileW + tileW/2, y: h-40};
  if(side===1) return {x:40, y:h-40 - offset*tileH};
  if(side===2) return {x:20+offset*tileW + tileW/2, y:40};
  return {x:w-40, y:60 + offset*tileH};
}

function animateDice(finalVal){
  diceEl.textContent = '...';
  let count=0;
  const iv = setInterval(()=>{
    diceEl.textContent = Math.floor(Math.random()*6)+1;
    count++; if(count>8){ clearInterval(iv); diceEl.textContent = finalVal; }
  },80);
}

function appendLog(t){ const p=document.createElement('div'); p.textContent=`[${new Date().toLocaleTimeString()}] ${t}`; logEl.prepend(p); }

rollBtn.addEventListener('click', ()=>{
  if(!ws || ws.readyState!==1) return alert('Not connected');
  ws.send(JSON.stringify({type:'action', gameId, action:'roll'}));
});

function connectAndJoin(gameIdParam, displayName){
  gameId = gameIdParam;
  ws = new WebSocket((location.protocol==='https:'?'wss':'ws')+'://'+location.hostname+':'+location.port);
  ws.addEventListener('open', ()=>{ appendLog('WS connected'); ws.send(JSON.stringify({type:'join', gameId, displayName})); });
  ws.addEventListener('message', ev=>{ const msg=JSON.parse(ev.data); handleMsg(msg); });
  ws.addEventListener('close', ()=>appendLog('WS closed'));
}

function handleMsg(msg){
  if(msg.type==='player_joined' || msg.type==='player_left' || msg.type==='purchased' || msg.type==='rolled'){
    players = msg.players || players; renderPlayers(); drawBoard();
    appendLog('Event: '+msg.type);
    if(msg.type==='rolled') animateDice(msg.roll);
  }
  if(msg.type==='error') appendLog('Error: '+msg.message);
}

function renderPlayers(){ playersEl.innerHTML=''; players.forEach(p=>{ const li=document.createElement('li'); li.textContent=`${p.name} — ${p.score||0} pts — tile ${p.pos||0}`; playersEl.appendChild(li); }); }

// Auto-create a game for demo and join
(async ()=>{
  try{
    const res = await fetch('/api/create',{method:'POST'}); const j=await res.json(); const gid=j.gameId;
    connectAndJoin(gid, 'PlayerA');
    // For demo, auto-join second player via another ws? We'll simulate single-client for now
    appendLog('Created game '+gid);
  }catch(e){ console.error(e); }
})();

window.addEventListener('load', ()=>{ drawBoard(); setInterval(drawBoard, 2000); });
