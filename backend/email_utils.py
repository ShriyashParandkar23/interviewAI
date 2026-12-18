import smtplib
from email.message import EmailMessage

from config import settings


def send_otp_email(to_email: str, name: str, otp: str) -> None:
    message = EmailMessage()
    message["Subject"] = "Your InterviewAI password reset code"
    message["From"] = f"{settings.smtp_from_name} <{settings.smtp_username}>"
    message["To"] = to_email

    message.set_content(
        f"Hi {name},\n\n"
        f"Your InterviewAI password reset code is: {otp}\n\n"
        "This code expires in 10 minutes. If you didn't request a password "
        "reset, you can safely ignore this email.\n"
    )
    message.add_alternative(
        f"""\
<html>
  <body style="font-family: sans-serif; color: #111;">
    <p>Hi {name},</p>
    <p>Your InterviewAI password reset code is:</p>
    <p style="font-size: 28px; font-weight: 700; letter-spacing: 4px;">{otp}</p>
    <p>This code expires in 10 minutes. If you didn't request a password reset,
    you can safely ignore this email.</p>
  </body>
</html>
""",
        subtype="html",
    )

    with smtplib.SMTP(settings.smtp_host, settings.smtp_port) as server:
        server.starttls()
        server.login(settings.smtp_username, settings.smtp_password)
        server.send_message(message)
