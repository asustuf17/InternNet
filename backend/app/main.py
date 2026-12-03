from __future__ import annotations

import os
import time
from collections import defaultdict
from typing import Any

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy import create_engine, text
from sqlalchemy.engine import Engine
from sqlalchemy.exc import SQLAlchemyError
from starlette.middleware.sessions import SessionMiddleware

load_dotenv()

DATABASE_URL = os.getenv("DATABASE_URL", "")
SECRET_KEY = os.getenv("SECRET_KEY", "")
APP_ENV = os.getenv("APP_ENV", "development").lower()
FRONTEND_ORIGIN = os.getenv("FRONTEND_ORIGIN", "http://localhost:5173")
SESSION_MAX_AGE = int(os.getenv("SESSION_MAX_AGE_SECONDS", "604800"))
COOKIE_SECURE = APP_ENV == "production"

if not DATABASE_URL:
    raise RuntimeError("DATABASE_URL is missing. Configure backend/.env.")
if len(SECRET_KEY) < 32:
    raise RuntimeError("SECRET_KEY must be at least 32 characters.")

engine: Engine = create_engine(
    DATABASE_URL,
    pool_pre_ping=True,
    pool_recycle=1800,
    connect_args={"connect_timeout": 5},
)

app = FastAPI(title="InternNet API", version="0.2.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[FRONTEND_ORIGIN],
    allow_credentials=True,
    allow_methods=["GET", "POST", "PATCH", "OPTIONS"],
    allow_headers=["Content-Type"],
)
app.add_middleware(
    SessionMiddleware,
    secret_key=SECRET_KEY,
    session_cookie="internnet_session",
    max_age=SESSION_MAX_AGE,
    same_site="none" if COOKIE_SECURE else "lax",
    https_only=COOKIE_SECURE,
)

# Lightweight per-process limiter for local/single-worker use.
# For multi-worker or public production deployment, move this to Redis/API gateway.
_login_attempts: dict[str, list[float]] = defaultdict(list)
LOGIN_WINDOW_SECONDS = 600
LOGIN_MAX_ATTEMPTS = 8


class EmailLoginBody(BaseModel):
    email: EmailStr


class TaskUpdateBody(BaseModel):
    completed: bool


def db_fetch_one(query: str, params: dict[str, Any] | None = None) -> dict[str, Any] | None:
    with engine.connect() as conn:
        row = conn.execute(text(query), params or {}).mappings().first()
        return dict(row) if row else None


def db_fetch_all(query: str, params: dict[str, Any] | None = None) -> list[dict[str, Any]]:
    with engine.connect() as conn:
        rows = conn.execute(text(query), params or {}).mappings().all()
        return [dict(row) for row in rows]


def db_execute(query: str, params: dict[str, Any] | None = None) -> int:
    with engine.begin() as conn:
        result = conn.execute(text(query), params or {})
        return result.rowcount or 0


def check_login_rate_limit(request: Request, email: str) -> None:
    ip = request.client.host if request.client else "unknown"
    key = f"{ip}:{email}"
    now = time.monotonic()
    attempts = [stamp for stamp in _login_attempts[key] if now - stamp < LOGIN_WINDOW_SECONDS]
    if len(attempts) >= LOGIN_MAX_ATTEMPTS:
        raise HTTPException(status_code=429, detail="Too many login attempts. Please try again later.")
    attempts.append(now)
    _login_attempts[key] = attempts


def require_session(request: Request) -> tuple[int, int]:
    intern_id = request.session.get("intern_id")
    enrollment_id = request.session.get("enrollment_id")
    if not intern_id or not enrollment_id:
        raise HTTPException(status_code=401, detail="Please sign in again.")
    return int(intern_id), int(enrollment_id)


def cert_category(certificate_type: str) -> str | None:
    value = "".join(ch for ch in certificate_type.lower() if ch.isalnum())
    if value.startswith("offer"):
        return "offer"
    if value.startswith("joining"):
        return "joining"
    if value.startswith("completion"):
        return "completion"
    return None


