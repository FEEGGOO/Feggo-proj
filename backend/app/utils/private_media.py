"""Short-lived bearer links for private direct/group message attachments."""
from flask import current_app, request
from itsdangerous import URLSafeTimedSerializer


def _serializer():
    return URLSafeTimedSerializer(current_app.config["SECRET_KEY"], salt="gather-private-message-media-v1")


def message_media_url(kind, message_id):
    token = _serializer().dumps({"kind": kind, "id": int(message_id)})
    return "/api/private-media/" + token


def load_message_media_token(token, max_age=300):
    return _serializer().loads(token, max_age=max_age)


def reel_media_url(reel_id):
    """Issue a short-lived bearer URL only while serializing an authorized Reel."""
    token = URLSafeTimedSerializer(current_app.config["SECRET_KEY"], salt="feggo-reel-media-v1").dumps({"id": int(reel_id)})
    return "/api/reel-media/" + token


def load_reel_media_token(token, max_age=900):
    return URLSafeTimedSerializer(current_app.config["SECRET_KEY"], salt="feggo-reel-media-v1").loads(token, max_age=max_age)
