# 🎓 AI-Powered Learning Assistant

> An intelligent, full-stack web application that transforms lecture PDFs into an interactive learning experience — with AI-generated summaries, adaptive quizzes, weak-topic tracking, and a personalised daily study tip banner.

---

## 📋 Table of Contents

- [Overview](#overview)
- [Key Features](#key-features)
- [Tech Stack](#tech-stack)
- [Architecture](#architecture)
- [Database Schema](#database-schema)
- [API Reference](#api-reference)
- [Project Structure](#project-structure)
- [Getting Started](#getting-started)
- [Environment Variables](#environment-variables)
- [How It Works — End-to-End Flow](#how-it-works--end-to-end-flow)

---

## Overview

The AI-Powered Learning Assistant is a final-year project that bridges the gap between raw lecture material and active study. Students upload their lecture PDFs; the system automatically extracts the text, generates concise summaries and multiple-choice quizzes using an on-device language model (Qwen 2.5-1.5B), tracks quiz performance, surfaces weak topics that need revision, and shows a personalised AI-generated study tip on the dashboard every session via the OpenRouter API.

---

## Key Features

| Feature | Description |
|---|---|
| **PDF Upload & Extraction** | Upload any lecture PDF; text is extracted with `pdfplumber` and stored in the database |
| **AI Summaries** | Each lecture is automatically summarised (max 5 sentences) using an on-device LLM |
| **Adaptive Quiz Engine** | Generates 5 multiple-choice questions per lecture; supports retry and answer review |
| **Weak Topic Tracker** | Per-topic accuracy is recomputed after every quiz submission and displayed on the dashboard |
| **AI Insight Banner** | A dynamic banner on the dashboard fetches a personalised daily tip or trend related to a random lecture via OpenRouter |
| **Authentication** | Email/password registration & login, plus Google OAuth — all secured via HttpOnly JWT cookies |
| **Rate Limiting** | Login and register endpoints are limited to 5 requests per minute (SlowAPI) |
| **Lecture Viewer** | In-browser PDF viewer with page navigation |

---

## Tech Stack

### Backend
| Layer | Technology |
|---|---|
| Framework | **FastAPI** (Python 3.13) |
| ORM | **SQLAlchemy** + **Alembic** (migrations) |
| Database | **PostgreSQL** |
| Local LLM | **Qwen/Qwen2.5-1.5B-Instruct** via 🤗 Transformers + PyTorch |
| Cloud LLM | **OpenRouter API** (`openai/gpt-3.5-turbo`) for dashboard tips |
| PDF Processing | **pdfplumber** |
| Auth | **python-jose** (JWT), **passlib** (bcrypt), **google-auth** (OAuth) |
| HTTP Client | **httpx** (async) |
| Rate Limiting | **SlowAPI** |

### Frontend
| Layer | Technology |
|---|---|
| Framework | **React 19** + **TypeScript** |
| Build Tool | **Vite 5** |
| Routing | **React Router DOM v7** |
| Styling | **Tailwind CSS v3** |
| Animations | **Framer Motion** |
| Icons | **Lucide React** |
| PDF Viewer | **react-pdf** / **pdfjs-dist** |
| HTTP | **Axios** + native **fetch** |
| Auth | **@react-oauth/google** |

---

## Architecture

```
┌─────────────────────────────────────────────────────────┐
│                     Browser (React)                     │
│  Login / Dashboard / Upload / Quiz / Weak Topics        │
│  AIInsightBanner ──► fetch /lectures/daily-tip          │
└────────────────────────┬────────────────────────────────┘
                         │  HTTP (localhost:5173 → 8000)
                         │  HttpOnly JWT Cookie
┌────────────────────────▼────────────────────────────────┐
│                  FastAPI Backend                         │
│                                                         │
│  /auth/*          JWT Auth + Google OAuth               │
│  /lectures/*      Upload, List, Quiz, Stats             │
│  /lectures/daily-tip  ──► OpenRouter API                │
│                                                         │
│  Background Task: process_lecture_ai()                  │
│  ├─ NLPipeline.summarize()   (Qwen 2.5-1.5B)           │
│  └─ NLPipeline.generate_questions()  (Qwen 2.5-1.5B)   │
└──────────┬──────────────────────────┬───────────────────┘
           │                          │
    ┌──────▼──────┐          ┌────────▼────────┐
    │  PostgreSQL  │          │  OpenRouter API  │
    │  (SQLAlchemy)│          │  (cloud LLM)     │
    └─────────────┘          └─────────────────┘
```

---

## Database Schema

```
users
 ├─ id, name, email, password_hash, created_at

lectures
 ├─ id, user_id (FK), title, file_path, extracted_text, uploaded_at

summaries
 ├─ id, lecture_id (FK), summary_text

quizzes
 ├─ id, lecture_id (FK), title

questions
 ├─ id, quiz_id (FK), question_text, question_type, topic

options
 ├─ id, question_id (FK), option_text, is_correct

quiz_attempts
 ├─ id, quiz_id (FK), user_id (FK), score, total_questions, attempted_at

answers
 ├─ id, question_id (FK), attempt_id (FK), selected_answer, is_correct

weak_topics
 ├─ id, user_id (FK), topic, accuracy_percentage, last_updated
```

---

## API Reference

### Auth — `/auth`
| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/auth/register` | Register a new user (rate-limited) |
| `POST` | `/auth/login` | Email/password login (rate-limited) |
| `POST` | `/auth/google` | Google OAuth login (rate-limited) |
| `POST` | `/auth/logout` | Clear the session cookie |
| `GET` | `/auth/me` | Validate session and return user profile |

### Lectures — `/lectures`
| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/lectures/upload` | Upload a PDF; triggers background AI processing |
| `GET` | `/lectures/` | List all lectures for the current user |
| `GET` | `/lectures/daily-tip` | AI-generated daily tip based on a random lecture |
| `GET` | `/lectures/stats` | Dashboard stats (totals, average score) |
| `GET` | `/lectures/weak-topics` | All weak topics sorted by accuracy |
| `GET` | `/lectures/{id}` | Single lecture detail |
| `GET` | `/lectures/{id}/summary` | AI-generated summary for a lecture |
| `GET` | `/lectures/{id}/quiz` | Quiz questions for a lecture |
| `POST` | `/lectures/{id}/quiz/submit` | Submit quiz answers; recomputes weak topics |

---

## Project Structure

```
AI-Power Learning Assistant/
├── backend/
│   ├── app/
│   │   ├── api/routes/
│   │   │   ├── auth.py          # Authentication endpoints
│   │   │   └── lectures.py      # Lecture, quiz, and AI tip endpoints
│   │   ├── core/
│   │   │   ├── config.py        # Environment variable loader
│   │   │   ├── limiter.py       # SlowAPI rate limiter
│   │   │   └── security.py      # JWT helpers, bcrypt
│   │   ├── db/
│   │   │   ├── database.py      # SQLAlchemy engine + session
│   │   │   ├── models/          # ORM models (10 tables)
│   │   │   └── alembic/         # Database migrations
│   │   ├── services/
│   │   │   ├── ai_service.py    # Qwen LLM — summarise & quiz generation
│   │   │   ├── pdf_service.py   # pdfplumber text extraction
│   │   │   └── processing_service.py  # Background AI task orchestrator
│   │   └── main.py              # FastAPI app, CORS, router registration
│   ├── .env                     # Secrets (not committed — see below)
│   └── run.py                   # Uvicorn entry point
│
└── frontend/
    └── src/
        ├── components/
        │   ├── layout/
        │   │   ├── MainLayout.tsx   # App shell with sidebar
        │   │   └── Sidebar.tsx      # Navigation sidebar
        │   ├── ui/
        │   │   ├── AIInsightBanner.tsx  # Daily tip banner
        │   │   └── Tooltip.tsx
        │   └── views/
        │       ├── Dashboard.tsx        # Main dashboard
        │       ├── UploadPortal.tsx     # PDF upload form
        │       ├── LectureViewer.tsx    # In-browser PDF viewer
        │       ├── QuizEngine.tsx       # Interactive quiz
        │       └── WeakTopicsPage.tsx   # Weak topic breakdown
        ├── hooks/
        │   └── usePageTitle.ts
        ├── App.tsx                      # Route definitions
        └── main.tsx                     # React entry point
```

---

## Getting Started

### Prerequisites
- Python 3.11+
- Node.js 18+
- PostgreSQL 14+
- Git

### 1. Clone the repository

```bash
git clone https://github.com/henry2005yha/AI-Learning-Assistant.git
cd AI-Learning-Assistant
```

### 2. Backend setup

```bash
cd backend

# Create and activate a virtual environment
python -m venv venv
venv\Scripts\activate        # Windows
# source venv/bin/activate   # macOS/Linux

# Install dependencies
pip install -r requirements.txt

# Create the database
createdb ai_learning_assistant   # or use pgAdmin

# Run migrations
alembic upgrade head

# Start the server
python run.py
```

The API will be available at **http://localhost:8000**

### 3. Frontend setup

```bash
cd frontend

# Install dependencies
npm install

# Start the dev server
npm run dev
```

The app will be available at **http://localhost:5173**

---

## Environment Variables

### `backend/.env`

```env
# Database
DATABASE_URL=postgresql://postgres:<password>@localhost:5432/ai_learning_assistant

# JWT
SECRET_KEY=your_secret_key
ALGORITHM=HS256

# Google OAuth
GOOGLE_CLIENT_ID=your_google_client_id

# OpenRouter (for AI Insight Banner)
OPENROUTER_API_KEY=your_openrouter_api_key
```

Get a free OpenRouter API key at [openrouter.ai/keys](https://openrouter.ai/keys).

### `frontend/.env`

```env
VITE_GOOGLE_CLIENT_ID=your_google_client_id
```

---

## How It Works — End-to-End Flow

### 1. Authentication
- Users register with email/password or sign in with Google OAuth.
- A JWT is issued and stored as an **HttpOnly cookie** — never exposed to JavaScript, protecting against XSS.
- All protected endpoints validate the cookie on every request.

### 2. PDF Upload & Text Extraction
- The user uploads a lecture PDF via the Upload Portal.
- The backend saves the file to `./uploads/`, extracts all text using `pdfplumber`, and persists the `Lecture` record in PostgreSQL.
- A **background task** is immediately kicked off so the API response returns instantly.

### 3. AI Processing (Background)
The background task (`process_lecture_ai`) runs the local **Qwen 2.5-1.5B-Instruct** model:

```
extracted_text
   ├── chunk into 512-token blocks
   ├── summarize each chunk → merge → final summary  →  saved to summaries table
   └── generate 5 MCQ questions with topics          →  saved to quizzes / questions / options tables
```

The model runs entirely **on-device** (CPU or GPU) — no external API call needed for core learning features.

### 4. Quiz Engine
- The student opens a lecture and takes the quiz.
- On submission, each answer is graded and stored; per-topic accuracy is **recomputed** across all attempts.
- Weak topics (accuracy < 60%) are surfaced on the dashboard.

### 5. AI Insight Banner
Every time the dashboard loads:

```
Frontend                  Backend                      OpenRouter
   │                         │                              │
   ├─ GET /lectures/daily-tip ─►                            │
   │                         ├─ pick random lecture         │
   │                         ├─ pick random tip style       │
   │                         ├─ POST /v1/chat/completions ──►
   │                         │   model: gpt-3.5-turbo      │
   │                         │   prompt: lecture title +    │
   │                         │           600-char snippet   │
   │                         ◄─ one-sentence tip ───────────┤
   ◄─ { tip, lecture_title, tip_type } ─┤
   │                         │
   └─ render banner (purple/cyan/amber gradient)
```

If no API key is set or the call fails, a meaningful fallback tip is shown — the banner never crashes the dashboard.

---

## Screenshots

> _Run the app locally to see the live interface._

| Dashboard | Quiz Engine | Weak Topics |
|---|---|---|
| Stats, AI Banner, Lectures grid | Interactive MCQ with progress | Per-topic accuracy bars |

---

## License

This project was created as a Final Year Project. All rights reserved.
