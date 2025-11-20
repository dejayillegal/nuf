Romance-Opoly — AAA-MVP Full Project
======================================

This repository is an AAA-MVP starter for a real-time Monopoly-style couples game.
It includes server, client, infra, and CI scaffolding.

Run with Docker Compose (recommended)
------------------------------------
1. Ensure Docker & Docker Compose are installed.
2. From project root run: docker compose up --build
3. The server will be available at http://localhost:4000
4. Create a game and join from another device/browser to play real-time

Structure
---------
- server/: Node server with WebSocket and Postgres integration. Contains transactional game actions.
- client/: Polished client with canvas-based board, dice UI and card flip animations.
- sql/: schema.sql with required tables.
- docker-compose.yml: local infra for Postgres & Redis

Production notes
----------------
- This is an MVP. To reach production you should: add authentication, TLS, asset optimization, monitoring, extensive test suites, and content moderation for adult features.


Upgrades in this package:
- Procedural Three.js-based dice and token rendering (three_client.js)
- Placeholder GLTF files in client/assets (dice_placeholder.gltf, token_placeholder.gltf)
- Mobile-optimized sprite sheets token_sprites.png and card_sprites.png

Note: For production swap placeholder GLTFs with designer GLTF assets into client/assets and ensure sizes are optimized.
