-- StockSense Database Initialization Script
-- Prepares database roles, permissions, and test database

-- Create migrator role (owns schema, runs migrations)
DO $$
BEGIN
    IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'stocksense_migrator') THEN
        CREATE ROLE stocksense_migrator WITH LOGIN PASSWORD 'migratorpassword' CREATEDB;
    END IF;
END $$;

-- Create application runtime role (non-superuser, no bypassrls)
DO $$
BEGIN
    IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'stocksense_app') THEN
        CREATE ROLE stocksense_app WITH LOGIN PASSWORD 'apppassword' NOSUPERUSER NOBYPASSRLS;
    END IF;
END $$;

-- Create test database if not exists
SELECT 'CREATE DATABASE stocksense_test'
WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'stocksense_test')\gexec

GRANT ALL PRIVILEGES ON DATABASE stocksense TO stocksense_migrator;
GRANT ALL PRIVILEGES ON DATABASE stocksense_test TO stocksense_migrator;
