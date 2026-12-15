"""Fill the database with demo people and posts so the app looks like the design.

Run:  python seed.py          (safe to run more than once)
All demo accounts use the password:  Password123!
"""
import os
import shutil
import uuid

from app import create_app
from app.extensions import db
from app.models import Comment, Follow, Like, Post, PostImage, Profile, User

ASSETS = os.path.join(os.path.dirname(os.path.abspath(__file__)), "seed_assets")

PEOPLE = [
    # username, full name, bio, avatar file
    ("sofia.bennett", "Sofia Bennett", "Collecting quiet moments.", "avatar_woman.jpg"),
    ("elena.rossi", "Elena Rossi", "Côte d'Azur, France. Long way home, always.", "avatar_woman.jpg"),
    ("olive.studio", "Olive Studio", "Made slowly, made to stay. Cape Town.", "avatar_olive.jpg"),
    ("leo.wanders", "Leo Wanders", "Wandering with a camera.", "avatar_woman.jpg"),
    ("mila.j", "Mila J", "Sea, salt and soft light.", "avatar_coast.jpg"),
    ("the.slow.life", "The Slow Life", "Objects with a story.", "avatar_olive.jpg"),
    ("noah.film", "Noah Film", "Shooting on 35mm.", "avatar_woman.jpg"),
    ("oliver.park", "Oliver Park", "Travel & little escapes", "avatar_coast.jpg"),
    ("amara.okafor", "Amara Okafor", "Art in the everyday", "avatar_olive.jpg"),
    ("studio.juniper", "Studio Juniper", "Objects with a story", "avatar_woman.jpg"),
]


def copy_asset(app, filename):
    name = f"{uuid.uuid4().hex}{os.path.splitext(filename)[1]}"
    shutil.copy(os.path.join(ASSETS, filename), os.path.join(app.config["UPLOAD_FOLDER"], name))
    return f"/media/{name}", name


def main():
    app = create_app()
    with app.app_context():
        if User.query.filter_by(username="sofia.bennett").first():
            print("Demo data already exists. Nothing to do.")
            return
        users = {}
        for username, full, bio, avatar in PEOPLE:
            u = User(username=username, email=f"{username.replace('.', '')}@demo.local", is_verified=True)
            u.set_password("Password123!")
            db.session.add(u)
            db.session.flush()
            url, pid = copy_asset(app, avatar)
            db.session.add(
                Profile(user_id=u.id, full_name=full, bio=bio, profile_picture_url=url, profile_picture_public_id=pid)
            )
            users[username] = u

        def add_post(username, caption, image_file):
            post = Post(user_id=users[username].id, caption=caption)
            url, pid = copy_asset(app, image_file)
            post.images.append(PostImage(url=url, public_id=pid, position=0, width=839, height=418))
            db.session.add(post)
            db.session.flush()
            return post

        p1 = add_post("elena.rossi", "Taking the long way home. Always.", "coast.jpg")
        p2 = add_post("olive.studio", "Made slowly, made to stay. A few pieces from the studio today.", "olive.jpg")

        me = users["sofia.bennett"]
        for name in ("elena.rossi", "olive.studio", "leo.wanders", "mila.j", "the.slow.life", "noah.film"):
            db.session.add(Follow(follower_id=me.id, following_id=users[name].id, status="accepted"))
        for name in ("leo.wanders", "mila.j", "oliver.park", "amara.okafor"):
            db.session.add(Like(user_id=users[name].id, post_id=p1.id))
            db.session.add(Like(user_id=users[name].id, post_id=p2.id))
        db.session.add(Comment(user_id=users["mila.j"].id, post_id=p1.id, body="That blue. Take me there."))
        db.session.add(Comment(user_id=users["leo.wanders"].id, post_id=p2.id, body="The light on those vases!"))
        db.session.commit()
        print("Demo data created. Log in with  sofia.bennett  /  Password123!")


if __name__ == "__main__":
    main()
