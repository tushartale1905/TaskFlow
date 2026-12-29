from pathlib import Path

# Dynamically locate TaskFlow/backend regardless of where you run the command
BASE_DIR: Path = Path(__file__).resolve().parent.parent
DATA_DIR: Path = BASE_DIR / "data"
TASKS_FILE: Path = DATA_DIR / "tasks.json"

APP_TITLE: str = "TaskFlow API"
APP_VERSION: str = "1.0.0"
APP_DESCRIPTION: str = "Modular Task Management System built with FastAPI, Pydantic, and JSON storage."
API_PREFIX: str = "/api/v1"
DEBUG: bool = True
CORS_ORIGINS: list[str] = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
]