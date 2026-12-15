import os
import time

from flask import Flask, abort, jsonify, request, send_file, send_from_directory
from flask_jwt_extended import verify_jwt_in_request
from sqlalchemy import text
from sqlalchemy.exc import OperationalError, SQLAlchemyError

from config import Config

from .extensions import cors, db, jwt

# The ONLY endpoints reachable without being logged in.
PUBLIC_ENDPOINTS = {
    "/api/health",
    "/api/auth/register",
    "/api/auth/login",
    "/api/auth/forgot-password",
    "/api/auth/reset-password",
    "/api/auth/verify-email",
}


def create_app(config_class=Config):
    app = Flask(__name__)
    app.config.from_object(config_class)
    if app.config.get("ENVIRONMENT") == "production":
        required = ("SECRET_KEY", "JWT_SECRET_KEY", "SMTP_HOST", "SMTP_FROM")
        missing = [key for key in required if not os.getenv(key)]
        if missing:
            raise RuntimeError("Missing required production environment variables: " + ", ".join(missing))
        database_uri = str(app.config["SQLALCHEMY_DATABASE_URI"]).lower()
        if database_uri.startswith("sqlite:"):
            raise RuntimeError("Production must use a persistent remote database, not local SQLite.")
        if not database_uri.startswith("mysql+pymysql://"):
            raise RuntimeError("Production DATABASE_URL must use mysql+pymysql:// with the configured PyMySQL driver.")
        for key in ("SECRET_KEY", "JWT_SECRET_KEY"):
            value = str(app.config.get(key, ""))
            if len(value) < 32 or value in {"dev-secret-change-me", "dev-jwt-secret-change-me"}:
                raise RuntimeError(f"{key} must be a unique random secret of at least 32 characters.")
        if app.config.get("CORS_ORIGINS") == "*":
            raise RuntimeError("Production CORS_ORIGINS must list the exact trusted frontend origin(s).")
        frontend_url = str(app.config.get("FRONTEND_URL", ""))
        if not frontend_url.startswith("https://"):
            raise RuntimeError("Set FRONTEND_URL to the deployed HTTPS website URL in production.")
        cors_origins = app.config.get("CORS_ORIGINS")
        if not cors_origins or any(not origin.startswith("https://") for origin in cors_origins):
            raise RuntimeError("Production CORS_ORIGINS must contain HTTPS frontend origins only.")
        if not (app.config.get("CLOUDINARY_CLOUD_NAME") and app.config.get("CLOUDINARY_API_KEY") and app.config.get("CLOUDINARY_API_SECRET")):
            raise RuntimeError("Production image storage must be configured with Cloudinary credentials.")
    os.makedirs(app.config["UPLOAD_FOLDER"], exist_ok=True)

    db.init_app(app)
    jwt.init_app(app)
    cors.init_app(app, resources={r"/api/*": {"origins": app.config["CORS_ORIGINS"]}})

    from .models import TokenBlocklist, User  # noqa: F401  (registers tables)

    # ---- login is mandatory for the whole API ----
    @app.before_request
    def require_login():
        path = request.path.rstrip("/") or "/"
        if request.method == "OPTIONS" or not path.startswith("/api/") or path in PUBLIC_ENDPOINTS or path.startswith("/api/private-media/") or path.startswith("/api/reel-media/"):
            return None
        verify_jwt_in_request()  # raises 401 JSON if there is no valid token
        return None

    @jwt.token_in_blocklist_loader
    def is_token_revoked(_header, payload):
        # Tokens issued before session-version enforcement (or before a password
        # change/suspension) are rejected, including after account reactivation.
        if TokenBlocklist.query.filter_by(jti=payload["jti"]).first() is not None:
            return True
        try:
            user = db.session.get(User, int(payload.get("sub")))
        except (TypeError, ValueError):
            return True
        return (not user or not user.is_active or
                payload.get("sv") != user.session_version)

    @jwt.unauthorized_loader
    def missing_token(_reason):
        return jsonify({"error": "Please log in or create an account to continue."}), 401

    @jwt.invalid_token_loader
    def invalid_token(_reason):
        return jsonify({"error": "Your session is invalid. Please log in again."}), 401

    @jwt.expired_token_loader
    def expired_token(_header, _payload):
        return jsonify({"error": "Your session has expired. Please log in again."}), 401

    @jwt.revoked_token_loader
    def revoked_token(_header, _payload):
        return jsonify({"error": "You are logged out. Please log in again."}), 401

    from .routes import admin, auth, calls, groups, messages, notifications, posts, reels, safety, search, stories, users

    for module in (auth, users, posts, reels, notifications, search, calls, stories, messages, groups, safety, admin):
        app.register_blueprint(module.bp)

    @app.get("/api/health")
    def health():
        # Render uses this endpoint for readiness. A live Flask process with a
        # disconnected database is not ready to serve authenticated requests.
        try:
            db.session.execute(text("SELECT 1"))
            return jsonify({"status": "ok", "database": "connected"}), 200
        except SQLAlchemyError:
            db.session.rollback()
            app.logger.exception("Database readiness check failed")
            return jsonify({"status": "degraded", "database": "unavailable"}), 503

    @app.get("/api/private-media/<token>")
    def private_message_media(token):
        # A signed URL is a short-lived bearer credential (5 minutes). It is
        # issued only while serializing a message to an authorized participant.
        from itsdangerous import BadSignature, SignatureExpired
        from .models import DirectMessage, GroupMessage, GroupMember
        from .utils.private_media import load_message_media_token
        try:
            payload = load_message_media_token(token, max_age=300)
        except (BadSignature, SignatureExpired):
            abort(404)
        kind, message_id = payload.get("kind"), payload.get("id")
        if kind == "direct":
            message = db.session.get(DirectMessage, message_id)
        elif kind == "group":
            message = db.session.get(GroupMessage, message_id)
        else:
            abort(404)
        if not message or not message.attachment_url:
            abort(404)
        url = message.attachment_url
        if url.startswith("/media/"):
            filename = os.path.basename(url)
            return send_from_directory(app.config["UPLOAD_FOLDER"], filename, conditional=True)
        if url.startswith("https://") and url.split("/", 3)[2] == "res.cloudinary.com":
            # Proxy the trusted Cloudinary asset instead of redirecting: a redirect
            # would reveal its long-lived public URL and defeat link expiry.
            from urllib.request import Request, urlopen
            try:
                with urlopen(Request(url, headers={"User-Agent": "Gather-Media-Proxy/1.0"}), timeout=8) as upstream:
                    content_type = upstream.headers.get_content_type()
                    if content_type not in {"image/jpeg", "image/png", "image/webp", "audio/webm", "audio/ogg", "audio/mpeg", "audio/mp4", "audio/wav", "audio/aac", "video/mp4"}:
                        abort(404)
                    data = upstream.read(16 * 1024 * 1024 + 1)
                    if len(data) > 16 * 1024 * 1024:
                        abort(413)
                    response = send_file(__import__("io").BytesIO(data), mimetype=content_type, conditional=False)
                    response.headers["Cache-Control"] = "private, no-store"
                    return response
            except Exception:
                abort(404)
        abort(404)

    @app.get("/api/reel-media/<token>")
    def reel_media(token):
        from itsdangerous import BadSignature, SignatureExpired
        from .models import Reel
        from .utils.private_media import load_reel_media_token
        try:
            payload = load_reel_media_token(token, max_age=900)
        except (BadSignature, SignatureExpired):
            abort(404)
        reel = db.session.get(Reel, payload.get("id"))
        if not reel:
            abort(404)
        url = reel.video_url
        if url.startswith("/media/"):
            filename = os.path.basename(url)
            response = send_from_directory(app.config["UPLOAD_FOLDER"], filename, conditional=True)
            response.headers["Cache-Control"] = "private, no-store"
            return response
        if url.startswith("https://") and url.split("/", 3)[2] == "res.cloudinary.com":
            from urllib.request import Request, urlopen
            try:
                with urlopen(Request(url, headers={"User-Agent": "FEGGO-Media-Proxy/1.0"}), timeout=12) as upstream:
                    content_type = upstream.headers.get_content_type()
                    if content_type not in {"video/mp4", "video/webm", "application/octet-stream"}:
                        abort(404)
                    data = upstream.read(50 * 1024 * 1024 + 1)
                    if len(data) > 50 * 1024 * 1024:
                        abort(413)
                    response = send_file(__import__("io").BytesIO(data), mimetype=content_type, conditional=False)
                    response.headers["Cache-Control"] = "private, no-store"
                    return response
            except Exception:
                abort(404)
        abort(404)

    @app.get("/media/<path:filename>")
    def media(filename):
        # Legacy public-media URLs must not bypass the signed message-media route.
        from .models import DirectMessage, GroupMessage, Reel
        if Reel.query.filter_by(video_url="/media/" + os.path.basename(filename)).first():
            abort(404)
        local_url = "/media/" + os.path.basename(filename)
        if DirectMessage.query.filter_by(attachment_url=local_url).first() or GroupMessage.query.filter_by(attachment_url=local_url).first():
            abort(404)
        return send_from_directory(app.config["UPLOAD_FOLDER"], filename, conditional=True)

    @app.after_request
    def security_headers(response):
        response.headers.setdefault("X-Content-Type-Options", "nosniff")
        response.headers.setdefault("X-Frame-Options", "DENY")
        response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
        response.headers.setdefault("Permissions-Policy", "camera=(self), microphone=(self), geolocation=()")
        return response

    @app.errorhandler(404)
    def not_found(_e):
        return jsonify({"error": "Not found."}), 404

    @app.errorhandler(405)
    def not_allowed(_e):
        return jsonify({"error": "Method not allowed."}), 405

    @app.errorhandler(413)
    def too_large(_e):
        return jsonify({"error": "Upload is too large."}), 413

    @app.errorhandler(500)
    def server_error(_e):
        db.session.rollback()
        return jsonify({"error": "Something went wrong on the server."}), 500

    with app.app_context():
        # Render may bring up the private MySQL service a little after the API.
        # Retry transient connection failures during boot; fail fast on schema/programming errors.
        for attempt in range(12):
            try:
                db.create_all()
                break
            except OperationalError:
                db.session.rollback()
                if attempt == 11:
                    raise
                time.sleep(5)

    return app
