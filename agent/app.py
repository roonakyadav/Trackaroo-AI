"""FastAPI entrypoint exposing POST /process and GET /health."""
from fastapi import FastAPI, HTTPException

from agent.config import ConfigError, Settings
from agent.llm import ExtractionLLM, GroqLLMClient, LLMTransportError, LLMValidationError
from agent.schemas import ThreadInput
from agent.service import ServiceDeskAgent
from agent.tools_client import MockToolsClient


def create_app(
    settings: Settings | None = None,
    llm_client: ExtractionLLM | None = None,
    tools_client: MockToolsClient | None = None,
) -> FastAPI:
    """Create the FastAPI application with configurable dependencies for testing."""
    cfg = settings or Settings.from_env()
    llm = llm_client or GroqLLMClient(cfg)
    tools = tools_client or MockToolsClient(cfg)
    service = ServiceDeskAgent(cfg, llm, tools)

    app = FastAPI(title="Trackaroo Service Desk Agent")

    @app.get("/health")
    async def health() -> dict[str, str]:
        return {"status": "ok", "provider": cfg.llm_provider, "model": cfg.llm_model}

    @app.post("/process")
    async def process_thread(thread: ThreadInput) -> dict:
        try:
            return await service.process_thread(thread)
        except ConfigError as exc:
            raise HTTPException(status_code=503, detail=str(exc)) from exc
        except (LLMValidationError, LLMTransportError) as exc:
            raise HTTPException(status_code=502, detail=str(exc)) from exc

    return app


app = create_app()
