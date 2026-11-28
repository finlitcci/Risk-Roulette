# FinLit Risk Roulette

Crews choose coverage, work mini-jobs and face a shared risk wheel. The teacher opens a room from the Teacher desk and students join using the QR code.

## Run the classroom game

With Node.js 24, run `npm run build` and then `npm start`. Open the address printed by the server. Classroom rooms are stored in SQLite.

## Build for other environments

- For Cloudflare Workers, use the repository root and deploy with `npx wrangler@latest deploy`. The Wrangler config builds the Worker and binds the room database. The first room creation initializes its table.
- For offline play, run `node build-offline.mjs` and open `Risk-Roulette-Offline.html`.
