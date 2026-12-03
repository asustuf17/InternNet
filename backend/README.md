# InternNet API

FastAPI backend scaffold. The frontend is currently a visual preview and does not authenticate or persist changes.

Planned implementation against the existing PostgreSQL schema:
- `interns` and `enrollments` for identity and enrollment scope
- `task_progress` for the three persisted task booleans
- `certificates` and `email_jobs` for document availability/delivery state
- `tracks.task_pdf_url` for track resource configuration
- `batches.status` for batch lifecycle

Important schema alignment notes:
- Do not assume `submission_url` exists: it was discussed in the original design but is absent from the inspected current schema. Add it only after an explicit schema decision.
- Do not create a new progress table: the current schema already has `task_progress`.
- PostgreSQL IDs are automatically generated; no triggers are used.
- Authentication will be implemented as email one-time-code verification with secure HTTP-only sessions. No auth tables exist currently; whether short-lived tokens are stored in a new table or another durable store is a later implementation decision.
