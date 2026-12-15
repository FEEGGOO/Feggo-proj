"""Image validation, optimisation and storage.

Photos go to Cloudinary when CLOUDINARY_* is configured. Otherwise they are
optimised with Pillow and saved in backend/uploads (served at /media/<file>).
Only a URL + id is ever stored in the database, never the image itself.
"""
import io
import os
import uuid

from flask import current_app
from PIL import Image, ImageOps, UnidentifiedImageError


class ImageError(Exception):
    """Raised for problems the user can fix (bad type, too big...)."""


def cloudinary_enabled():
    c = current_app.config
    return bool(c["CLOUDINARY_CLOUD_NAME"] and c["CLOUDINARY_API_KEY"] and c["CLOUDINARY_API_SECRET"])


def _cloudinary():
    import cloudinary
    import cloudinary.uploader

    c = current_app.config
    cloudinary.config(
        cloud_name=c["CLOUDINARY_CLOUD_NAME"],
        api_key=c["CLOUDINARY_API_KEY"],
        api_secret=c["CLOUDINARY_API_SECRET"],
        secure=True,
    )
    return cloudinary.uploader


def validate_image(file_storage):
    """Check extension, size and that the bytes really are an image. Returns (bytes, ext)."""
    cfg = current_app.config
    filename = file_storage.filename or ""
    ext = filename.rsplit(".", 1)[-1].lower() if "." in filename else ""
    if ext not in cfg["ALLOWED_EXTENSIONS"]:
        raise ImageError("Unsupported file type. Please use JPG, JPEG, PNG or WebP.")
    data = file_storage.read()
    if not data:
        raise ImageError("The selected file is empty.")
    if len(data) > cfg["MAX_IMAGE_MB"] * 1024 * 1024:
        raise ImageError(f"Each image must be smaller than {cfg['MAX_IMAGE_MB']} MB.")
    try:
        with Image.open(io.BytesIO(data)) as image:
            actual_format = (image.format or "").upper()
            format_extensions = {
                "JPEG": {"jpg", "jpeg"},
                "PNG": {"png"},
                "WEBP": {"webp"},
            }
            if ext not in format_extensions.get(actual_format, set()):
                raise ImageError("The file extension does not match the image content.")
            width, height = image.size
            if width < 1 or height < 1 or width * height > 40_000_000:
                raise ImageError("This image has dimensions that are too large to process.")
            image.verify()
    except ImageError:
        raise
    except (UnidentifiedImageError, OSError, SyntaxError, ValueError):
        raise ImageError("That file is not a valid image.")
    return data, ext


def store_image(data, ext, folder="posts", max_size=1600):
    """Upload/save validated image bytes. Returns {url, public_id, width, height}."""
    if cloudinary_enabled():
        result = _cloudinary().upload(
            io.BytesIO(data), folder=f"ig_project/{folder}", resource_type="image"
        )
        return {
            "url": result["secure_url"],
            "public_id": result["public_id"],
            "width": result.get("width"),
            "height": result.get("height"),
        }

    img = Image.open(io.BytesIO(data))
    img = ImageOps.exif_transpose(img)
    img.thumbnail((max_size, max_size))
    if img.mode not in ("RGB", "RGBA"):
        img = img.convert("RGB")
    name = f"{uuid.uuid4().hex}.webp"
    path = os.path.join(current_app.config["UPLOAD_FOLDER"], name)
    img.save(path, "WEBP", quality=85)
    return {"url": f"/media/{name}", "public_id": name, "width": img.width, "height": img.height}


def delete_image(public_id, url=None):
    """Best-effort delete; never raises."""
    try:
        if url and url.startswith("/media/"):
            path = os.path.join(current_app.config["UPLOAD_FOLDER"], os.path.basename(url))
            if os.path.exists(path):
                os.remove(path)
        elif public_id and cloudinary_enabled():
            _cloudinary().destroy(public_id)
    except Exception as exc:
        print(f"[MEDIA] could not delete {public_id}: {exc}", flush=True)


