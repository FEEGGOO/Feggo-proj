from flask import Blueprint, g, jsonify, request
from sqlalchemy import desc

from ..extensions import db
from ..helpers import error, login_required
from ..models import AdminUser, ModerationReport, ContentReport, AuditLog, User

bp = Blueprint("admin", __name__, url_prefix="/api/admin")
REPORT_STATES = {"open", "reviewing", "resolved", "dismissed"}


def _require_admin():
    if not AdminUser.query.filter_by(user_id=g.me.id).first():
        return error("Administrator access required.", 403)
    return None


@bp.get("/overview")
@login_required
def overview():
    denied = _require_admin()
    if denied:
        return denied
    return jsonify({
        "users": User.query.count(),
        "active_users": User.query.filter_by(is_active=True).count(),
        "open_reports": ModerationReport.query.filter_by(status="open").count(),
        "reports_under_review": ModerationReport.query.filter_by(status="reviewing").count(),
        "content_reports_open": ContentReport.query.filter_by(status="open").count(),
    })


@bp.get("/reports")
@login_required
def reports():
    denied = _require_admin()
    if denied:
        return denied
    status = (request.args.get("status") or "open").strip().lower()
    if status not in REPORT_STATES and status != "all":
        return error("Invalid report status.")
    page = max(1, request.args.get("page", 1, type=int) or 1)
    per_page = min(50, max(1, request.args.get("per_page", 20, type=int) or 20))
    query = ModerationReport.query
    if status != "all":
        query = query.filter_by(status=status)
    rows = query.order_by(desc(ModerationReport.created_at)).offset((page - 1) * per_page).limit(per_page).all()
    return jsonify({"reports": [{
        "id": row.id, "reporter": row.reporter.username if row.reporter else None,
        "reported_user": row.reported_user.username if row.reported_user else None,
        "post_id": row.post_id, "reason": row.reason, "details": row.details,
        "status": row.status, "created_at": row.created_at.isoformat() + "Z",
    } for row in rows], "page": page, "per_page": per_page})


@bp.patch("/reports/<int:report_id>")
@login_required
def update_report(report_id):
    denied = _require_admin()
    if denied:
        return denied
    row = db.session.get(ModerationReport, report_id)
    if not row:
        return error("Report not found.", 404)
    data = request.get_json(silent=True) or {}
    status = str(data.get("status", "")).strip().lower()
    if status not in REPORT_STATES:
        return error("Status must be open, reviewing, resolved or dismissed.")
    row.status = status
    db.session.commit()
    return jsonify({"report": {"id": row.id, "status": row.status}})


@bp.patch("/users/<int:user_id>/status")
@login_required
def update_user_status(user_id):
    denied = _require_admin()
    if denied:
        return denied
    target = db.session.get(User, user_id)
    if not target:
        return error("User not found.", 404)
    if target.id == g.me.id or AdminUser.query.filter_by(user_id=target.id).first():
        return error("You cannot suspend yourself or another administrator.", 403)
    data = request.get_json(silent=True) or {}
    if not isinstance(data.get("is_active"), bool):
        return error("is_active must be true or false.")
    if target.is_active != data["is_active"]:
        target.is_active = data["is_active"]
        target.session_version += 1
    db.session.commit()
    return jsonify({"user": {"id": target.id, "username": target.username, "is_active": target.is_active}})


@bp.get("/content-reports")
@login_required
def content_reports():
    denied = _require_admin()
    if denied:
        return denied
    status = (request.args.get("status") or "open").strip().lower()
    query = ContentReport.query
    if status != "all":
        query = query.filter_by(status=status)
    rows = query.order_by(ContentReport.created_at.desc()).limit(100).all()
    return jsonify({"reports": [{"id": r.id, "content_type": r.content_type, "content_id": r.content_id,
        "reporter": r.reporter.username if r.reporter else None, "reason": r.reason, "details": r.details,
        "status": r.status, "created_at": r.created_at.isoformat() + "Z"} for r in rows]})


@bp.patch("/content-reports/<int:report_id>")
@login_required
def update_content_report(report_id):
    denied = _require_admin()
    if denied:
        return denied
    row = db.session.get(ContentReport, report_id)
    if not row:
        return error("Content report not found.", 404)
    status = str((request.get_json(silent=True) or {}).get("status", "")).lower()
    if status not in REPORT_STATES:
        return error("Invalid report status.", 400)
    row.status = status
    db.session.add(AuditLog(actor_id=g.me.id, action="content_report.updated", target_type=row.content_type, target_id=row.content_id, details=f"report={row.id};status={status}"))
    db.session.commit()
    return jsonify({"report": {"id": row.id, "status": row.status}})


@bp.get("/audit-logs")
@login_required
def audit_logs():
    denied = _require_admin()
    if denied:
        return denied
    page = max(1, request.args.get("page", 1, type=int) or 1)
    rows = AuditLog.query.order_by(AuditLog.created_at.desc()).offset((page - 1) * 50).limit(50).all()
    return jsonify({"logs": [{"id": x.id, "actor": x.actor.username if x.actor else None, "action": x.action,
        "target_type": x.target_type, "target_id": x.target_id, "details": x.details,
        "created_at": x.created_at.isoformat() + "Z"} for x in rows], "page": page})
