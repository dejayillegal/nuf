// actions.js - authoritative transactional game actions
const { pool } = require('./db');
const format = require('pg-format');

function assertValidPurchaseInput(propertyIdx, price) {
  if (!Number.isInteger(propertyIdx) || propertyIdx < 0 || propertyIdx > 27) {
    throw new Error('invalid property index');
  }
  if (!Number.isFinite(price) || price <= 0) {
    throw new Error('invalid price');
  }
}

async function createSession(sessionId, initialState) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('INSERT INTO sessions(id, state) VALUES($1,$2) ON CONFLICT (id) DO NOTHING', [sessionId, initialState]);
    const props = [];
    for (let i = 0; i < 28; i += 1) props.push([sessionId, i, null, 0, false]);
    const q = format('INSERT INTO properties(session_id, property_idx, owner, vibes, mortgaged) VALUES %L ON CONFLICT DO NOTHING', props);
    await client.query(q);
    await client.query('COMMIT');
    return true;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

async function saveState(sessionId, state) {
  await pool.query('UPDATE sessions SET state=$2, updated_at=now() WHERE id=$1', [sessionId, state]);
}

async function purchaseProperty(sessionId, playerId, propertyIdx, price) {
  assertValidPurchaseInput(propertyIdx, price);

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const prop = await client.query('SELECT owner FROM properties WHERE session_id=$1 AND property_idx=$2 FOR UPDATE', [sessionId, propertyIdx]);
    if (!prop.rows.length) throw new Error('invalid property');
    if (prop.rows[0].owner) throw new Error('already owned');

    const s = await client.query('SELECT state FROM sessions WHERE id=$1 FOR UPDATE', [sessionId]);
    if (!s.rows.length) throw new Error('session not found');

    const state = s.rows[0].state;
    const player = state.players.find((p) => p.id === playerId);
    if (!player) throw new Error('player not found');
    if (player.balance < price) throw new Error('insufficient');

    player.balance -= price;
    await client.query('UPDATE properties SET owner=$1 WHERE session_id=$2 AND property_idx=$3', [playerId, sessionId, propertyIdx]);
    await client.query('UPDATE sessions SET state=$2, updated_at=now() WHERE id=$1', [sessionId, state]);
    await client.query('INSERT INTO moves(session_id, player_id, action, payload) VALUES($1,$2,$3,$4)', [sessionId, playerId, 'PURCHASE', { propertyIdx, price }]);
    await client.query('COMMIT');
    return { ok: true };
  } catch (e) {
    await client.query('ROLLBACK');
    throw e;
  } finally {
    client.release();
  }
}

module.exports = { createSession, saveState, purchaseProperty, assertValidPurchaseInput };
