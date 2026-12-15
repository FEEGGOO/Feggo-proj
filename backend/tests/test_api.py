"""End-to-end smoke test of the whole API.  Run:  python tests/test_api.py
Uses a throw-away SQLite database, so it never touches your MySQL data."""
import io
import os
import sys
import tempfile

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from PIL import Image  # noqa: E402

from config import Config  # noqa: E402


class TestConfig(Config):
    TESTING = True
    SQLALCHEMY_DATABASE_URI = "sqlite:///" + os.path.join(tempfile.mkdtemp(), "test.db")
    UPLOAD_FOLDER = tempfile.mkdtemp()
    CLOUDINARY_CLOUD_NAME = ""
    REQUIRE_EMAIL_VERIFICATION = False


from app import create_app  # noqa: E402
from app.extensions import db  # noqa: E402

app = create_app(TestConfig)
client = app.test_client()
passed = 0


def check(label, cond):
    global passed
    if not cond:
        print(f"FAIL  {label}")
        sys.exit(1)
    passed += 1
    print(f"ok    {label}")


def png(color=(200, 80, 80), name="pic.png"):
    buf = io.BytesIO()
    Image.new("RGB", (400, 300), color).save(buf, "PNG")
    buf.seek(0)
    return (buf, name)


def auth(token):
    return {"Authorization": f"Bearer {token}"}


# ---- nobody gets in without an account ----
for path in ("/api/posts", "/api/users/profile", "/api/notifications", "/api/search?q=a", "/api/posts/explore", "/api/calls", "/api/calls/ice-servers"):
    r = client.get(path)
    check(f"anonymous blocked: GET {path} -> 401", r.status_code == 401)
check("fake token blocked", client.get("/api/posts", headers=auth("abc.def.ghi")).status_code == 401)

# ---- register / login ----
r = client.post("/api/auth/register", json={"username": "sofia", "email": "s@x.com", "password": "short"})
check("short password rejected", r.status_code == 400)
r = client.post("/api/auth/register", json={"username": "sofia", "email": "s@x.com", "password": "password123", "full_name": "Sofia"})
check("register sofia", r.status_code == 201)
t1 = r.get_json()["access_token"]
r = client.post("/api/auth/register", json={"username": "SOFIA", "email": "other@x.com", "password": "password123"})
check("duplicate username blocked", r.status_code == 409)
r = client.post("/api/auth/register", json={"username": "other", "email": "s@x.com", "password": "password123"})
check("duplicate email blocked", r.status_code == 409)
t2 = client.post("/api/auth/register", json={"username": "elena", "email": "e@x.com", "password": "password123", "full_name": "Elena Rossi"}).get_json()["access_token"]
r = client.post("/api/auth/login", json={"identifier": "elena", "password": "wrong"})
check("wrong password rejected", r.status_code == 401)
r = client.post("/api/auth/login", json={"identifier": "e@x.com", "password": "password123"})
check("login by email", r.status_code == 200)

# ---- posts ----
r = client.post("/api/posts", headers=auth(t2), data={"caption": "Taking the long way home"}, content_type="multipart/form-data")
check("post without photo rejected", r.status_code == 400)
r = client.post("/api/posts", headers=auth(t2), data={"caption": "bad", "images": (io.BytesIO(b"hello"), "x.txt")}, content_type="multipart/form-data")
check("unsupported file rejected", r.status_code == 400)
r = client.post("/api/posts", headers=auth(t2), data={"caption": "fake", "images": (io.BytesIO(b"not an image"), "x.png")}, content_type="multipart/form-data")
check("fake image rejected", r.status_code == 400)
r = client.post(
    "/api/posts",
    headers=auth(t2),
    data={"caption": "mismatched extension", "images": [png(name="mismatch.jpg")]},
    content_type="multipart/form-data",
)
check("image extension/content mismatch rejected", r.status_code == 400)
r = client.post(
    "/api/posts",
    headers=auth(t2),
    data={"caption": "Taking the long way home. Always.", "images": [png(name="a.png"), png((10, 120, 200), "b.png")]},
    content_type="multipart/form-data",
)
check("create post with 2 photos", r.status_code == 201 and len(r.get_json()["post"]["images"]) == 2)
post = r.get_json()["post"]
pid = post["id"]
check("image url is absolute", post["images"][0]["url"].startswith("http"))

