# LIMS Application - DevOps & QA Guide

## QA / Testing Strategy

### Backend
The backend utilizes NestJS's default testing framework powered by **Jest**.
- **Run tests:** `npm run test` or `npm run test:e2e` from the `backend` directory.
- **Coverage:** Add `--coverage` flag (e.g. `npm run test:cov`).
- **Example Test Location:** `backend/src/app.controller.spec.ts`

### Frontend
The frontend utilizes React and Vite. We have set up **Vitest** + **React Testing Library**.
- **Run tests:** `npx vitest run` from the `frontend` directory. 
- **Setup config:** Defined in `vite.config.ts` and `setupTests.ts`.
- **Example Test Location:** `frontend/src/App.test.tsx`

---

## DevOps and CI/CD Setup

All code pushes should pass through an automated GitHub workflow before merging. Below is the boilerplate strategy for GitHub Actions. Create `.github/workflows/ci.yml`.

```yaml
name: CI

on:
  push:
    branches: [ main ]
  pull_request:
    branches: [ main ]

jobs:
  test-backend:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - name: Setup Node
        uses: actions/setup-node@v3
        with: { node-version: 20 }
      - run: cd backend && npm install && npm run test

  test-frontend:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - name: Setup Node
        uses: actions/setup-node@v3
        with: { node-version: 20 }
      - run: cd frontend && npm install && npx vitest run
```
This serves as the official record and QA blueprint.
