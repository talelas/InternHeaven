import os
import json
from pathlib import Path
from typing import Optional
from pydantic import BaseModel, Field
from pydantic_settings import BaseSettings
from typing import Optional, List


class Config(BaseSettings):
    # API Keys
    serpapi_key: Optional[str] = None
    linkedin_cookie: Optional[str] = None
    
    # SMTP (Gmail)
    smtp_host: str = "smtp.gmail.com"
    smtp_port: int = 587
    smtp_user: Optional[str] = None
    smtp_pass: Optional[str] = None
    from_email: Optional[str] = None
    from_name: str = "Talel Laarif"
    
    # Paths
    open_code_path: str = "opencode"
    reference_log_path: str = r"C:\Users\HP\Downloads\cv things\Nouveau dossier\PROJECT_REFERENCE_LOG.md"
    output_dir: str = r"C:\Users\HP\cv_applications\pipeline\app\output"
    jobs_dir: str = r"C:\Users\HP\cv_applications\pipeline\app\jobs"
    cv_template: str = "templates/cv.typ"
    cover_letter_template: str = "templates/cover_letter.typ"
    
    # App settings
    default_language: str = "en"
    max_weekly_apps: int = 0  # 0 = unlimited
    
    # Directories
    jobs_dir_path: str = r"C:\Users\HP\cv_applications\pipeline\app\jobs"
    output_dir_path: str = r"C:\Users\HP\cv_applications\pipeline\app\output"
    reference_log_path: str = r"C:\Users\HP\Downloads\cv things\Nouveau dossier\PROJECT_REFERENCE_LOG.md"
    
    class Config:
        env_file = str(Path(__file__).resolve().parent.parent / ".env")
        env_file_encoding = "utf-8"
        case_sensitive = False
        extra = "ignore"


_config_instance: Optional["Config"] = None


def load_config() -> Config:
    global _config_instance
    if _config_instance is None:
        # Load from .env if exists
        env_path = Path(__file__).parent.parent / ".env"
        if env_path.exists():
            from dotenv import load_dotenv
            load_dotenv(env_path)
        _config_instance = Config()
        # Ensure directories exist
        Path(_config_instance.jobs_dir_path).mkdir(parents=True, exist_ok=True)
        Path(_config_instance.output_dir_path).mkdir(parents=True, exist_ok=True)
        Path(_config_instance.output_dir_path).mkdir(parents=True, exist_ok=True)
    return _config_instance


def save_config(config: Config) -> dict:
    # Save to .env file
    env_path = Path(__file__).parent.parent / ".env"
    env_vars = {
        "SERPAPI_KEY": config.serpapi_key,
        "LI_COOKIE": config.linkedin_cookie,
        "SMTP_HOST": config.smtp_host,
        "SMTP_PORT": str(config.smtp_port),
        "SMTP_USER": config.smtp_user,
        "SMTP_PASS": config.smtp_pass,
        "FROM_EMAIL": config.from_email,
        "FROM_NAME": config.from_name,
        "DEFAULT_LANGUAGE": config.default_language,
        "MAX_WEEKLY_APPS": str(config.max_weekly_apps),
    }
    
    lines = []
    for key, value in env_vars.items():
        if value is not None:
            lines.append(f"{key}={value}")
    
    env_path = Path(__file__).parent.parent / ".env"
    env_path.write_text("\n".join(lines) + "\n")
    
    return {"status": "saved", "path": str(env_path)}


def get_config() -> Config:
    return load_config()