# ---- likes / comments / save / repost ----
check("like", client.post(f"/api/posts/{pid}/like", headers=auth(t1)).get_json()["likes_count"] == 1)
check("duplicate like ignored", client.post(f"/api/posts/{pid}/like", headers=auth(t1)).get_json()["likes_count"] == 1)
check("unlike", client.delete(f"/api/posts/{pid}/like", headers=auth(t1)).get_json()["likes_count"] == 0)
client.post(f"/api/posts/{pid}/like", headers=auth(t1))
r = client.post(f"/api/posts/{pid}/comments", headers=auth(t1), json={"body": "Beautiful!"})
check("comment", r.status_code == 201)
cid = r.get_json()["comment"]["id"]
check("empty comment rejected", client.post(f"/api/posts/{pid}/comments", headers=auth(t1), json={"body": "  "}).status_code == 400)
check("list comments", len(client.get(f"/api/posts/{pid}/comments", headers=auth(t1)).get_json()["comments"]) == 1)
check("save post", client.post(f"/api/posts/{pid}/save", headers=auth(t1)).status_code == 200)
check("saved list", len(client.get("/api/posts/saved", headers=auth(t1)).get_json()["posts"]) == 1)
check("cannot repost own post", client.post(f"/api/posts/{pid}/repost", headers=auth(t2)).status_code == 400)
check("repost", client.post(f"/api/posts/{pid}/repost", headers=auth(t1)).get_json()["reposts_count"] == 1)

# ---- follow ----
check("cannot follow self", client.post("/api/users/sofia/follow", headers=auth(t1)).status_code == 400)
check("follow", client.post("/api/users/elena/follow", headers=auth(t1)).get_json()["follow_status"] == "following")
check("duplicate follow harmless", client.post("/api/users/elena/follow", headers=auth(t1)).status_code == 200)
prof = client.get("/api/users/elena", headers=auth(t1)).get_json()["user"]
check("follower count = 1, posts = 1", prof["followers_count"] == 1 and prof["posts_count"] == 1 and prof["follow_status"] == "following")
check("followers list", client.get("/api/users/elena/followers", headers=auth(t1)).get_json()["users"][0]["username"] == "sofia")

# ---- feeds ----
feed = client.get("/api/posts?scope=following", headers=auth(t1)).get_json()["posts"]
check("following feed shows elena's post", any(p["id"] == pid for p in feed))
check("for-you feed", len(client.get("/api/posts", headers=auth(t1)).get_json()["posts"]) >= 1)
check("explore excludes followed", len(client.get("/api/posts/explore", headers=auth(t1)).get_json()["posts"]) == 0)
check("suggestions exclude followed", all(u["username"] != "elena" for u in client.get("/api/users/suggestions", headers=auth(t1)).get_json()["users"]))
check("user posts", len(client.get("/api/users/elena/posts", headers=auth(t1)).get_json()["posts"]) == 1)
check("user reposts", len(client.get("/api/users/sofia/reposts", headers=auth(t2)).get_json()["posts"]) == 1)

# ---- notifications ----
n = client.get("/api/notifications", headers=auth(t2)).get_json()
types = {x["type"] for x in n["notifications"]}
check("elena notified: follow, like, comment, repost", {"follow", "like", "comment", "repost"} <= types)
check("unread count", n["unread_count"] >= 4)
client.post("/api/notifications/read-all", headers=auth(t2))
check("mark all read", client.get("/api/notifications/unread-count", headers=auth(t2)).get_json()["unread_count"] == 0)
check("invalid Expo token rejected", client.post("/api/notifications/devices", headers=auth(t1), json={"expo_push_token": "not-a-token", "platform": "android"}).status_code == 400)
expo_token = "ExponentPushToken[gather-test-device]"
check("register Expo push device", client.post("/api/notifications/devices", headers=auth(t1), json={"expo_push_token": expo_token, "platform": "android"}).status_code == 200)
check("re-register Expo push device is idempotent", client.post("/api/notifications/devices", headers=auth(t1), json={"expo_push_token": expo_token, "platform": "android"}).status_code == 200)
check("unregister Expo push device", client.delete("/api/notifications/devices", headers=auth(t1), json={"expo_push_token": expo_token}).status_code == 200)