def validate_audio(file_storage):
    """Validate a short voice-note upload by extension, size and file signature."""
    filename = file_storage.filename or ""
    ext = filename.rsplit(".", 1)[-1].lower() if "." in filename else ""
    allowed = {"webm", "ogg", "mp3", "m4a", "mp4", "wav", "aac"}
    if ext not in allowed:
        raise ImageError("Unsupported audio format. Use WebM, OGG, MP3, M4A, WAV or AAC.")
    data = file_storage.read()
    if not data:
        raise ImageError("The voice note is empty.")
    if len(data) > 15 * 1024 * 1024:
        raise ImageError("Voice notes must be smaller than 15 MB.")
    valid = (
        (ext == "webm" and data.startswith(b"\x1aE\xdf\xa3")) or
        (ext == "ogg" and data.startswith(b"OggS")) or
        (ext == "mp3" and (data.startswith(b"ID3") or (len(data) > 1 and data[0] == 0xff and data[1] & 0xe0 == 0xe0))) or
        (ext in {"m4a", "mp4"} and len(data) > 12 and data[4:8] == b"ftyp") or
        (ext == "wav" and data.startswith(b"RIFF") and data[8:12] == b"WAVE") or
        (ext == "aac" and len(data) > 1 and data[0] == 0xff and data[1] & 0xf6 == 0xf0)
    )
    if not valid:
        raise ImageError("The audio file content does not match its extension.")
    return data, ext


def store_audio(data, ext, folder="messages"):
    """Store validated audio without transcoding; returns a URL and storage id."""
    if cloudinary_enabled():
        result = _cloudinary().upload(
            io.BytesIO(data), folder=f"ig_project/{folder}", resource_type="video",
            format=ext,
        )
        return {"url": result["secure_url"], "public_id": result["public_id"]}
    name = f"{uuid.uuid4().hex}.{ext}"
    path = os.path.join(current_app.config["UPLOAD_FOLDER"], name)
    with open(path, "wb") as target:
        target.write(data)
    return {"url": f"/media/{name}", "public_id": name}


def validate_video(file_storage, max_bytes=50 * 1024 * 1024):
    """Validate MP4/WebM uploads using both extension and container signature."""
    filename = file_storage.filename or ""
    ext = filename.rsplit(".", 1)[-1].lower() if "." in filename else ""
    if ext not in {"mp4", "webm"}:
        raise ImageError("Unsupported video type. Please use MP4 or WebM.")
    data = file_storage.read(max_bytes + 1)
    if not data:
        raise ImageError("The selected video is empty.")
    if len(data) > max_bytes:
        raise ImageError("Videos must be 50 MB or smaller.")
    valid = ((ext == "mp4" and len(data) > 12 and data[4:8] == b"ftyp")
             or (ext == "webm" and data.startswith(b"\x1a\x45\xdf\xa3")))
    if not valid:
        raise ImageError("The video file content does not match its extension.")
    return data, ext


def store_video(data, ext, folder="stories"):
    """Store validated video bytes. Transcoding is intentionally a separate pipeline."""
    if cloudinary_enabled():
        result = _cloudinary().upload(
            io.BytesIO(data), folder=f"feggo/{folder}", resource_type="video"
        )
        return {"url": result["secure_url"], "public_id": result.get("public_id")}
    name = f"{uuid.uuid4().hex}.{ext}"
    path = os.path.join(current_app.config["UPLOAD_FOLDER"], name)
    with open(path, "wb") as target:
        target.write(data)
    return {"url": f"/media/{name}", "public_id": name}


def delete_video(public_id, url=None):
    """Best-effort deletion for video assets."""
    try:
        if url and url.startswith("/media/"):
            path = os.path.join(current_app.config["UPLOAD_FOLDER"], os.path.basename(url))
            if os.path.exists(path):
                os.remove(path)
        elif public_id and cloudinary_enabled():
            _cloudinary().destroy(public_id, resource_type="video")
    except Exception as exc:
        print(f"[MEDIA] could not remove video {public_id}: {exc}", flush=True)
