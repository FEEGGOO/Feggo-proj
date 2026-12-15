import smtplib
from email.message import EmailMessage

from flask import current_app


def send_email(to, subject, body):
    """Send an e-mail via SMTP. With no SMTP_HOST set, print it in the terminal (dev mode)."""
    cfg = current_app.config
    if not cfg["SMTP_HOST"]:
        print("\n" + "=" * 60)
        print(f"[DEV EMAIL] To: {to}\nSubject: {subject}\n\n{body}")
        print("=" * 60 + "\n", flush=True)
        return
    msg = EmailMessage()
    msg["From"] = cfg["SMTP_FROM"]
    msg["To"] = to
    msg["Subject"] = subject
    msg.set_content(body)
    try:
        with smtplib.SMTP(cfg["SMTP_HOST"], cfg["SMTP_PORT"], timeout=15) as server:
            server.starttls()
            if cfg["SMTP_USER"]:
                server.login(cfg["SMTP_USER"], cfg["SMTP_PASSWORD"])
            server.send_message(msg)
    except Exception as exc:  # never break signup because e-mail failed
        print(f"[EMAIL ERROR] could not send to {to}: {exc}", flush=True)
