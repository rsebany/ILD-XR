# ILD-XR

Open-source platform for automated analysis and 3D/WebXR review of chest CT.

## Requirements

- Docker (recommended), or Python 3.11+ and Node.js 20+
- PostgreSQL (started automatically with Docker)

## Run with Docker

```bash
docker compose up --build
```

- Frontend: http://localhost:3000
- Backend API: http://localhost:8000

## Run locally

Backend:

```bash
python -m venv .venv
.venv/Scripts/activate
pip install -r requirements.txt
cd backend-api
python main.py
```

Frontend:

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:3000.