const express = require('express');
const http = require('http');
const WebSocket = require('ws');
const { v4: uuidv4 } = require('uuid');
const Redis = require('ioredis');
const { pool, init } = require('./db');
const actions = require('./actions');
const fs = require('fs');

const PORT = process.env.PORT || 4000;
const app = express();
app.use(express.json());
app.use(express.static('../client'));

const server = http.createServer(app);
const wss = new WebSocket.Server({ server });
const redis = new Redis(process.env.REDIS_URL || 'redis://redis:6379');

const GAMES = {}; // in-memory index of games -> sockets, players

// initialize DB
init().then(()=>console.log('DB initialized')).catch(e=>console.error(e));

app.post('/api/create', async (req, res) => {
  const id = uuidv4();
  const initialState = {
    id,
    turn: 0,
    players: [],
    deck: [],
    discard: [],
    boardTiles: 28
  };
  await actions.createSession(id, initialState);
  GAMES[id] = { sockets: [], players: [], state: initialState };
  res.json({ gameId: id });
});

app.get('/api/status/:id', async (req, res) => {
  const id = req.params.id;
  const q = await pool.query('SELECT state FROM sessions WHERE id=$1', [id]);
  if(!q.rows.length) return res.status(404).json({error:'notfound'});
  res.json(q.rows[0].state);
});

wss.on('connection', (ws)=>{
  ws.id = uuidv4();
  ws.on('message', async (msg)=>{
    try {
      const data = JSON.parse(msg.toString());
      if(data.type==='join') {
        const { gameId, displayName } = data;
        const q = await pool.query('SELECT state FROM sessions WHERE id=$1', [gameId]);
        if(!q.rows.length) return ws.send(JSON.stringify({type:'error', message:'game not found'}));
        const state = q.rows[0].state;
        // add player to DB state
        const player = { id: ws.id, name: displayName || 'Player', score:0, pos:0, balance: 1500 };
        state.players.push(player);
        await pool.query('UPDATE sessions SET state=$2 WHERE id=$1', [gameId, state]);
        // join room
        if(!GAMES[gameId]) GAMES[gameId] = { sockets: [], players: [], state };
        GAMES[gameId].sockets.push(ws);
        GAMES[gameId].players.push(player);
        ws.gameId = gameId;
        broadcast(gameId, {type:'player_joined', players: GAMES[gameId].players, state});
      } else if(data.type==='action') {
        // action: roll, accept, pass, purchase
        const { gameId, action, payload } = data;
        if(action==='roll') {
          const g = GAMES[gameId];
          if(!g) return ws.send(JSON.stringify({type:'error','message':'no game'}));
          const roll = Math.floor(Math.random()*6)+1;
          // advance turn player
          const currentIdx = g.state.turn % g.players.length;
          g.players[currentIdx].pos = (g.players[currentIdx].pos + roll) % g.state.boardTiles;
          // persist state
          await pool.query('UPDATE sessions SET state=$2 WHERE id=$1', [gameId, g.state]);
          broadcast(gameId, {type:'rolled', roll, players: g.players, state: g.state});
        } else if(action==='purchase') {
          const { playerId, propertyIdx, price } = payload;
          try {
            await actions.purchaseProperty(gameId, playerId, propertyIdx, price);
            // reload state
            const q = await pool.query('SELECT state FROM sessions WHERE id=$1', [gameId]);
            const state = q.rows[0].state;
            GAMES[gameId].state = state;
            broadcast(gameId, {type:'purchased', state});
          } catch(err) {
            ws.send(JSON.stringify({type:'error', message: err.message}));
          }
        }
      }
    } catch(e) {
      console.error('ws msg err', e);
    }
  });
  ws.on('close', ()=>{
    if(ws.gameId && GAMES[ws.gameId]) {
      const g = GAMES[ws.gameId];
      g.sockets = g.sockets.filter(s=>s!==ws);
      g.players = g.players.filter(p=>p.id!==ws.id);
      broadcast(ws.gameId, {type:'player_left', players: g.players});
    }
  });
});

function broadcast(gameId, msg) {
  const g = GAMES[gameId];
  if(!g) return;
  const payload = JSON.stringify(msg);
  g.sockets.forEach(s=>{ if(s.readyState===WebSocket.OPEN) s.send(payload); });
}

server.listen(PORT, ()=>console.log('listening', PORT));
