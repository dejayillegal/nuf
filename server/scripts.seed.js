const { v4: uuidv4 } = require('uuid');
const actions = require('./actions');
const { pool, init } = require('./db');

async function seed() {
  await init();
  const gameId = uuidv4();
  const state = {
    id: gameId,
    turn: 0,
    players: [
      { id: uuidv4(), name: 'Seed Player 1', score: 0, pos: 0, balance: 1500 },
      { id: uuidv4(), name: 'Seed Player 2', score: 0, pos: 0, balance: 1500 }
    ],
    deck: [],
    discard: [],
    boardTiles: 28
  };

  await actions.createSession(gameId, state);
  await actions.saveState(gameId, state);
  console.log(`Seeded session: ${gameId}`);
}

seed()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
