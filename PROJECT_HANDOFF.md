# Smartyugam (`Application-repo`) — Complete Project Handoff

> **How to use this file in a new Antigravity chat:**  
> Attach or paste `PROJECT_HANDOFF.md` into your new Antigravity session and state the next feature you want to build. Everything below reflects the exact verified state of `main` (`78a7f50`) as of **2026-12-25**. *(No secrets or credentials are included in this file; keep secrets in `Backend/.env`, `Frontend/.env.local`, Render Environment, and Cloudflare Build Variables.)*

---

## 1. Live Infrastructure & Deployment Overview

| Layer | Platform | Live URL / Config | Notes |
|---|---|---|---|
| **Frontend** | **Cloudflare Workers (Static Assets)** | `https://smartyugam-frontend.smartyugamai.workers.dev` | Root: `Frontend`, Build: `npm run build`, Deploy: `npx wrangler deploy`, SPA config in `Frontend/wrangler.jsonc` |
| **Backend API** | **Render (Web Service, Singapore)** | `https://sm-artyugam-backend.onrender.com` | Root: `Backend`, Python `3.12.8` (`Backend/.python-version`), Build: `pip install -e .`, Start: `sh scripts/render-start.sh`, Health: `/health` |
| **Database** | **Neon PostgreSQL (`18.7`)** | `ap-southeast-1` | Pooled `DATABASE_URL` for FastAPI runtime; direct `DATABASE_URL_DIRECT` for Alembic; `vector` (`0.8.7`), `pg_trgm` (`1.6`), `unaccent` (`1.1`) installed |
| **Object Storage** | **Cloudinary** | Cloud `cseicbsn`, folder `smartyugam-pdfs` | PDF delivery enabled in Cloudinary Security; max upload `10 MB` + `MAX_PDF_PAGES` check before upload |
| **Authentication** | **Firebase Auth** | Project `smartyugam-ai` | Email/Password (with email verification) + Google Sign-In; Backend verifies Bearer JWT via `firebase-admin` |
| **Uptime Monitoring** | **UptimeRobot** | `GET`/`HEAD /health` & Frontend URL | 5-minute pings keep Render warm without waking Neon DB |

---

## 2. Core Architecture & Security Rules (Must Preserve)

1. **Firebase = Identity Only; Neon = Source of Truth for Roles & Permissions**
   - Frontend sends `Authorization: Bearer <Firebase ID token>` (`getFirebaseIdToken()`).
   - Backend (`Backend/app/dependencies.py`) verifies the JWT using `firebase_admin.auth.verify_id_token`.
   - `POST /auth/sync` (`Backend/app/services/auth_service.py`) derives `firebase_uid` from verified claims and defaults every new user to `role = "student"`.
   - **Never** trust `user_id` or `role` from request bodies/queries, and **never** add a role selector to signup.
   - Promote an admin directly in Neon SQL Editor:
     ```sql
     UPDATE users SET role = 'admin' WHERE email = 'your-email@gmail.com';
     ```
2. **Auth & Student Profile Flow (Implemented)**
   - **Sign Up (`/register`)**: Only **Continue with Google** or **Email + Password + Confirm Password**. Email/password signups receive a verification email (`sendEmailVerification`) and cannot enter until verified.
   - **Login (`/signin`)**: **Continue with Google** or **Email + Password** (unverified email/password users are blocked with a resend option; unregistered emails cannot log in).
   - **New User Setup (`/profile-setup`)**: First-time users land here with **all fields empty** by default and must choose **Standard / Class** (`LKG`–`Class 5`), **Syllabus / Board** (`CBSE`, `Tamil Nadu State Board (Samacheer Kalvi)`), **Student nickname**, **Learning preference**, and optional **School name**.
   - **Edit Profile (`/profile`)**: **One standard & one syllabus per email** — both `Standard / Class` and `Syllabus / Board` are locked (non-editable stone style); only nickname, learning preference, and school name are editable.
   - **Delete Profile**: Available on `/profile` with mandatory re-authentication (**password** for email/password users, **Continue with Google** for Google users) before deleting the Firebase user + local profile.