def certificate_data(enrollment_id: int) -> tuple[dict[str, str], dict[str, str | None]]:
    rows = db_fetch_all(
        """SELECT certificate_type, status, drive_file_id, drive_url
           FROM certificates
           WHERE enrollment_id = :enrollment_id""",
        {"enrollment_id": enrollment_id},
    )
    states = {"offer": "unavailable", "joining": "unavailable", "completion": "unavailable"}
    urls: dict[str, str | None] = {"offer": None, "joining": None, "completion": None}

    for row in rows:
        category = cert_category(str(row["certificate_type"]))
        if not category:
            continue

        status = str(row["status"]).lower()
        drive_url = row.get("drive_url")
        drive_file_id = row.get("drive_file_id")
        if not drive_url and drive_file_id:
            drive_url = f"https://drive.google.com/file/d/{drive_file_id}/view"

        if status in {"generated", "emailed"} and drive_url:
            states[category] = "available"
            urls[category] = str(drive_url)
        elif status == "pending":
            states[category] = "pending"

    return states, urls


@app.get("/health")
def health() -> dict[str, str]:
    try:
        db_fetch_one("SELECT 1 AS ok")
        return {"status": "ok", "database": "connected"}
    except SQLAlchemyError:
        raise HTTPException(status_code=503, detail="Database connection failed.")


@app.post("/auth/login")
def login(body: EmailLoginBody, request: Request) -> dict[str, Any]:
    email = str(body.email).strip().lower()
    check_login_rate_limit(request, email)

    # Detect configuration mistakes instead of silently choosing the wrong batch.
    active_batches = db_fetch_all(
        "SELECT batch_id FROM batches WHERE status = 'active' ORDER BY start_date DESC",
    )
    if not active_batches:
        raise HTTPException(
            status_code=403,
            detail="There is no active internship batch at the moment. Please check back later.",
        )
    if len(active_batches) > 1:
        raise HTTPException(
            status_code=503,
            detail="More than one batch is marked active. Please contact the InternNet team.",
        )

    # Every user-provided value is bound as a parameter; never concatenate input into SQL.
    enrollment = db_fetch_one(
        """SELECT i.intern_id, i.full_name, i.email,
                  e.enrollment_id, e.status AS enrollment_status,
                  b.batch_id, b.name AS batch_name, b.status AS batch_status,
                  b.start_date, b.end_date,
                  t.track_id, t.name AS track_name
           FROM interns i
           JOIN enrollments e ON e.intern_id = i.intern_id
           JOIN batches b ON b.batch_id = e.batch_id
           JOIN tracks t ON t.track_id = e.track_id
           WHERE lower(trim(i.email)) = :email
             AND b.status = 'active'
             AND e.status IN ('enrolled', 'in_progress')
           LIMIT 1""",
        {"email": email},
    )
    if not enrollment:
        # Deliberately do not reveal whether the email exists in the interns table.
        raise HTTPException(
            status_code=403,
            detail="No active enrollment was found for this email. Check your batch status or contact the InternNet team.",
        )

    request.session.clear()
    request.session["intern_id"] = int(enrollment["intern_id"])
    request.session["enrollment_id"] = int(enrollment["enrollment_id"])

    return {
        "message": "Login successful.",
        "intern": {
            "full_name": enrollment["full_name"],
            "email": enrollment["email"],
        },
        "enrollment": {
            "enrollment_id": enrollment["enrollment_id"],
            "batch_id": enrollment["batch_id"],
            "batch_name": enrollment["batch_name"],
            "batch_status": enrollment["batch_status"],
            "start_date": enrollment["start_date"].isoformat(),
            "end_date": enrollment["end_date"].isoformat(),
            "track_id": enrollment["track_id"],
            "track_name": enrollment["track_name"],
        },
    }


@app.post("/auth/logout")
def logout(request: Request) -> dict[str, str]:
    request.session.clear()
    return {"message": "Signed out."}


