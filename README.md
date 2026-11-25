# Project Handa

Class-suspension recommendation system for Olongapo City.

| Folder | What it is |
| --- | --- |
| [`frontend/`](frontend) | Next.js dashboard (auth, users, simulator). |
| [`backend/`](backend) | FastAPI service: weather data, the suspension model, labeling and retraining. |
| [`DEPLOY.md`](DEPLOY.md) | Production deploy (one VM, Docker Compose + Caddy). |
| [`DEFENSE_FLOW.md`](DEFENSE_FLOW.md) | Thesis defense walkthrough. |

## Run everything

```bash
cp .env.example .env   # first time only; set AUTH_SECRET
docker compose up --build
```

This starts Postgres (5432), the backend API (8000), runs migrations and seeds
the admin account, then starts the web app on <http://localhost:3000>.

For faster iteration without rebuilding images, run the apps directly — see
[`frontend/README.md`](frontend/README.md) and [`backend/README.md`](backend/README.md).