# ---- search ----
s = client.get("/api/search?q=eLe", headers=auth(t1)).get_json()
check("search users (case-insensitive)", s["users"] and s["users"][0]["username"] == "elena")
check("search posts by caption", len(client.get("/api/search?q=long way", headers=auth(t1)).get_json()["posts"]) == 1)

# ---- profile editing ----
r = client.put("/api/users/profile", headers=auth(t1), data={"bio": "Hello there", "full_name": "Sofia B", "profile_picture": png(name="me.png")}, content_type="multipart/form-data")
u = r.get_json()["user"]
check("edit profile + avatar", r.status_code == 200 and u["bio"] == "Hello there" and u["profile_picture"])

# ---- private account + follow requests ----
t3 = client.post("/api/auth/register", json={"username": "olive", "email": "o@x.com", "password": "password123"}).get_json()["access_token"]
client.put("/api/users/profile", headers=auth(t3), json={"is_private": True})
client.post("/api/posts", headers=auth(t3), data={"caption": "secret studio", "images": png(name="p.png")}, content_type="multipart/form-data")
check("private posts hidden from strangers", client.get("/api/users/olive/posts", headers=auth(t1)).get_json()["private"] is True)
check("private posts not searchable", len(client.get("/api/search?q=secret", headers=auth(t1)).get_json()["posts"]) == 0)
check("follow private -> requested", client.post("/api/users/olive/follow", headers=auth(t1)).get_json()["follow_status"] == "requested")
check("request listed", client.get("/api/users/requests", headers=auth(t3)).get_json()["users"][0]["username"] == "sofia")
check("accept request", client.post("/api/users/requests/sofia/accept", headers=auth(t3)).status_code == 200)
check("private posts visible after accept", len(client.get("/api/users/olive/posts", headers=auth(t1)).get_json()["posts"]) == 1)

# ---- administrator-only moderation console API ----
from app.models import AdminUser
elena_id = client.get("/api/users/elena", headers=auth(t1)).get_json()["user"]["id"]
with app.app_context():
    sofia_id = client.get("/api/auth/me", headers=auth(t1)).get_json()["user"]["id"]
    db.session.add(AdminUser(user_id=sofia_id))
    db.session.commit()
check("ordinary user cannot access admin overview", client.get("/api/admin/overview", headers=auth(t2)).status_code == 403)
check("admin overview counters", client.get("/api/admin/overview", headers=auth(t1)).status_code == 200)
check("admin lists open reports", client.get("/api/admin/reports", headers=auth(t1)).status_code == 200)
check("admin cannot suspend self", client.patch(f"/api/admin/users/{sofia_id}/status", headers=auth(t1), json={"is_active": False}).status_code == 403)
check("admin suspends account", client.patch(f"/api/admin/users/{elena_id}/status", headers=auth(t1), json={"is_active": False}).status_code == 200)
check("admin reactivates account", client.patch(f"/api/admin/users/{elena_id}/status", headers=auth(t1), json={"is_active": True}).status_code == 200)
check("suspension permanently revokes prior device token", client.get("/api/auth/me", headers=auth(t2)).status_code == 401)
t2 = client.post("/api/auth/login", json={"identifier": "elena", "password": "password123"}).get_json()["access_token"]
check("reactivated account can establish a fresh session", client.get("/api/auth/me", headers=auth(t2)).status_code == 200)

