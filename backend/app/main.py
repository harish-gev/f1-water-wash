"""F1 Water Wash — FastAPI Application Entry Point (Local + Vercel Serverless)."""
from __future__ import annotations

from contextlib import asynccontextmanager
from pathlib import Path
from typing import Optional

from fastapi import Cookie, Depends, FastAPI, Header, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, HTMLResponse, PlainTextResponse
from fastapi.staticfiles import StaticFiles
from sqlalchemy.orm import Session

from .config import ROOT_DIR, settings
from .database import Base, SessionLocal, engine, get_db, init_database
from .firebase import web_config_script
from .errors import register_exception_handlers
from .routers import admin, public
from .security import resolve_session_user
from .seed import seed_database

PRIVATE_UI_DIR = Path(__file__).resolve().parent.parent / "private_ui"

_NOT_FOUND_HTML = """<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="robots" content="noindex, nofollow" />
  <title>404 — Page Not Found | F1 Water Wash</title>
  <link rel="stylesheet" href="/css/tokens.css" />
  <link rel="stylesheet" href="/css/base.css" />
  <link rel="stylesheet" href="/css/components.css" />
</head>
<body class="section-void" style="min-height:100vh; display:flex; align-items:center; justify-content:center; padding:2rem;">
  <main class="card-dark" style="max-width:460px; width:100%; padding:2.5rem; border-top:4px solid var(--color-red-primary); text-align:center;">
    <div style="font-family:var(--font-display); font-size:4.5rem; font-weight:800; line-height:1; color:var(--color-red-bright);">404</div>
    <h1 class="heading-display" style="font-size:1.75rem; margin:0.75rem 0 0.5rem;">Page Not Found</h1>
    <p style="font-size:var(--text-sm); color:var(--color-white-muted); margin-bottom:1.5rem;">
      The page you are looking for does not exist or has been moved.
    </p>
    <a href="/" class="btn btn-primary">Return Home</a>
  </main>
</body>
</html>"""


def _seed_if_needed() -> None:
    init_database()
    db_gen = get_db()
    try:
        seed_database(next(db_gen))
    finally:
        db_gen.close()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    # Seed initial catalog & settings cleanly if DB is empty (e.g. fresh SQLite / /tmp / Firestore)
    _seed_if_needed()
    yield


def _ensure_initialized() -> None:
    """Lazy init helper for serverless runtimes where lifespan may be bypassed."""
    try:
        _seed_if_needed()
    except Exception:
        pass


def create_app() -> FastAPI:
    is_prod = settings.environment == "production"
    app = FastAPI(
        title="F1 Water Wash API",
        version="1.4.0",
        description="Backend REST API for F1 Water Wash doorstep car & bike washing service.",
        lifespan=lifespan,
        docs_url=None if is_prod else "/docs",
        redoc_url=None if is_prod else "/redoc",
        openapi_url=None if is_prod else "/openapi.json",
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=list(settings.cors_origins),
        allow_credentials=True,
        allow_methods=["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type"],
    )

    @app.middleware("http")
    async def security_headers(request: Request, call_next):
        response = await call_next(request)
        response.headers.setdefault("X-Content-Type-Options", "nosniff")
        response.headers.setdefault("X-Frame-Options", "DENY")
        response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
        if request.url.path.startswith(settings.admin_path):
            response.headers["X-Robots-Tag"] = "noindex, nofollow, noarchive"
            response.headers["Cache-Control"] = "no-store, private"
        return response

    register_exception_handlers(app)
    app.include_router(public.router)
    app.include_router(admin.router)

    # robots.txt disallows API & common admin paths (does not leak custom ADMIN_PATH)
    @app.get("/robots.txt", response_class=PlainTextResponse, include_in_schema=False)
    def robots_txt():
        return (
            "User-agent: *\n"
            "Disallow: /api/\n"
            "Disallow: /admin/\n"
            "Disallow: /staff/\n"
            "Allow: /\n"
        )

    # Hidden Admin Routes (non-obvious path from ADMIN_PATH env var)
    admin_prefix = settings.admin_path

    @app.get(f"{admin_prefix}/login", include_in_schema=False)
    def hidden_admin_login_page():
        login_file = PRIVATE_UI_DIR / "login.html"
        if not login_file.exists():
            return HTMLResponse(_NOT_FOUND_HTML, status_code=404)
        html = (
            login_file.read_text(encoding="utf-8")
            .replace("__ADMIN_PATH__", admin_prefix)
            .replace("__FIREBASE_WEB_CONFIG__", web_config_script())
        )
        return HTMLResponse(
            html,
            headers={
                "X-Robots-Tag": "noindex, nofollow, noarchive",
                "Cache-Control": "no-store, private",
            },
        )

    @app.get(f"{admin_prefix}/dashboard", include_in_schema=False)
    def hidden_admin_dashboard_page(
        session_cookie: Optional[str] = Cookie(default=None, alias=settings.session_cookie_name),
        authorization: Optional[str] = Header(default=None),
        db: Session = Depends(get_db),
    ):
        user = resolve_session_user(db, session_cookie, authorization)
        if not user or user.role != "admin":
            return HTMLResponse(_NOT_FOUND_HTML, status_code=404)
        dash_file = PRIVATE_UI_DIR / "dashboard.html"
        if not dash_file.exists():
            return HTMLResponse(_NOT_FOUND_HTML, status_code=404)
        html = dash_file.read_text(encoding="utf-8").replace("__ADMIN_PATH__", admin_prefix)
        return HTMLResponse(
            html,
            headers={
                "X-Robots-Tag": "noindex, nofollow, noarchive",
                "Cache-Control": "no-store, private",
            },
        )

    @app.get(f"{admin_prefix}/assets/dashboard.js", include_in_schema=False)
    def hidden_admin_dashboard_js(
        session_cookie: Optional[str] = Cookie(default=None, alias=settings.session_cookie_name),
        authorization: Optional[str] = Header(default=None),
        db: Session = Depends(get_db),
    ):
        user = resolve_session_user(db, session_cookie, authorization)
        if not user or user.role != "admin":
            return HTMLResponse(_NOT_FOUND_HTML, status_code=404)
        js_file = PRIVATE_UI_DIR / "dashboard.js"
        if not js_file.exists():
            return HTMLResponse(_NOT_FOUND_HTML, status_code=404)
        return FileResponse(
            str(js_file),
            media_type="application/javascript",
            headers={
                "X-Robots-Tag": "noindex, nofollow, noarchive",
                "Cache-Control": "no-store, private",
            },
        )

    # Explicitly mount ONLY public frontend assets (never expose backend/, docs/, .env)
    for folder in ("css", "js", "assets"):
        dir_path = ROOT_DIR / folder
        if dir_path.is_dir():
            app.mount(f"/{folder}", StaticFiles(directory=str(dir_path)), name=folder)

    @app.get("/", include_in_schema=False)
    def index_page():
        index_file = ROOT_DIR / "index.html"
        if index_file.exists():
            return FileResponse(str(index_file), media_type="text/html")
        return HTMLResponse(_NOT_FOUND_HTML, status_code=404)

    # Explicit catch-all 404 for unknown routes (including /admin, /admin/*, /dashboard)
    @app.get("/{full_path:path}", include_in_schema=False)
    def catch_all_not_found(full_path: str):
        if full_path.startswith("api/"):
            return PlainTextResponse('{"error":{"code":"NOT_FOUND","message":"Not found."}}', status_code=404, media_type="application/json")
        return HTMLResponse(_NOT_FOUND_HTML, status_code=404)

    return app


_ensure_initialized()
app = create_app()
