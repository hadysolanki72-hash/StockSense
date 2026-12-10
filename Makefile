.PHONY: help dev migrate seed-demo reset-demo test test-backend test-e2e lint build

help:
	@echo "StockSense Platform Commands:"
	@echo "  make dev          - Run backend and frontend concurrently"
	@echo "  make migrate      - Run Alembic database migrations"
	@echo "  make seed-demo    - Seed sample data for dual-tenant academic demo"
	@echo "  make reset-demo   - Wipe demo data"
	@echo "  make test         - Run full test suite"
	@echo "  make test-backend - Run backend pytest suite with coverage"
	@echo "  make test-e2e     - Run Playwright E2E browser tests"
	@echo "  make lint         - Run backend and frontend linters"
	@echo "  make build        - Build production bundles"

migrate:
	cd backend && alembic upgrade head

seed-demo:
	cd backend && python -m app.db.seed

reset-demo:
	cd backend && python -m app.db.seed --reset

test-backend:
	cd backend && pytest tests -v --cov=app --cov-report=term-missing

test-e2e:
	cd frontend && npx playwright test

test: test-backend test-e2e

dev:
	@echo "Starting StockSense dev services..."
	@echo "Run backend: cd backend && python -m uvicorn app.main:app --reload --port 8000"
	@echo "Run frontend: cd frontend && npm run dev"

lint:
	cd backend && python -m pyright app || true
	cd frontend && npm run lint || true

build:
	cd frontend && npm run build