@app.get("/me")
def me(request: Request) -> dict[str, Any]:
    intern_id, enrollment_id = require_session(request)
    row = db_fetch_one(
        """SELECT i.full_name, i.email,
                  e.enrollment_id, e.status AS enrollment_status,
                  b.batch_id, b.name AS batch_name, b.status AS batch_status,
                  b.start_date, b.end_date, t.track_id, t.name AS track_name
           FROM interns i
           JOIN enrollments e ON e.intern_id = i.intern_id
           JOIN batches b ON b.batch_id = e.batch_id
           JOIN tracks t ON t.track_id = e.track_id
           WHERE i.intern_id = :intern_id
             AND e.enrollment_id = :enrollment_id
             AND b.status = 'active'
             AND e.status IN ('enrolled', 'in_progress')""",
        {"intern_id": intern_id, "enrollment_id": enrollment_id},
    )
    if not row:
        request.session.clear()
        raise HTTPException(status_code=401, detail="Your enrollment is no longer active. Please sign in again.")

    return {
        "intern": {"full_name": row["full_name"], "email": row["email"]},
        "enrollment": {
            "enrollment_id": row["enrollment_id"],
            "batch_id": row["batch_id"],
            "batch_name": row["batch_name"],
            "batch_status": row["batch_status"],
            "start_date": row["start_date"].isoformat(),
            "end_date": row["end_date"].isoformat(),
            "track_id": row["track_id"],
            "track_name": row["track_name"],
        },
    }


@app.get("/dashboard")
def dashboard(request: Request) -> dict[str, Any]:
    intern_id, enrollment_id = require_session(request)
    row = db_fetch_one(
        """SELECT i.full_name, i.email, e.enrollment_id, e.status AS enrollment_status,
                  b.name AS batch_name, b.status AS batch_status,
                  b.start_date, b.end_date, b.submission_url,
                  t.name AS track_name,
                  COALESCE(tp.task1_completed, false) AS task1_completed,
                  COALESCE(tp.task2_completed, false) AS task2_completed,
                  COALESCE(tp.task3_completed, false) AS task3_completed
           FROM enrollments e
           JOIN interns i ON i.intern_id = e.intern_id
           JOIN batches b ON b.batch_id = e.batch_id
           JOIN tracks t ON t.track_id = e.track_id
           LEFT JOIN task_progress tp ON tp.enrollment_id = e.enrollment_id
           WHERE e.enrollment_id = :enrollment_id
             AND e.intern_id = :intern_id
             AND e.status IN ('enrolled', 'in_progress')
             AND b.status = 'active'""",
        {"enrollment_id": enrollment_id, "intern_id": intern_id},
    )
    if not row:
        request.session.clear()
        raise HTTPException(status_code=401, detail="Your active enrollment could not be found.")

    cert_states, cert_urls = certificate_data(enrollment_id)

    return {
        "full_name": row["full_name"],
        "email": row["email"],
        "enrollment_id": row["enrollment_id"],
        "enrollment_status": row["enrollment_status"],
        "batch_name": row["batch_name"],
        "batch_status": row["batch_status"],
        "start_date": row["start_date"].isoformat() if row["start_date"] else None,
        "end_date": row["end_date"].isoformat() if row["end_date"] else None,
        "track_name": row["track_name"],
        "task_progress": {
            "task1_completed": bool(row["task1_completed"]),
            "task2_completed": bool(row["task2_completed"]),
            "task3_completed": bool(row["task3_completed"]),
        },
        "certificates": cert_states,
        "certificate_urls": cert_urls,
        "submission_url": row["submission_url"],
    }


@app.patch("/tasks/{task_id}")
def update_task(task_id: int, body: TaskUpdateBody, request: Request) -> dict[str, Any]:
    intern_id, enrollment_id = require_session(request)
    task_columns = {1: "task1_completed", 2: "task2_completed", 3: "task3_completed"}
    column = task_columns.get(task_id)
    if column is None:
        raise HTTPException(status_code=404, detail="Task not found. Use task IDs 1, 2 or 3.")

    # Re-check ownership and active-batch eligibility at mutation time.
    owned = db_fetch_one(
        """SELECT e.enrollment_id
           FROM enrollments e
           JOIN batches b ON b.batch_id = e.batch_id
           WHERE e.enrollment_id = :enrollment_id
             AND e.intern_id = :intern_id
             AND e.status IN ('enrolled', 'in_progress')
             AND b.status = 'active'""",
        {"enrollment_id": enrollment_id, "intern_id": intern_id},
    )
    if not owned:
        request.session.clear()
        raise HTTPException(status_code=403, detail="This enrollment is not active.")

    db_execute(
        f"""INSERT INTO task_progress (enrollment_id, {column})
            VALUES (:enrollment_id, :completed)
            ON CONFLICT (enrollment_id) DO UPDATE
            SET {column} = EXCLUDED.{column}, updated_at = now()""",
        {"enrollment_id": enrollment_id, "completed": body.completed},
    )
    progress = db_fetch_one(
        """SELECT task1_completed, task2_completed, task3_completed
           FROM task_progress WHERE enrollment_id = :enrollment_id""",
        {"enrollment_id": enrollment_id},
    )
    return {
        "task_progress": {
            "task1_completed": bool(progress["task1_completed"]),
            "task2_completed": bool(progress["task2_completed"]),
            "task3_completed": bool(progress["task3_completed"]),
        }
    }


