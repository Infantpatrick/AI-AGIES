# AGEIS — AI-Guided Executive Intelligence System

A full-stack AI-powered productivity platform featuring task management, AI chat, document intelligence, and user-controlled memory.

## Tech Stack

| Layer      | Technology                                  |
|------------|---------------------------------------------|
| Backend    | Python 3.11+, FastAPI, SQLAlchemy 2.0 async |
| Frontend   | Next.js 14 (App Router), TypeScript, Tailwind CSS |
| Database   | PostgreSQL (prod) / SQLite (dev/test)       |
| AI         | Pluggable LLM providers (Groq, Gemini, Ollama, mock) |
| Migrations | Alembic                                     |

## Quick Start

### Prerequisites
- Python 3.11+
- Node.js 18+
- Docker & Docker Compose (optional)

### With Docker (recommended)
```bash
cp backend/.env.example backend/.env
docker compose up --build
```
- Backend: http://localhost:8000
- Frontend: http://localhost:3000

### Without Docker

**Backend:**
```bash
cd backend
python -m venv .venv
source .venv/bin/activate  # or .venv\Scripts\activate on Windows
pip install -r requirements.txt -r requirements-dev.txt
cp .env.example .env
uvicorn app.main:create_app --factory --reload
```

**Frontend:**
```bash
cd frontend
npm install
npm run dev
```

## Project Structure
```
├── backend/          # FastAPI application
├── frontend/         # Next.js application
├── docs/             # Project documentation
├── scripts/          # Utility scripts
├── docker-compose.yml
└── .github/workflows # CI/CD
```

## Documentation
- [Architecture](docs/ARCHITECTURE.md)
- [API Reference](docs/API.md)
- [Progress Tracker](docs/PROGRESS.md)

## License
MIT
