# my-first-llm

An AdonisJS 6 application built with TypeScript, containerized with Docker.

## Stack

- [AdonisJS](https://adonisjs.com) v6 (slim starter kit) — TypeScript, ESM
- Docker multi-stage build (deps → build → production)
- Docker Compose for local containerized runs

## Development

```sh
cp .env.example .env   # set APP_KEY via `node ace generate:key` if needed
npm install
npm run dev            # dev server with HMR on http://localhost:3333
```

Other scripts: `npm run build`, `npm start`, `npm test`, `npm run lint`, `npm run typecheck`.

## Docker

Build and run the production image:

```sh
docker build -t my-first-llm .
docker run -p 3333:3333 --env-file .env my-first-llm
```

Or with Compose:

```sh
docker compose up --build
```

The image reads configuration from environment variables — see `.env.example` for the required set (`PORT`, `HOST`, `APP_KEY`, `LOG_LEVEL`, `NODE_ENV`, `TZ`). Inside the container `HOST` is set to `0.0.0.0` so it accepts external connections.