@app.get("/resources")
def resources(request: Request) -> dict[str, Any]:
    intern_id, enrollment_id = require_session(request)
    row = db_fetch_one(
        """SELECT t.name AS assigned_track, t.task_pdf_url
           FROM enrollments e
           JOIN batches b ON b.batch_id = e.batch_id
           JOIN tracks t ON t.track_id = e.track_id
           WHERE e.enrollment_id = :enrollment_id
             AND e.intern_id = :intern_id
             AND e.status IN ('enrolled', 'in_progress')
             AND b.status = 'active'""",
        {"enrollment_id": enrollment_id, "intern_id": intern_id},
    )
    if not row:
        raise HTTPException(status_code=403, detail="This enrollment is not active.")

    all_tracks = db_fetch_all(
        "SELECT name, task_pdf_url FROM tracks WHERE is_active = true ORDER BY name"
    )
    return {
        "assigned_track": row["assigned_track"],
        "tracks": [
            {
                "name": track["name"],
                "available": track["name"] == row["assigned_track"],
                # Only expose a resource URL for the intern's assigned track.
                "url": track["task_pdf_url"] if track["name"] == row["assigned_track"] else None,
            }
            for track in all_tracks
        ],
    }


@app.get("/certificates/{certificate_type}")
def get_certificate(certificate_type: str, request: Request) -> dict[str, Any]:
    intern_id, enrollment_id = require_session(request)
    ownership = db_fetch_one(
        """SELECT e.enrollment_id
           FROM enrollments e
           JOIN batches b ON b.batch_id = e.batch_id
           WHERE e.enrollment_id = :enrollment_id
             AND e.intern_id = :intern_id
             AND b.status = 'active'
             AND e.status IN ('enrolled', 'in_progress')""",
        {"enrollment_id": enrollment_id, "intern_id": intern_id},
    )
    if not ownership:
        raise HTTPException(status_code=403, detail="This enrollment is not active.")

    wanted = cert_category(certificate_type)
    if wanted not in {"offer", "joining", "completion"}:
        raise HTTPException(status_code=404, detail="Unknown certificate type.")

    rows = db_fetch_all(
        """SELECT certificate_type, status, drive_file_id, drive_url
           FROM certificates WHERE enrollment_id = :enrollment_id""",
        {"enrollment_id": enrollment_id},
    )
    match = next((r for r in rows if cert_category(str(r["certificate_type"])) == wanted), None)
    if not match or str(match["status"]).lower() not in {"generated", "emailed"} or not (
        match.get("drive_file_id") or match.get("drive_url")
    ):
        raise HTTPException(status_code=404, detail="This document is not available yet.")

    drive_url = match.get("drive_url")
    if not drive_url and match.get("drive_file_id"):
        drive_url = f"https://drive.google.com/file/d/{match['drive_file_id']}/view"

    return {
        "available": True,
        "status": match["status"],
        "url": drive_url,
    }


@app.exception_handler(SQLAlchemyError)
async def database_error_handler(request: Request, exc: SQLAlchemyError):
    # Log detailed exception server-side; do not disclose SQL/schema details to clients.
    print(f"[database-error] {request.method} {request.url.path}: {type(exc).__name__}")
    from fastapi.responses import JSONResponse
    return JSONResponse(
        status_code=500,
        content={"detail": "A database operation failed. Please try again later."},
    )
