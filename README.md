# InternNet

Intern-facing portal starter. This rebuild starts from the agreed product brief and supplied InternNet brand assets.

## Run the frontend
```powershell
cd frontend
npm install
npm run dev
```

## Current status
- Branded login screen and responsive intern portal UI.
- Dashboard with three enrollment-scoped task checkboxes and derived progress.
- Certificate availability states.
- Resources page showing the intern's assigned track as available.
- Submission section is conditional and currently absent in demo data.

## Preview limitations
The login form is a UI placeholder, not authentication. Dashboard content is demo data, task toggles are in-memory only, and certificate/resource buttons are not wired to protected API routes. Do not deploy this as an authenticated production portal.

## Project layout
- `frontend/`: React + TypeScript + Vite + Bootstrap 5
- `backend/`: implementation notes for the FastAPI service
- `frontend/public/assets/`: supplied InternNet logo assets
