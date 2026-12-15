"""Grant administrator access to an existing account.

Run from backend/: python promote_admin.py <username>
This script never creates an account and never accepts a password on the command line.
"""
import sys

from app import create_app
from app.extensions import db
from app.models import AdminUser, User


def main():
    if len(sys.argv) != 2:
        raise SystemExit("Usage: python promote_admin.py <existing-username>")
    username = sys.argv[1].strip().lower()
    if not username:
        raise SystemExit("Username is required.")
    app = create_app()
    with app.app_context():
        user = User.query.filter_by(username=username).first()
        if not user:
            raise SystemExit("Account not found. Register the account first, then run this command.")
        if not user.is_active:
            raise SystemExit("Reactivate the account before granting administrator access.")
        grant = AdminUser.query.filter_by(user_id=user.id).first()
        if grant:
            print(f"{username} already has administrator access.")
            return
        db.session.add(AdminUser(user_id=user.id))
        db.session.commit()
        print(f"Administrator access granted to @{username}.")


if __name__ == "__main__":
    main()
