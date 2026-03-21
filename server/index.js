const express = require('express');
const http = require('http');
const WebSocket = require('ws');
const { v4: uuidv4 } = require('uuid');
const Redis = require('ioredis');
const { pool, init } = require('./db');
const actions = require('./actions');

const PORT = process.env.PORT || 4000;
const app = express();
app.use(express.json());
app.use(express.static('../client'));

const server = http.createServer(app);
const wss = new WebSocket.Server({ server });
const redis = new Redis(process.env.REDIS_URL || 'redis://redis:6379');
redis.on('error', (err) => console.error('redis error', err));

const GAMES = {};

init().then(() => console.log('DB initialized')).catch((e) => console.error(e));

app.post('/api/create', async (_req, res) => {
  try {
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
  } catch (error) {
    console.error('create failed', error);
    res.status(500).json({ error: 'create_failed' });
  }
});

app.get('/api/status/:id', async (req, res) => {
  const id = req.params.id;
  const q = await pool.query('SELECT state FROM sessions WHERE id=$1', [id]);
  if (!q.rows.length) return res.status(404).json({ error: 'notfound' });
  res.json(q.rows[0].state);
});

function getCurrentTurnPlayer(game) {
  if (!game.players.length) return null;
  return game.players[game.state.turn % game.players.length];
}

wss.on('connection', (ws) => {
  ws.id = uuidv4();
  ws.on('message', async (msg) => {
    try {
      const data = JSON.parse(msg.toString());
      if (data.type === 'join') {
        const { gameId, displayName } = data;
        if (!gameId || typeof gameId !== 'string') {
          return ws.send(JSON.stringify({ type: 'error', message: 'invalid game id' }));
        }
        const q = await pool.query('SELECT state FROM sessions WHERE id=$1', [gameId]);
        if (!q.rows.length) return ws.send(JSON.stringify({ type: 'error', message: 'game not found' }));
        const state = q.rows[0].state;

        if (state.players.some((player) => player.id === ws.id)) {
          return ws.send(JSON.stringify({ type: 'error', message: 'already joined' }));
        }

        const safeDisplayName = typeof displayName === 'string' && displayName.trim() ? displayName.trim().slice(0, 40) : 'Player';
        const player = { id: ws.id, name: safeDisplayName, score: 0, pos: 0, balance: 1500 };
        state.players.push(player);
        await pool.query('UPDATE sessions SET state=$2 WHERE id=$1', [gameId, state]);

        if (!GAMES[gameId]) GAMES[gameId] = { sockets: [], players: [], state };
        GAMES[gameId].sockets.push(ws);
        GAMES[gameId].players.push(player);
        GAMES[gameId].state = state;
        ws.gameId = gameId;

        broadcast(gameId, { type: 'player_joined', players: GAMES[gameId].players, state });
      } else if (data.type === 'action') {
        const { gameId, action, payload } = data;
        const game = GAMES[gameId];
        if (!game) return ws.send(JSON.stringify({ type: 'error', message: 'no game' }));

        const turnPlayer = getCurrentTurnPlayer(game);
        if (!turnPlayer) {
          return ws.send(JSON.stringify({ type: 'error', message: 'no players in game' }));
        }

        if (action === 'roll') {
          if (turnPlayer.id !== ws.id) {
            return ws.send(JSON.stringify({ type: 'error', message: 'not your turn' }));
          }
          const roll = Math.floor(Math.random() * 6) + 1;
          turnPlayer.pos = (turnPlayer.pos + roll) % game.state.boardTiles;
          game.state.turn += 1;
          await pool.query('UPDATE sessions SET state=$2 WHERE id=$1', [gameId, game.state]);
          broadcast(gameId, { type: 'rolled', roll, players: game.players, state: game.state });
        } else if (action === 'purchase') {
          const { playerId, propertyIdx, price } = payload || {};
          if (playerId !== ws.id || turnPlayer.id !== ws.id) {
            return ws.send(JSON.stringify({ type: 'error', message: 'forbidden purchase actor' }));
          }

          try {
            await actions.purchaseProperty(gameId, playerId, propertyIdx, price);
            const q = await pool.query('SELECT state FROM sessions WHERE id=$1', [gameId]);
            const state = q.rows[0].state;
            GAMES[gameId].state = state;
            broadcast(gameId, { type: 'purchased', state });
          } catch (err) {
            ws.send(JSON.stringify({ type: 'error', message: err.message }));
          }
        }
      }
    } catch (e) {
      console.error('ws msg err', e);
      ws.send(JSON.stringify({ type: 'error', message: 'bad request' }));
    }
  });

  ws.on('close', () => {
    if (ws.gameId && GAMES[ws.gameId]) {
      const g = GAMES[ws.gameId];
      g.sockets = g.sockets.filter((s) => s !== ws);
      g.players = g.players.filter((p) => p.id !== ws.id);
      g.state.players = g.state.players.filter((p) => p.id !== ws.id);
      if (!g.players.length) {
        delete GAMES[ws.gameId];
      } else {
        g.state.turn = g.state.turn % g.players.length;
        broadcast(ws.gameId, { type: 'player_left', players: g.players, state: g.state });
      }
    }
  });
});

function broadcast(gameId, msg) {
  const g = GAMES[gameId];
  if (!g) return;
  const payload = JSON.stringify(msg);
  g.sockets.forEach((s) => {
    if (s.readyState === WebSocket.OPEN) s.send(payload);
  });
}

server.listen(PORT, () => console.log('listening', PORT));