# ---- blocking and safety reports ----
elena_id = client.get("/api/users/elena", headers=auth(t1)).get_json()["user"]["id"]
check("block self rejected", client.post("/api/users/sofia/block", headers=auth(t1)).status_code == 400)
check("block family member", client.post("/api/users/elena/block", headers=auth(t1)).status_code == 201)
check("blocked profile hidden", client.get("/api/users/elena", headers=auth(t1)).status_code == 404)
check("blocked account excluded from search", all(u["username"] != "elena" for u in client.get("/api/search?q=elena&type=users", headers=auth(t1)).get_json()["users"]))
check("blocked account excluded from suggestions", all(u["username"] != "elena" for u in client.get("/api/users/suggestions", headers=auth(t1)).get_json()["users"]))
check("blocked member cannot be followed", client.post("/api/users/elena/follow", headers=auth(t1)).status_code == 403)
check("blocked account cannot start a call", client.post("/api/calls", headers=auth(t1), json={"user_id": elena_id, "mode": "audio"}).status_code == 404)
check("blocked account cannot receive a direct message", client.post("/api/messages/elena", headers=auth(t1), json={"body": "blocked test"}).status_code == 404)
check("block list includes member", any(u["username"] == "elena" for u in client.get("/api/users/blocks", headers=auth(t1)).get_json()["users"]))
report_response = client.post("/api/users/elena/report", headers=auth(t1), json={"reason": "harassment", "details": "Test report"})
check("submit safety report", report_response.status_code == 201)
report_id = report_response.get_json()["report"]["id"]
check("admin rejects invalid report status", client.patch(f"/api/admin/reports/{report_id}", headers=auth(t1), json={"status": "ban"}).status_code == 400)
check("admin moves report to review", client.patch(f"/api/admin/reports/{report_id}", headers=auth(t1), json={"status": "reviewing"}).get_json()["report"]["status"] == "reviewing")
check("admin resolves report", client.patch(f"/api/admin/reports/{report_id}", headers=auth(t1), json={"status": "resolved"}).get_json()["report"]["status"] == "resolved")
check("invalid report reason rejected", client.post("/api/users/elena/report", headers=auth(t1), json={"reason": "invalid"}).status_code == 400)
check("unblock member", client.delete("/api/users/elena/block", headers=auth(t1)).status_code == 200)
check("profile visible after unblock", client.get("/api/users/elena", headers=auth(t1)).status_code == 200)
check("follow restored after unblock", client.post("/api/users/elena/follow", headers=auth(t1)).status_code == 201)
r = client.post("/api/messages/elena", headers=auth(t1), json={"body": "Hello from Gather"})
check("send direct message", r.status_code == 201 and r.get_json()["message"]["body"] == "Hello from Gather")
r = client.post("/api/messages/elena", headers=auth(t1), data={"body": "", "image": png(name="message.png")}, content_type="multipart/form-data")
check("send direct image attachment", r.status_code == 201 and r.get_json()["message"]["attachment_type"] == "image")
r = client.post("/api/messages/elena", headers=auth(t1), data={"body": "", "image": (io.BytesIO(b"not an image"), "bad.png")}, content_type="multipart/form-data")
check("reject invalid direct message image", r.status_code == 400)
direct_attachment = client.get("/api/messages/sofia", headers=auth(t2)).get_json()["messages"][-1]["attachment_url"]
check("direct image visible through signed media URL", direct_attachment and "/api/private-media/" in direct_attachment)
private_path = "/api/private-media/" + direct_attachment.rsplit("/", 1)[-1]
check("signed direct media is readable without exposing raw storage URL", client.get(private_path).status_code == 200)
check("legacy direct media URL is blocked", client.get("/media/" + direct_attachment.rsplit("/", 1)[-1]).status_code == 404)
r = client.post("/api/messages/elena", headers=auth(t1), data={"body": "", "audio": (io.BytesIO(b"\x1aE\xdf\xa3" + b"\x00" * 128), "note.webm")}, content_type="multipart/form-data")
check("send direct voice note", r.status_code == 201 and r.get_json()["message"]["attachment_type"] == "audio")
r = client.post("/api/messages/elena", headers=auth(t1), data={"body": "", "audio": (io.BytesIO(b"not audio"), "fake.webm")}, content_type="multipart/form-data")
check("reject invalid direct voice note", r.status_code == 400)

# ---- 24-hour image stories ----
r = client.post("/api/stories", headers=auth(t2), data={"caption": "A family moment", "image": png(name="story.png")}, content_type="multipart/form-data")
check("create image story", r.status_code == 201 and r.get_json()["story"]["caption"] == "A family moment")
story_id = r.get_json()["story"]["id"]
story_list = client.get("/api/stories", headers=auth(t1)).get_json()["users"]
check("accepted follower can see story", any(s["id"] == story_id for group in story_list for s in group["stories"]))
check("story view recorded", client.post(f"/api/stories/{story_id}/view", headers=auth(t1)).status_code == 200)
check("non-owner cannot delete story", client.delete(f"/api/stories/{story_id}", headers=auth(t1)).status_code == 403)
check("story owner can delete story", client.delete(f"/api/stories/{story_id}", headers=auth(t2)).status_code == 200)

