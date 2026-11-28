# FinLit Risk Roulette

Crews choose coverage, work mini-jobs and face a shared risk wheel. The teacher opens a room from the Teacher desk and students join using the QR code.

## Run the classroom game

With Node.js 24, run `npm run build` and then `npm start`. Open the address printed by the server. Classroom rooms are stored in SQLite.

## Build for other environments

- For Cloudflare Workers, run `npm run build` and deploy `dist/server/index.js` as the Worker entry point. Bind a D1 database as `DB` and initialize it with `drizzle/0000_flats.sql`.
- For offline play, run `node build-offline.mjs` and open `Risk-Roulette-Offline.html`.
