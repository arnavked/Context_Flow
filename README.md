<div align="center">

# ContextFlow

**Keep the decisions, tasks, and know-how that work leaves behind.**

[![React](https://img.shields.io/badge/React-19-149eca?logo=react&logoColor=white)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-7-3178c6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-8-646cff?logo=vite&logoColor=white)](https://vite.dev/)
[![Express](https://img.shields.io/badge/Express-5-111111?logo=express&logoColor=white)](https://expressjs.com/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169e1?logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![Prisma](https://img.shields.io/badge/Prisma-7-2d3748?logo=prisma&logoColor=white)](https://www.prisma.io/)
[![Gemini](https://img.shields.io/badge/AI-Gemini-8e75b2)](https://ai.google.dev/gemini-api)
[![Docker](https://img.shields.io/badge/Docker-Compose-2496ed?logo=docker&logoColor=white)](https://docs.docker.com/compose/)

</div>

---

## 🎯 Why ContextFlow?

Teams lose time when someone misses a meeting, an employee changes roles, or an action item gets buried in last week’s notes. ContextFlow gives the conversation a path forward: capture the meeting, preserve its original transcript, turn it into reviewable work, and keep useful documents searchable for the next person.

- 📝 **Keep meeting context together.** Store the agenda, participants, transcript, recap, decisions, and linked action items.
- ✨ **Use AI with a review step.** Gemini proposes a structured recap; a person edits and approves it before decisions and tasks are saved.
- 📚 **Leave useful work behind.** Add text-based work documents to a shared team vault and find them later with keyword search.
- 🔎 **Keep the source visible.** Knowledge search returns the document title, contributor label, and a matching excerpt.
- 🧭 **See the team’s work at a glance.** The dashboard brings meetings, pending tasks, activity, and task risks together.

> ContextFlow is a work-continuity prototype. See [Current limits](#️-current-limits) before relying on it, and [DEPLOY.md](DEPLOY.md) to host it.

### 💡 The original idea: leave the work, not the context

When an employee leaves or changes roles, their notes and project knowledge should remain useful to the team. ContextFlow’s Knowledge Vault is designed to keep those work documents searchable alongside meeting context. A replacement should be able to find the source material behind a decision or task instead of starting from scratch. Today, the vault stores and keyword-searches text documents; employee-linked ownership and semantic retrieval are planned next.

## 🧭 How it works

### The meeting loop

```mermaid
flowchart LR
  M["Create meeting<br/>agenda · time · attendees"] --> T["Add transcript or notes<br/>paste · type · TXT"]
  T --> DB[("PostgreSQL<br/>original transcript")]
  DB --> G["Gemini recap draft<br/>summary · decisions · tasks"]
  G --> R["Review and edit<br/>owner · due date · evidence"]
  R -->|Approve| S[("Save recap<br/>decisions · action items · history")]
```

Meeting creation and recap approval are separate steps. Generating a recap does not create approved tasks. The original transcript stays stored separately from the summary draft.

### The knowledge loop

```mermaid
flowchart LR
  F["TXT · Markdown<br/>CSV · JSON"] --> B["Read as text in browser"]
  B --> D[("KnowledgeDocument<br/>content · contributor label")]
  D --> C[("KnowledgeChunk<br/>paragraph and length chunks")]
  Q["Search phrase"] --> K["PostgreSQL keyword match"]
  D --> K
  K --> X["Document title<br/>contributor · excerpt"]
```

Documents are shared through the database, so a teammate can search previously uploaded work. Search uses PostgreSQL substring matching. With `SEMANTIC_SEARCH=true` and a Gemini key, passages are also embedded and matched by meaning using pgvector.

## 🧩 What you can do

### Meetings and recap

- Create meetings with a title, date/time, type, participants, agenda, and transcript or notes.
- Browse and search the meeting list, then open each meeting’s detail page.
- Edit a meeting, add or replace its transcript later, or delete it. Action items survive deletion.
- Review Overview, Transcript, Decisions, Action Items, and Knowledge tabs.
- Request a Gemini JSON recap with a summary, decisions, suggested owners, due dates, and transcript quotes.
- Edit recap drafts and approve them separately; approval writes the summary, decisions, action items, and initial history entries in one database transaction.

### Team knowledge vault

- Upload TXT, Markdown, CSV, or JSON documents.
- Store a document title, free-text contributor name, source type, document text, and chunks in PostgreSQL.
- Search the title, contributor label, and content; view excerpts around matches.
- Keep knowledge available to the team when responsibilities change.

### Dashboard and operations

- View dashboard statistics, upcoming meetings, pending tasks, recent task activity, and rule-based risks. The Risk Radar page explains each one and suggests a next step.
- Run the frontend, API, and PostgreSQL with Docker Compose.
- Trace API calls with request IDs and structured application logs.

## 🏗️ How the pieces fit

```mermaid
flowchart TB
  subgraph Browser["Browser"]
    UI["React + TypeScript<br/>Vite · Tailwind CSS"]
  end
  subgraph Containers["Docker Compose"]
    N["Nginx<br/>serves UI · proxies /api"]
    API["Express + TypeScript<br/>Zod · Winston"]
    DB[("PostgreSQL 16<br/>pgvector extension")]
    N --> API
    API --> DB
  end
  GEM["Google Gemini API"]
  UI --> N
  API --> GEM
```

| Layer | Responsibility |
|---|---|
| React frontend | Dashboard, meeting workflow, transcript and recap review, knowledge upload and search |
| Express API | Validation, meeting endpoints, recap generation and approval, knowledge endpoints |
| Prisma + PostgreSQL | Persistent meetings, users, decisions, action items, history, knowledge documents, and transfers |
| Gemini | Generates a structured meeting recap from the transcript and meeting context |
| Winston | JSON logs to console and `backend/logs/app.log`, including request IDs and AI call outcomes |

## 🚀 Run it with Docker

Requirements: Docker Desktop with Docker Compose.

1. Copy `.env.docker.example` to `.env.docker`.
2. Set `POSTGRES_PASSWORD` to a strong, URL-safe password. Use letters, numbers, `_`, or `-` because Compose inserts it into the PostgreSQL URL.
3. Optionally set `GEMINI_API_KEY` and `GEMINI_MODEL` to enable AI recaps. Keep credentials in `.env.docker`, never in frontend variables.
4. From the repository root, run:

   ```powershell
   docker compose --env-file .env.docker up --build
   ```

5. Open `http://localhost:8080` (or the port configured by `APP_PORT`) and create the first account. Set `SIGNUP_CODE` in `.env.docker` to let others join.

Compose starts PostgreSQL 16 with pgvector, waits for the database health check, applies the checked-in Prisma migrations, then starts the API and frontend. Database files and application logs use named volumes.

Stop the services while keeping data:

```powershell
docker compose --env-file .env.docker down
```

`docker compose down -v` deletes the local database and log volumes.

## 🧑‍💻 Run it locally

Use PowerShell from the repository root. First configure `backend/.env` using `backend/.env.example`; set valid `DATABASE_URL` and `DIRECT_URL` values, and add Gemini settings if you want AI recaps. The frontend defaults to `http://localhost:3001/api`.

```powershell
cd backend
npm.cmd ci
npx.cmd prisma generate
npx.cmd prisma migrate dev
npm.cmd run dev
```

In a second terminal:

```powershell
cd frontend
npm.cmd ci
npm.cmd run dev
```

Vite prints the frontend URL, normally `http://localhost:5173`. The API health endpoint is `http://localhost:3001/api/health`.

## ⚠️ Current limits

- **Permissions are simple.** Admins can delete meetings, hand over anyone’s work, change who is an admin and reset passwords. Everyone signed in can see and edit the rest. The first account is the admin; the role in Settings is only a label.
- **Password reset goes through an admin**, who gets a temporary password to pass on. No email is sent, and accounts cannot be removed. If no admin can sign in: `npm run reset-password -- someone@example.com` in `backend`.
- **Meaning-based search is optional and simple.** It returns the closest documents even when none is a good match, and compares every passage without a vector index.
- **Uploads keep text only.** PDF, Word (.docx), TXT, Markdown, CSV and JSON are read in the browser; the original file is not stored. Scanned pages, pictures and old `.doc` files are not read.
- **Contributor names are free text.** Each upload is linked to the signed-in account, but the displayed contributor is typed by hand.
- **Work transfers are basic.** Open tasks and documents can be handed to another person with a note and history. There is no acceptance step or undo, and tasks cannot be created or deleted by hand.
- **The assistant answers one question at a time.** It needs `GEMINI_API_KEY` and `GEMINI_MODEL`, sends the related records to Google, has no follow-up memory, and can be wrong: check its sources.
- **Risk Radar uses fixed rules, not AI.** It flags overdue, unowned, repeatedly carried and soon-due unstarted tasks.
- **No production deployment has been validated.** [DEPLOY.md](DEPLOY.md) describes HTTPS and manual backups; monitoring, automatic backups and secret management are not set up.

## 🗺️ Project roadmap

1. Add account removal, emailed password reset, and participant selection from accounts.
2. Complete task CRUD, reassignment, outcomes, audit history, and carry-forward.
3. Add Gemini knowledge structuring.
4. Add follow-up questions to the assistant.
5. Make the Risk Radar explain evidence-based risks and recommended next steps.
6. Add integration tests, operational safeguards, and a production deployment.

## 🗂️ Project structure

```text
Context_Flow/
├── frontend/
│   ├── src/components/       # Shared layout, cards, and dashboard widgets
│   ├── src/context/          # Shared meeting state and API loading
│   ├── src/pages/            # Dashboard and feature pages
│   ├── Dockerfile
│   └── nginx.conf             # SPA fallback and /api reverse proxy
├── backend/
│   ├── prisma/                # Schema and initial migration
│   ├── src/modules/           # Meeting and knowledge APIs
│   ├── src/services/          # Gemini recap service
│   └── Dockerfile
├── compose.yaml
└── README.md
```

## 🔐 Environment variables

| Variable | Used by | Purpose |
|---|---|---|
| `DATABASE_URL` | Backend | PostgreSQL runtime connection |
| `DIRECT_URL` | Prisma CLI | Migration connection |
| `GEMINI_API_KEY` | Backend only | Google Gemini authentication |
| `GEMINI_MODEL` | Backend only | Gemini model ID, for example `gemini-3.8-flash` |
| `FRONTEND_URL` | Backend | CORS origin |
| `SEMANTIC_SEARCH` | Backend | `true` turns on meaning-based search and sends document text to Google |
| `SIGNUP_CODE` | Backend | Code needed to create accounts after the first one |
| `POSTGRES_PASSWORD` | Docker Compose | Local PostgreSQL password |
| `APP_PORT` | Docker Compose | Host port for the frontend |

Do not commit `.env`, `.env.docker`, database passwords, or API keys. Example environment files contain placeholders only.

## 📄 License

No license has been added yet.
