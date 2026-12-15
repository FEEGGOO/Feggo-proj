import re

from flask import Blueprint, current_app, g, jsonify
from flask_jwt_extended import create_access_token, get_jwt
from itsdangerous import BadSignature, SignatureExpired, URLSafeTimedSerializer
from sqlalchemy import or_
from sqlalchemy.exc import IntegrityError

from ..extensions import db
from ..helpers import delete_user_account, error, get_data, login_required
from ..models import CallSession, CallSignal, Profile, TokenBlocklist, User, utcnow
from ..serializers import user_full
from ..utils.email import send_email

bp = Blueprint("auth", __name__, url_prefix="/api/auth")

USERNAME_RE = re.compile(r"^[a-z][a-z0-9_.]{2,29}$")
EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
RESERVED_USERNAMES = {"profile", "suggestions", "requests", "me", "admin", "settings", "explore"}


def _serializer():
    return URLSafeTimedSerializer(current_app.config["SECRET_KEY"])


def _validate_username(username):
    if not USERNAME_RE.match(username):
        return "Username must be 3-30 characters: letters, numbers, dots or underscores, starting with a letter."
    if username in RESERVED_USERNAMES:
        return "That username is reserved."
    return None


def _send_verification(user):
    token = _serializer().dumps(user.email, salt="email-verify")
    link = f"{current_app.config['FRONTEND_URL']}/verify-email?token={token}"
    send_email(
        user.email,
        "Verify your FEGGO PROJ email",
        f"Hi {user.username},\n\nConfirm your email by opening this link:\n{link}\n\n"
        f"(Or paste this code in the app: {token})\n",
    )


def _token_response(user, status=200):
    token = create_access_token(identity=str(user.id), additional_claims={"sv": user.session_version})
    return jsonify({"access_token": token, "user": user_full(user, user)}), status


def _end_active_calls(user_id):
    calls = CallSession.query.filter(
        or_(CallSession.caller_id == user_id, CallSession.callee_id == user_id),
        CallSession.status.in_(["ringing", "active"]),
    ).all()
    for call in calls:
        call.status = "ended"
        call.ended_at = utcnow()
        call.updated_at = utcnow()
        CallSignal.query.filter_by(call_id=call.id).delete(synchronize_session=False)


@bp.post("/register")
def register():
    data = get_data()
    configured_invite_code = (current_app.config.get("INVITE_CODE") or "").strip()
    supplied_invite_code = (data.get("invite_code") or "").strip()
    # Invitation codes are optional: public/non-family users may register without one.
    # If a code is supplied, it must match the configured family code.
    if supplied_invite_code and supplied_invite_code != configured_invite_code:
        return error("That family invitation code is not valid.", 403)
    username = (data.get("username") or "").strip().lower()
    email = (data.get("email") or "").strip().lower()
    password = data.get("password") or ""
    full_name = (data.get("full_name") or "").strip()[:80]

    msg = _validate_username(username)
    if msg:
        return error(msg)
    if not EMAIL_RE.match(email) or len(email) > 255:
        return error("Please enter a valid email address.")
    if len(password) < 8:
        return error("Password must be at least 8 characters.")

    if User.query.filter_by(username=username).first():
        return error("That username is already taken.", 409)
    if User.query.filter_by(email=email).first():
        return error("An account with that email already exists.", 409)

    user = User(username=username, email=email)
    user.set_password(password)
    try:
        db.session.add(user)
        db.session.flush()
        db.session.add(Profile(user_id=user.id, full_name=full_name))
        db.session.commit()
    except IntegrityError:
        db.session.rollback()
        return error("Username or email already in use.", 409)

    _send_verification(user)

    if current_app.config["REQUIRE_EMAIL_VERIFICATION"]:
        return jsonify({"message": "Account created. Check your email to verify it, then log in."}), 201
    return _token_response(user, 201)


@bp.post("/login")
def login():
    data = get_data()
    identifier = (data.get("identifier") or data.get("username") or data.get("email") or "").strip().lower()
    password = data.get("password") or ""
    if not identifier or not password:
        return error("Enter your username/email and password.")

    user = User.query.filter((User.username == identifier) | (User.email == identifier)).first()
    if not user or not user.check_password(password):
        return error("Incorrect username/email or password.", 401)
    if current_app.config["REQUIRE_EMAIL_VERIFICATION"] and not user.is_verified:
        return error("Please verify your email before logging in.", 403)

    if not user.is_active:  # logging back in re-activates a deactivated account
        user.is_active = True
        db.session.commit()
    return _token_response(user)