3. **Upload & API Security**
   - `validate_pdf()` in `Backend/app/services/document_service.py` checks `.pdf` extension, `%PDF-` magic bytes, `<= MAX_UPLOAD_MB` (`10 MB`), rejects encrypted/corrupt PDFs (`PdfReader(..., strict=True)`), and enforces `MAX_PDF_PAGES` **before** uploading to Cloudinary.
   - CORS (`Backend/app/main.py`) is restricted to `ALLOWED_ORIGINS`.
   - Exceptions (`Backend/app/core/exceptions.py`) are sanitized with `X-Request-ID` / `X-Correlation-ID` (`Backend/app/core/middleware.py`).
   - `.env`, `.env.*` (except `.env.example`), `.venv/`, `node_modules/`, `dist/`, and `*service-account*.json` / `*firebase-adminsdk*.json` are gitignored.

---

## 3. Repository Structure & Implementation Status

### A. `Backend/` (Python 3.12, FastAPI, SQLAlchemy 2.x Async, Alembic)
- **Implemented & Live (18 OpenAPI routes, 0 AI routes)**:
  - `app/main.py`, `app/config.py`, `app/dependencies.py`, `app/api/router.py`
  - `app/api/v1/health.py`: `GET /health`, `HEAD /health`
  - `app/api/v1/auth.py`: `POST /auth/sync`, `GET /auth/me`
  - `app/api/v1/syllabi.py`: `GET /syllabi`, `GET /syllabi/{syllabus_id}`, `POST /syllabi` (admin), `PATCH /syllabi/{syllabus_id}` (admin), `DELETE /syllabi/{syllabus_id}` (admin)
  - `app/api/v1/documents.py`: `POST /documents/upload` (admin), `GET /documents`, `GET /documents/{document_id}`, `DELETE /documents/{document_id}` (admin), `GET /documents/{document_id}/pages`
  - `app/api/v1/jobs.py`: `GET /jobs`, `GET /jobs/{job_id}` (admin)
  - `app/api/v1/learning.py`: `PATCH /learning/profile`, `GET /learning/catalog/{class_code}`, `GET /learning/chapters/{chapter_id}/content`, `GET /learning/progress`, `POST /learning/progress/complete`, `POST /learning/quiz-attempts`, `GET /learning/quiz-attempts`, `GET /learning/rewards`
  - `app/services/`: `auth_service.py`, `syllabus_service.py`, `document_service.py`, `ingestion_service.py` (extracts PDF page text via `pypdf`), `learning_service.py`
  - `app/integrations/`: `firebase.py`, `cloudinary.py` (`r2.py` and `boto3` were removed)
  - `app/core/`: `exceptions.py`, `logging.py`, `middleware.py`, `rbac.py`, `security.py`
  - `tests/unit/`: `test_auth_dependency.py`, `test_document_upload.py`, `test_rbac.py` (plus learning tests if added)
- **Still `# TODO: implement` (Next Backend Phase)**:
  - **AI & Search Routes**: `app/api/v1/chat.py`, `app/api/v1/search.py`, `app/api/v1/feedback.py` (not yet mounted in `app/api/router.py`)
  - **AI / RAG Pipeline**: `app/services/search_service.py`, `app/ai/citation_service.py`, `app/ai/context_builder.py`, `app/ai/llm/*`, `app/ai/orchestration/*`, `app/ai/rag/*`
  - **Schemas**: `app/schemas/{chat,chunk,citation,feedback,search}.py`
  - **Security & Abuse Guards**: `app/core/quota.py`, `app/core/rate_limit.py`, `app/core/idempotency.py`, `app/core/ownership.py` (**implement `quota.py` & `rate_limit.py` before exposing `/chat` or `/search`**)
  - **Workers**: `app/workers/ingestion_task.py`, `app/workers/orphan_cleanup.py`

### B. `Database/` & Neon Alembic Migrations
- **Current Alembic Head**: `0005_student_learning_progress`
  - `0001_initial_schema.py`: Core tables & vector/search indexes
  - `0002_postgres_extensions.py`: `vector`, `pg_trgm`, `unaccent`
  - `0003_add_user_role.py`: `users.role` (`student` | `admin`)
  - `0004_syllabus_hierarchy.py`: `subjects`, `chapters`, `topics`, publication state, Cloudinary URL
  - `0005_student_learning_progress.py`: `student_profiles`, `lesson_completions`, `quiz_attempts`, `student_rewards`
