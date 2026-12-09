"""FastAPI entrypoint exposing POST /process, GET /health, and static UI at / and /app."""
import logging
from pathlib import Path
import sys

from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse, RedirectResponse
from fastapi.staticfiles import StaticFiles

from agent.config import ConfigError, Settings
from agent.llm import ExtractionLLM, FailoverLLMClient
from agent.schemas import ThreadInput
from agent.service import ServiceDeskAgent
from agent.tools_client import MockToolsClient

WEB_DIST_DIR = Path(__file__).resolve().parent.parent / "web" / "dist"


def _configure_logging() -> None:
    """Ensure trackaroo.* INFO logs emit to stdout under uvicorn without duplicating pytest caplog."""
    pkg_logger = logging.getLogger("trackaroo")
    pkg_logger.setLevel(logging.INFO)
    if not pkg_logger.handlers and not logging.getLogger().handlers:
        handler = logging.StreamHandler(sys.stdout)
        handler.setFormatter(logging.Formatter("%(levelname)s:%(name)s:%(message)s"))
        pkg_logger.addHandler(handler)
        pkg_logger.propagate = False


def create_app(
    settings: Settings | None = None,
    llm_client: ExtractionLLM | None = None,
    tools_client: MockToolsClient | None = None,
) -> FastAPI:
    """Create the FastAPI application with configurable dependencies for testing."""
    _configure_logging()
    cfg = settings or Settings.from_env()
    llm = llm_client or FailoverLLMClient(cfg)
    tools = tools_client or MockToolsClient(cfg)
    service = ServiceDeskAgent(cfg, llm, tools)

    app = FastAPI(title="Trackaroo Service Desk Agent")

    @app.get("/health")
    async def health() -> dict[str, str]:
        info = {"status": "ok", "provider": cfg.llm_provider, "model": cfg.llm_model}
        if cfg.llm_provider == "groq" and cfg.gemini_api_key:
            info["fallback_provider"] = "gemini"
            info["fallback_model"] = cfg.gemini_model
        return info

    @app.post("/process")
    async def process_thread(thread: ThreadInput) -> dict:
        try:
            return await service.process_thread(thread)
        except ConfigError as exc:
            raise HTTPException(status_code=503, detail=str(exc)) from exc

    if WEB_DIST_DIR.exists():
        assets_dir = WEB_DIST_DIR / "assets"
        if assets_dir.exists():
            app.mount("/assets", StaticFiles(directory=str(assets_dir)), name="assets")

        @app.get("/", include_in_schema=False)
        async def landing_page() -> FileResponse:
            return FileResponse(WEB_DIST_DIR / "index.html")

        @app.get("/app", include_in_schema=False)
        async def cockpit_redirect() -> RedirectResponse:
            return RedirectResponse(url="/app/", status_code=307)

        @app.get("/app/", include_in_schema=False)
        async def cockpit_page() -> FileResponse:
            return FileResponse(WEB_DIST_DIR / "app" / "index.html")

    return app


app = create_app()
