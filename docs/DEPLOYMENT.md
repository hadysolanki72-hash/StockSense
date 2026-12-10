# StockSense Deployment & Operations Guide (DEPLOYMENT.md)

This guide documents the procedures for launching StockSense locally and in cloud staging/production environments.

---

## 1. Environment Variables Configuration

StockSense requires distinct configurations for the Presentation tier (Next.js) and Application tier (FastAPI).

### Backend Configuration (`backend/.env`)
```bash
# Environment Mode: 'development' | 'production' | 'test'
APP_ENV=development

# Host & Port
HOST=0.0.0.0
PORT=8000

# Authentication Mode: 'clerk' | 'local_dev'
AUTH_MODE=local_dev

# Database Connection (PostgreSQL 15+ / Supabase)
DATABASE_URL=postgresql+psycopg://postgres:postgres@localhost:5432/stocksense
DATABASE_URL_TEST=postgresql+psycopg://postgres:postgres@localhost:5432/stocksense_test

# Clerk Credentials (required when AUTH_MODE=clerk)
CLERK_SECRET_KEY=sk_test_...
CLERK_PUBLISHABLE_KEY=pk_test_...
CLERK_JWKS_URL=https://api.clerk.com/v1/jwks
CLERK_ISSUER=https://...clerk.accounts.dev
CLERK_AUTHORIZED_PARTY=http://localhost:3000

# Security & CORS
ALLOWED_ORIGINS=http://localhost:3000,http://127.0.0.1:3000
SECRET_KEY=generate_a_random_32_byte_hex_string_for_local_jwt

# Super Admin Allowlist (Comma-separated Clerk User IDs or emails)
PLATFORM_ADMIN_IDENTITIES=admin@stocksense.io
```

### Frontend Configuration (`frontend/.env.local`)
```bash
NEXT_PUBLIC_APP_ENV=development
NEXT_PUBLIC_API_URL=http://localhost:8000/api/v1

# Authentication Provider: 'clerk' | 'local_dev'
NEXT_PUBLIC_AUTH_MODE=local_dev

# Clerk Credentials (required when NEXT_PUBLIC_AUTH_MODE=clerk)
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_...
CLERK_SECRET_KEY=sk_test_...
NEXT_PUBLIC_CLERK_SIGN_IN_URL=/login
NEXT_PUBLIC_CLERK_SIGN_UP_URL=/register
NEXT_PUBLIC_CLERK_AFTER_SIGN_IN_URL=/dashboard
NEXT_PUBLIC_CLERK_AFTER_SIGN_UP_URL=/onboarding
```

---

## 2. Setting Up Clerk Authentication

1. Visit [Clerk.com](https://clerk.com) and create an application named **StockSense**.
2. In Clerk Dashboard $\rightarrow$ **User & Authentication** $\rightarrow$ **Email, Password, Social**:
   - Enable **Email address** and **Password**.
   - Optional: Enable Google OAuth for single-click onboarding.
3. Under **API Keys**, copy:
   - `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` $\rightarrow$ paste into `frontend/.env.local`
   - `CLERK_SECRET_KEY` $\rightarrow$ paste into `backend/.env`
4. Under **JWT Templates** / **Security**:
   - Copy Issuer URL and paste into `CLERK_ISSUER`.
5. Under **Paths**:
   - Set Sign-in to `/login`, Sign-up to `/register`.

---

## 3. Local Development (Zero Docker Required)

1. **Start Backend Service:**
   ```powershell
   cd backend
   alembic upgrade head
   python -m uvicorn app.main:app --reload --port 8000
   ```
2. **Start Frontend Service:**
   ```powershell
   cd frontend
   npm run dev
   ```
3. Open `http://localhost:3000`.

---

## 4. Containerized Orchestration (Docker Compose)

For environments with Docker Desktop or container engines installed:
```bash
docker compose up -d
docker compose exec backend alembic upgrade head
docker compose exec backend python -m app.db.seed
```
Access points:
- Frontend: `http://localhost:3000`
- Backend API Docs: `http://localhost:8000/docs`
- PostgreSQL: `localhost:5432`

---

## 5. Hosted Deployment (Supabase + Cloud Containers)

1. **Supabase PostgreSQL:**
   - Create a project on [Supabase.com](https://supabase.com).
   - In Database Settings, copy the Direct Connection string:
     `postgresql+psycopg://postgres:[YOUR-PASSWORD]@db.[PROJECT-REF].supabase.co:5432/postgres`
   - Set this as `DATABASE_URL` in backend production environment variables.
   - Run migrations: `alembic upgrade head`.
2. **Backend (Render / Railway / Fly.io / AWS ECS):**
   - Deploy Dockerfile in `backend/Dockerfile`.
   - Expose port `8000`.
   - Set environment variables as detailed in Section 1.
3. **Frontend (Vercel / Cloudflare Pages):**
   - Connect GitHub repository and select `frontend` root directory.
   - Set `NEXT_PUBLIC_API_URL` to the hosted FastAPI domain.