# ---- family group messaging ----
r = client.post("/api/groups", headers=auth(t1), json={"name": "Family Circle", "usernames": ["elena"]})
check("create family group", r.status_code == 201 and r.get_json()["group"]["name"] == "Family Circle")
group_id = r.get_json()["group"]["id"]
check("group appears in member list", len(client.get("/api/groups", headers=auth(t1)).get_json()["groups"]) == 1)
check("group member reads group", client.get(f"/api/groups/{group_id}", headers=auth(t2)).status_code == 200)
r = client.post(f"/api/groups/{group_id}/messages", headers=auth(t1), json={"body": "Hello family!"})
check("send group message", r.status_code == 201 and r.get_json()["message"]["body"] == "Hello family!")
check("group member receives message", len(client.get(f"/api/groups/{group_id}", headers=auth(t2)).get_json()["messages"]) == 1)
r = client.post(f"/api/groups/{group_id}/messages", headers=auth(t1), data={"body": "", "image": png(name="group-message.png")}, content_type="multipart/form-data")
check("send group image attachment", r.status_code == 201 and r.get_json()["message"]["attachment_type"] == "image")
group_attachment = client.get(f"/api/groups/{group_id}", headers=auth(t2)).get_json()["messages"][-1]["attachment_url"]
check("group image delivered by signed media URL", group_attachment and "/api/private-media/" in group_attachment)
group_private_path = "/api/private-media/" + group_attachment.rsplit("/", 1)[-1]
check("group signed media readable", client.get(group_private_path).status_code == 200)
r = client.post(f"/api/groups/{group_id}/messages", headers=auth(t1), data={"body": "", "audio": (io.BytesIO(b"OggS" + b"\x00" * 128), "family.ogg")}, content_type="multipart/form-data")
check("send group voice note", r.status_code == 201 and r.get_json()["message"]["attachment_type"] == "audio")
check("non-member cannot read group", client.get(f"/api/groups/{group_id}", headers=auth(t3)).status_code == 404)
check("invalid signed media token rejected", client.get("/api/private-media/not-a-valid-token").status_code == 404)
check("non-member cannot send group message", client.post(f"/api/groups/{group_id}/messages", headers=auth(t3), json={"body": "Intrusion"}).status_code == 404)
check("unconnected user cannot be added", client.post("/api/groups", headers=auth(t1), json={"name": "Invalid group", "usernames": ["olive"]}).status_code == 403)

# ---- one-to-one audio/video call signalling ----
elena_id = client.get("/api/users/elena", headers=auth(t1)).get_json()["user"]["id"]
check("authenticated ICE configuration", client.get("/api/calls/ice-servers", headers=auth(t1)).get_json()["ice_servers"][0]["urls"].startswith("stun:"))
check("start video call", client.post("/api/calls", headers=auth(t1), json={"user_id": elena_id, "mode": "video"}).status_code == 201)
call = client.get("/api/calls", headers=auth(t2)).get_json()["calls"][0]
call_id = call["id"]
check("callee receives incoming call", call["direction"] == "incoming" and call["status"] == "ringing")
check("callee answers call", client.post(f"/api/calls/{call_id}/answer", headers=auth(t2)).status_code == 200)
check("caller cannot answer own call", client.post(f"/api/calls/{call_id}/answer", headers=auth(t1)).status_code == 404)
check("caller sends WebRTC offer", client.post(f"/api/calls/{call_id}/signals", headers=auth(t1), json={"kind": "offer", "payload": {"type": "offer", "sdp": "test-sdp"}}).status_code == 201)
check("callee receives offer", client.get(f"/api/calls/{call_id}/signals", headers=auth(t2)).get_json()["signals"][0]["kind"] == "offer")
check("non-participant cannot read call", client.get(f"/api/calls/{call_id}/signals", headers=auth(t3)).status_code == 404)
check("end call", client.post(f"/api/calls/{call_id}/end", headers=auth(t2)).status_code == 200)
check("ended call disappears from active list", client.get("/api/calls", headers=auth(t1)).get_json()["calls"] == [])
history = client.get("/api/calls/history", headers=auth(t1)).get_json()["calls"]
check("caller can view completed call history", len(history) == 1 and history[0]["status"] == "ended" and history[0]["other_user"]["username"] == "elena")
check("callee can view completed call history", len(client.get("/api/calls/history", headers=auth(t2)).get_json()["calls"]) == 1)
check("non-participant has no call history", client.get("/api/calls/history", headers=auth(t3)).get_json()["calls"] == [])
my_id = client.get("/api/auth/me", headers=auth(t1)).get_json()["user"]["id"]
check("self-call rejected", client.post("/api/calls", headers=auth(t1), json={"user_id": my_id, "mode": "audio"}).status_code == 400)

