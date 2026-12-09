"""Runtime configuration loaded from environment variables and optional .env."""
from dataclasses import dataclass
import os
from pathlib import Path

from dotenv import load_dotenv


class ConfigError(ValueError):
    """Raised when required provider or runtime configuration is missing or invalid."""


@dataclass(frozen=True)
class Settings:
    """Immutable configuration for the Service Desk Agent."""

    llm_provider: str
    llm_model: str
    llm_api_key: str
    mock_tools_url: str
    gemini_api_key: str = ""
    gemini_model: str = "gemini-3.1-flash-lite"
    gemini_base_url: str = "https://generativelanguage.googleapis.com/v1beta"
    request_deadline_s: float = 110.0
    tool_timeout_s: float = 8.0
    tool_max_attempts: int = 5
    tool_backoff_base_s: float = 0.4
    llm_timeout_s: float = 25.0
    llm_max_attempts: int = 6
    groq_short_retry_max_s: float = 10.0
    gemini_timeout_s: float = 25.0
    gemini_max_attempts: int = 2
    gemini_short_retry_max_s: float = 10.0
    tool_reserve_s: float = 18.0
    groq_base_url: str = "https://api.groq.com/openai/v1"

    @classmethod
    def from_env(cls, env_file: Path | None = None) -> "Settings":
        """Load settings from process environment, falling back to .env if unset."""
        dotenv_path = env_file or (Path(__file__).resolve().parent.parent / ".env")
        if dotenv_path.exists():
            load_dotenv(dotenv_path=dotenv_path, override=False)

        provider = (os.getenv("LLM_PROVIDER") or "gemini").strip().lower()
        default_model = "gemini-3.1-flash-lite" if provider == "gemini" else "openai/gpt-oss-120b"
        model = (os.getenv("LLM_MODEL") or default_model).strip()
        api_key = (os.getenv("LLM_API_KEY") or "").strip()
        if not api_key and provider == "groq":
            api_key = (os.getenv("GROQ_API_KEY") or "").strip()
        elif not api_key and provider == "gemini":
            api_key = (os.getenv("GEMINI_API_KEY") or "").strip()
        gemini_api_key = (os.getenv("GEMINI_API_KEY") or "").strip()
        gemini_model = (os.getenv("GEMINI_MODEL") or "gemini-3.1-flash-lite").strip()
        mock_tools_url = (os.getenv("MOCK_TOOLS_URL") or "http://127.0.0.1:8081").strip().rstrip("/")

        return cls(
            llm_provider=provider,
            llm_model=model,
            llm_api_key=api_key,
            mock_tools_url=mock_tools_url,
            gemini_api_key=gemini_api_key,
            gemini_model=gemini_model,
            gemini_base_url=(
                os.getenv("GEMINI_BASE_URL") or "https://generativelanguage.googleapis.com/v1beta"
            ).strip().rstrip("/"),
            request_deadline_s=float(os.getenv("REQUEST_DEADLINE_S", "110.0")),
            tool_timeout_s=float(os.getenv("TOOL_TIMEOUT_S", "8.0")),
            tool_max_attempts=int(os.getenv("TOOL_MAX_ATTEMPTS", "5")),
            tool_backoff_base_s=float(os.getenv("TOOL_BACKOFF_BASE_S", "0.4")),
            llm_timeout_s=float(os.getenv("LLM_TIMEOUT_S", "25.0")),
            llm_max_attempts=int(os.getenv("LLM_MAX_ATTEMPTS", "6")),
            groq_short_retry_max_s=float(os.getenv("GROQ_SHORT_RETRY_MAX_S", "10.0")),
            gemini_timeout_s=float(os.getenv("GEMINI_TIMEOUT_S", "25.0")),
            gemini_max_attempts=int(os.getenv("GEMINI_MAX_ATTEMPTS", "2")),
            gemini_short_retry_max_s=float(os.getenv("GEMINI_SHORT_RETRY_MAX_S", "10.0")),
            tool_reserve_s=float(os.getenv("TOOL_RESERVE_S", "18.0")),
            groq_base_url=(os.getenv("GROQ_BASE_URL") or "https://api.groq.com/openai/v1").strip().rstrip("/"),
        )
