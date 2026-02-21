# Wallet Service

A production-grade closed-loop wallet system built with Node.js, TypeScript, and PostgreSQL.

## Overview

This service implements an internal virtual credit wallet with:

- Ledger-based accounting (balance derived from ledger, never stored)
- Double-entry bookkeeping (User ↔ Treasury)
- Idempotent write APIs
- Concurrency-safe transactions (`SELECT ... FOR UPDATE`)
- Strict input validation
- Structured logging

Designed for high-traffic financial-style consistency.

---

## Tech Stack

- Node.js + TypeScript
- Express
- PostgreSQL (Supabase)
- Zod (validation)
- `pg` (raw parameterized queries)

---

## Local Development

### 1. Clone Repo & Install dependencies

```bash
git clone https://github.com/mrDeepakk/wallet-service.git
cd wallet-service
npm install
```
## create `.env` file at project root
```bash
PORT=5000
DATABASE_URL=postgresql://<user>:<password>@<host>:5432/postgres?sslmode=require
```

## Run migrations + seed
```bash
node migrate.js
```

## Start Developnment server
```bash
npm run dev
```
Server Run at: http://localhost:5000/