# ---- permissions ----
check("cannot delete others' post", client.delete(f"/api/posts/{pid}", headers=auth(t1)).status_code == 403)
check("cannot edit others' post", client.put(f"/api/posts/{pid}", headers=auth(t1), json={"caption": "x"}).status_code == 403)
check("owner edits caption", client.put(f"/api/posts/{pid}", headers=auth(t2), json={"caption": "New caption"}).get_json()["post"]["caption"] == "New caption")
check("post owner can remove a comment", client.delete(f"/api/comments/{cid}", headers=auth(t2)).status_code == 200)

# ---- password reset ----
import re  # noqa: E402
from contextlib import redirect_stdout  # noqa: E402

buf = io.StringIO()
with redirect_stdout(buf):
    client.post("/api/auth/forgot-password", json={"email": "s@x.com"})
token = re.search(r"paste this code in the app: (\S+)\)", buf.getvalue()).group(1)
check("reset password", client.post("/api/auth/reset-password", json={"token": token, "password": "newpassword1"}).status_code == 200)
check("password reset revokes old sessions", client.get("/api/auth/me", headers=auth(t1)).status_code == 401)
check("reset code single-use", client.post("/api/auth/reset-password", json={"token": token, "password": "another123"}).status_code == 400)
r = client.post("/api/auth/login", json={"identifier": "sofia", "password": "newpassword1"})
check("login with new password", r.status_code == 200)
t1 = r.get_json()["access_token"]

# ---- logout invalidates the token ----
active_call = client.post("/api/calls", headers=auth(t1), json={"user_id": elena_id, "mode": "audio"}).get_json()["call"]
check("logout", client.post("/api/auth/logout", headers=auth(t1)).status_code == 200)
check("logout ends active calls", client.get("/api/calls", headers=auth(t2)).get_json()["calls"] == [])
check("token dead after logout", client.get("/api/posts", headers=auth(t1)).status_code == 401)
t1 = client.post("/api/auth/login", json={"identifier": "sofia", "password": "newpassword1"}).get_json()["access_token"]

# ---- delete post / deactivate / delete account ----
check("delete post", client.delete(f"/api/posts/{pid}", headers=auth(t2)).status_code == 200)
check("deleted post gone", client.get(f"/api/posts/{pid}", headers=auth(t1)).status_code == 404)
check("deactivate needs password", client.post("/api/auth/deactivate", headers=auth(t3), json={"password": "no"}).status_code == 403)
check("deactivate", client.post("/api/auth/deactivate", headers=auth(t3), json={"password": "password123"}).status_code == 200)
check("deactivated user hidden", client.get("/api/users/olive", headers=auth(t1)).status_code == 404)
t3 = client.post("/api/auth/login", json={"identifier": "olive", "password": "password123"}).get_json()["access_token"]
check("login reactivates", client.get("/api/users/olive", headers=auth(t1)).status_code == 200)
check("delete account", client.delete("/api/auth/account", headers=auth(t3), json={"password": "password123"}).status_code == 200)
check("deleted user gone", client.get("/api/users/olive", headers=auth(t1)).status_code == 404)

print(f"\nALL {passed} CHECKS PASSED")