@bp.post("/logout")
@login_required
def logout():
    _end_active_calls(g.me.id)
    db.session.add(TokenBlocklist(jti=get_jwt()["jti"]))
    db.session.commit()
    return jsonify({"message": "Logged out."})


@bp.get("/me")
@login_required
def me():
    return jsonify({"user": user_full(g.me, g.me)})


@bp.post("/verify-email")
def verify_email():
    token = (get_data().get("token") or "").strip()
    try:
        email = _serializer().loads(token, salt="email-verify", max_age=60 * 60 * 24 * 3)
    except SignatureExpired:
        return error("This verification link has expired. Request a new one.", 400)
    except BadSignature:
        return error("Invalid verification link.", 400)
    user = User.query.filter_by(email=email).first()
    if not user:
        return error("Invalid verification link.", 400)
    user.is_verified = True
    db.session.commit()
    return jsonify({"message": "Email verified. Thank you!"})


@bp.post("/resend-verification")
@login_required
def resend_verification():
    if g.me.is_verified:
        return jsonify({"message": "Your email is already verified."})
    _send_verification(g.me)
    return jsonify({"message": "Verification email sent."})


@bp.post("/forgot-password")
def forgot_password():
    email = (get_data().get("email") or "").strip().lower()
    user = User.query.filter_by(email=email).first()
    if user:
        token = _serializer().dumps({"id": user.id, "h": user.password_hash[-10:]}, salt="pw-reset")
        link = f"{current_app.config['FRONTEND_URL']}/reset-password?token={token}"
        send_email(
            user.email,
            "Reset your IG Project password",
            f"Hi {user.username},\n\nReset your password here (valid for 1 hour):\n{link}\n\n"
            f"(Or paste this code in the app: {token})\n\nIf you did not ask for this, ignore this email.",
        )
    # same answer either way so nobody can discover which emails exist
    return jsonify({"message": "If that email has an account, a reset link has been sent."})


@bp.post("/reset-password")
def reset_password():
    data = get_data()
    token = (data.get("token") or "").strip()
    password = data.get("password") or ""
    if len(password) < 8:
        return error("Password must be at least 8 characters.")
    try:
        payload = _serializer().loads(token, salt="pw-reset", max_age=3600)
    except SignatureExpired:
        return error("This reset code has expired. Request a new one.")
    except BadSignature:
        return error("Invalid reset code.")
    user = db.session.get(User, payload["id"])
    if not user or user.password_hash[-10:] != payload["h"]:  # already used
        return error("Invalid or already used reset code.")
    user.set_password(password)
    user.session_version += 1
    db.session.commit()
    return jsonify({"message": "Password updated. You can log in now."})


@bp.put("/account")
@login_required
def update_account():
    """Change email and/or password. Always needs the current password."""
    data = get_data()
    me = g.me
    if not me.check_password(data.get("current_password") or ""):
        return error("Current password is incorrect.", 403)

    new_email = (data.get("email") or "").strip().lower()
    new_password = data.get("new_password") or ""

    if new_email and new_email != me.email:
        if not EMAIL_RE.match(new_email):
            return error("Please enter a valid email address.")
        if User.query.filter(User.email == new_email, User.id != me.id).first():
            return error("That email is already in use.", 409)
        me.email = new_email
        me.is_verified = False
        _send_verification(me)
    if new_password:
        if len(new_password) < 8:
            return error("New password must be at least 8 characters.")
        me.set_password(new_password)
        me.session_version += 1
    db.session.commit()
    return jsonify({"user": user_full(me, me)})


@bp.post("/deactivate")
@login_required
def deactivate():
    if not g.me.check_password(get_data().get("password") or ""):
        return error("Password is incorrect.", 403)
    _end_active_calls(g.me.id)
    g.me.is_active = False
    g.me.session_version += 1
    db.session.add(TokenBlocklist(jti=get_jwt()["jti"]))
    db.session.commit()
    return jsonify({"message": "Account deactivated. Log in again any time to reactivate it."})


@bp.delete("/account")
@login_required
def delete_account():
    if not g.me.check_password(get_data().get("password") or ""):
        return error("Password is incorrect.", 403)
    delete_user_account(g.me)
    return jsonify({"message": "Account permanently deleted."})
