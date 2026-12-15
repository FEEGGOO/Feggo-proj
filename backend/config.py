import os
from datetime import timedelta

from dotenv import load_dotenv

BASE_DIR = os.path.abspath(os.path.dirname(__file__))
load_dotenv(os.path.join(BASE_DIR, ".env"))


def _bool(name, default=False):
    return os.getenv(name, str(default)).strip().lower() in ("1", "true", "yes", "on")


class Config:
    ENVIRONMENT = os.getenv("ENVIRONMENT", "development").lower()
    SECRET_KEY = os.getenv("SECRET_KEY", "dev-secret-change-me")
    JWT_SECRET_KEY = os.getenv("JWT_SECRET_KEY", "dev-jwt-secret-change-me")
    JWT_ACCESS_TOKEN_EXPIRES = timedelta(days=7)
    SESSION_COOKIE_SECURE = ENVIRONMENT == "production"
    PREFERRED_URL_SCHEME = "https" if ENVIRONMENT == "production" else "http"

    # MySQL in production / normal use. Falls back to a local SQLite file so the
    # app still starts if DATABASE_URL has not been set yet.
    SQLALCHEMY_DATABASE_URI = os.getenv(
        "DATABASE_URL", "sqlite:///" + os.path.join(BASE_DIR, "ig_project.db")
    )
    SQLALCHEMY_ENGINE_OPTIONS = {"pool_pre_ping": True, "pool_recycle": 280}
    SQLALCHEMY_TRACK_MODIFICATIONS = False

    # Uploads
    UPLOAD_FOLDER = os.path.join(BASE_DIR, "uploads")
    MAX_CONTENT_LENGTH = 60 * 1024 * 1024  # whole request
    MAX_IMAGE_MB = 8  # per image
    MAX_IMAGES_PER_POST = 10
    ALLOWED_EXTENSIONS = {"jpg", "jpeg", "png", "webp"}

    CLOUDINARY_CLOUD_NAME = os.getenv("CLOUDINARY_CLOUD_NAME", "")
    CLOUDINARY_API_KEY = os.getenv("CLOUDINARY_API_KEY", "")
    CLOUDINARY_API_SECRET = os.getenv("CLOUDINARY_API_SECRET", "")

    _origins = os.getenv("CORS_ORIGINS", "*").strip()
    CORS_ORIGINS = "*" if _origins == "*" else [o.strip() for o in _origins.split(",") if o.strip()]

    FRONTEND_URL = os.getenv("FRONTEND_URL", "http://localhost:5173")
    REQUIRE_EMAIL_VERIFICATION = _bool("REQUIRE_EMAIL_VERIFICATION", False)
    INVITE_CODE = os.getenv("INVITE_CODE", "0782272830")
    TURN_URLS = [x.strip() for x in os.getenv("TURN_URLS", "").split(",") if x.strip()]
    TURN_SHARED_SECRET = os.getenv("TURN_SHARED_SECRET", "")
    TURN_TTL_SECONDS = int(os.getenv("TURN_TTL_SECONDS", "3600"))

    SMTP_HOST = os.getenv("SMTP_HOST", "")
    SMTP_PORT = int(os.getenv("SMTP_PORT", "587"))
    SMTP_USER = os.getenv("SMTP_USER", "")
    SMTP_PASSWORD = os.getenv("SMTP_PASSWORD", "")
    SMTP_FROM = os.getenv("SMTP_FROM", "no-reply@igproject.local")