- **Docs & SQL references**: `Database/docs/ERD.md`, `Database/docs/neon-setup.md`, `Database/docs/database-architecture-report.md`, `Database/schema/*.sql`.

### C. `Frontend/` (React 19, TypeScript, Vite 6, React Router 7)
- **Implemented & Live**:
  - `src/api/client.ts`: Fetch wrapper attaching Firebase Bearer token, handling `401`/`403`/network errors.
  - `src/api/learning.ts` & `src/types/learning.ts`: Non-AI learning API client (`DEFAULT_MVP_CLASS_CODE = "class-03"` via `VITE_MVP_CLASS_CODE`).
  - `src/contexts/AuthContext.tsx` & `src/components/RouteGuards.tsx`: Syncs `/auth/sync` + `/auth/me`, enforces `RequireAuth` & `RequireAdmin`.
  - `src/features/Public.tsx`, `src/features/ProfilePage.tsx`, `src/components/GoogleAuthButton.tsx`: Auth & Common Student Profile flow.
  - `src/features/SyllabiBrowser.tsx` (`/syllabi`), `src/features/AdminSyllabi.tsx` (`/admin/syllabi`), `src/features/AdminDocuments.tsx` (`/admin/documents`).
  - `lkg-to-5/` (`lkg`, `ukg`, `class-01` … `class-05`): All 7 primary classes share the 12-page engine (`src/features/World.tsx`, `Learning.tsx`, `Assessment.tsx`, `Castle.tsx`, `Study.tsx`, `Activities.tsx`). `class-03` is wired to `/learning/*` with `src/data/catalog.ts` & `src/curriculum/primary.ts` as offline fallbacks.
- **Still Local Mock Only**:
  - `AITutor`, `Storybook`, `Playground`, `VoiceLearning` in `Frontend/src/features/Learning.tsx` (deliberately kept as local mock until backend AI/RAG is built).
  - **Not yet in `Frontend/`**: Classes 6–8 (`Discovery Studio`), Classes 9–12 (`Scholar OS` + NEET), Parent Portal (`/parent/*`), Teacher Portal (`/teacher/*`).

---

## 4. Local Development & Verification Commands

### Backend
```powershell
cd Backend
.\.venv\Scripts\python.exe scripts\test_db_connection.py
.\.venv\Scripts\python.exe scripts\test_cloudinary_connection.py
.\.venv\Scripts\python.exe -m alembic current
.\.venv\Scripts\python.exe -m pytest tests\unit -v
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload
```

### Frontend
```powershell
cd Frontend
npm install
npm run build   # runs tsc --noEmit && vite build -> dist/
npm run dev     # runs on http://localhost:5173 (required for Firebase Google Auth)
```

---

## 5. Recommended Next Steps (For Teammate)

1. **Complete AI/RAG Backend (`Backend/`)**:
   - Implement `core/quota.py`, `core/rate_limit.py`, and `core/idempotency.py`.
   - Extend `ingestion_service.py` to chunk `document_pages` into `document_chunks` with `pgvector` embeddings.
   - Implement `search_service.py`, `ai/context_builder.py`, `ai/citation_service.py`, `ai/llm/*`, and mount `chat.py`, `search.py`, `feedback.py` in `app/api/router.py`.
2. **Wire Frontend AI Tutor**:
   - Connect `AITutor` in `Frontend/src/features/Learning.tsx` to `POST /chat` (displaying citations from uploaded PDFs).
3. **Expand MVP Across 3 Tiers**:
   - Add **Classes 6–8 (`Discovery Studio`)** and **Classes 9–12 (`Scholar OS`)** UI modules when ready, keeping the same `/profile-setup` + locked `/profile` + Firebase/Neon auth pattern.
4. **Security Reminder**:
   - Ensure `ALLOWED_ORIGINS` on Render includes both `https://smartyugam-frontend.smartyugamai.workers.dev` and `http://localhost:5173`.
   - Rotate any credentials previously shared during setup before final production launch.

---

## 6. Quick Starter Prompt for Your New Antigravity Chat

```text
Read PROJECT_HANDOFF.md first. We are continuing work on Smartyugam (Application-repo).
Keep the existing Firebase + Neon RBAC, locked Standard/Syllabus profile flow, and Cloudflare/Render deployment setup intact.
Next task: <describe the backend AI/RAG or UI module you want to build>.
```
