"""
Email sender module using SMTP (Gmail).
"""
import os
import re
import smtplib
import ssl
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
from email.mime.application import MIMEApplication
from email.mime.base import MIMEBase
from email import encoders
from pathlib import Path
from typing import List, Optional, Dict, Any
import asyncio
import aiosmtplib
from email.utils import formatdate
import ssl
import json


def _parse_cc(value) -> List[str]:
    """Normalize CC input (list or comma/semicolon-separated string) to a clean list."""
    if not value:
        return []
    parts = re.split(r"[;,]", value) if isinstance(value, str) else list(value)
    seen: set = set()
    out: List[str] = []
    for p in parts:
        addr = str(p).strip().strip("<>").strip()
        # allow 'Name <a@b.com>' style entries -> keep just the address
        m = re.search(r"[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}", addr)
        if m:
            addr = m.group(0)
        if addr and addr.lower() not in seen:
            seen.add(addr.lower())
            out.append(addr)
    return out


class EmailSender:
    def __init__(self, config=None):
        self.config = config or {}
        self.smtp_host = os.getenv("SMTP_HOST", "smtp.gmail.com")
        self.smtp_port = int(os.getenv("SMTP_PORT", "587"))
        self.smtp_user = os.getenv("SMTP_USER", "")
        self.smtp_pass = os.getenv("SMTP_PASS", "")
        self.from_email = os.getenv("FROM_EMAIL", "")
        self.from_name = os.getenv("FROM_NAME", "Talel Laarif")
    
    def _create_message(self, to_email: str, subject: str, body: str,
                        attachments: List[str] = None, is_html: bool = False,
                        cc_emails=None) -> MIMEMultipart:
        """Create email message with attachments."""

        msg = MIMEMultipart()
        msg["From"] = f"{self.from_name} <{self.from_email}>"
        msg["To"] = to_email
        cc_list = _parse_cc(cc_emails)
        if cc_list:
            msg["Cc"] = ", ".join(cc_list)
        msg["Subject"] = subject
        msg["Date"] = formatdate(localtime=True)
        
        # Body
        if is_html:
            msg.attach(MIMEText(body, "html", "utf-8"))
        else:
            msg.attach(MIMEText(body, "plain", "utf-8"))
        
        # Attachments
        if attachments:
            for file_path in attachments:
                path = Path(file_path)
                if path.exists():
                    with open(path, "rb") as f:
                        part = MIMEApplication(f.read(), Name=path.name)
                        part["Content-Disposition"] = f'attachment; filename="{path.name}"'
                        msg.attach(part)
                else:
                    print(f"Warning: Attachment not found: {file_path}")
        
        return msg
    
    def send_sync(self, to_email: str, subject: str, body: str,
                  attachments: List[str] = None, is_html: bool = False,
                  cc_emails=None) -> Dict[str, Any]:
        """Send email synchronously using smtplib."""

        if not self.smtp_user or not self.smtp_pass:
            return {"success": False, "error": "SMTP credentials not configured"}

        msg = self._create_message(to_email, self.config.get("subject", ""), body, attachments, is_html=False, cc_emails=cc_emails)
        msg["Subject"] = self.config.get("subject", "Application")
        
        try:
            context = ssl.create_default_context()
            
            with smtplib.SMTP(self.smtp_host, self.smtp_port) as server:
                server.ehlo()
                server.starttls(context=context)
                server.ehlo()
                server.login(self.smtp_user, self.smtp_pass)
                server.send_message(msg)
            
            return {"success": True, "message": "Email sent successfully"}
        
        except Exception as e:
            return {"success": False, "error": str(e)}


async def send_email_async(to_email: str, subject: str, body: str,
                           attachments: List[str] = None, is_html: bool = False,
                           config: dict = None, cc_emails=None) -> Dict[str, Any]:
    """Send email asynchronously using aiosmtplib."""
    
    config = config or {}
    smtp_host = os.getenv("SMTP_HOST", "smtp.gmail.com")
    smtp_port = int(os.getenv("SMTP_PORT", "587"))
    smtp_user = os.getenv("SMTP_USER", "")
    smtp_pass = os.getenv("SMTP_PASS", "")
    from_email = os.getenv("FROM_EMAIL", "")
    from_name = os.getenv("FROM_NAME", "Talel Laarif")
    
    if not smtp_user or not smtp_pass:
        return {"success": False, "error": "SMTP credentials not configured"}
    
    cc_list = _parse_cc(cc_emails)

    msg = MIMEMultipart()
    msg["From"] = f"{from_name} <{from_email}>"
    msg["To"] = to_email
    if cc_list:
        msg["Cc"] = ", ".join(cc_list)
    msg["Subject"] = subject
    msg["Date"] = formatdate(localtime=True)

    msg.attach(MIMEText(body, "plain", "utf-8"))
    
    if attachments:
        for file_path in attachments:
            path = Path(file_path)
            if path.exists():
                with open(file_path, "rb") as f:
                    part = MIMEApplication(f.read(), Name=path.name)
                    part["Content-Disposition"] = f'attachment; filename="{path.name}"'
                    msg.attach(part)
    
    try:
        await aiosmtplib.send(
            msg,
            hostname=smtp_host,
            port=smtp_port,
            username=smtp_user,
            password=smtp_pass,
            start_tls=True,
            validate_certs=True,
            recipients=[to_email] + cc_list
        )
        return {"success": True, "message": "Email sent successfully"}
    except Exception as e:
        return {"success": False, "error": str(e)}


def send_email(request: Dict[str, Any]) -> Dict[str, Any]:
    """Main entry point for sending emails from Tauri."""
    
    to_email = request.get("to", "")
    subject = request.get("subject", "")
    body = request.get("body", "")
    attachments = request.get("attachments", [])
    
    if not to_email or not subject or not body:
        return {"success": False, "error": "Missing required fields: to, subject, body"}
    
    # Try async first, fallback to sync
    try:
        return asyncio.run(send_email_async(
            to_email=request["to"],
            subject=request["subject"],
            body=request["body"],
            attachments=request.get("attachments", [])
        ))
    except RuntimeError:
        # Already in event loop
        loop = asyncio.new_event_loop()
        asyncio.set_event_loop(loop)
        try:
            return loop.run_until_complete(send_email_async(
                to_email=request["to"],
                subject=request["subject"],
                body=request["body"],
                attachments=request.get("attachments", [])
            ))
        finally:
            loop.close()
    except Exception as e:
        return {"success": False, "error": str(e)}


def create_application_email(company: str, role: str, cv_path: str, 
                             cover_letter_path: Optional[str], 
                             to_email: str, custom_body: str = None) -> Dict[str, Any]:
    """Create and send application email with CV and cover letter."""
    
    subject = f"Application for {request.get('role', 'Position')} - {request.get('company', 'Your Company')}"
    
    if body is None:
        body = f"""Dear Hiring Team,

I am writing to express my strong interest in the {request.get('role', 'position')} position at {request.get('company', 'your company')}. As a Software Engineering student at INSAT (Top 3% Year 1, Top 9% Year 2) with a track record of turning research into production systems, I am excited about the opportunity to contribute to your engineering team.

My background combines AI/ML research, embedded systems, and telecom optimization - exactly the intersection needed for modern infrastructure challenges. At Orange Tunisie, I led the Smart CapEx project (Orange Summer Challenge 2026 - 1st Prize National), building a multi-objective RAN investment optimizer that processes 100M+ hourly radio records and recommends optimal 4G/5G investments. My research at INSAT on the SISP protocol (Satellite Inter-Service Protocol) resulted in a C++ CubeSat constellation protocol with 94.3% RMSE improvement and 273/273 tests passing.

What draws me to your company is your work in the industry. My experience with Python, TypeScript, React, PyTorch, Gurobi, and embedded systems aligns directly with your tech stack, and I'm eager to apply my background in optimization (Gurobi, MILP), ML (PyTorch, RAG), and embedded systems (STM32, FreeRTOS) to your challenges.

I would welcome the opportunity to discuss how my background in optimization (Gurobi, HiGHS), ML (PyTorch, RAG), and embedded systems (STM32, FreeRTOS) can contribute to your team's goals. Thank you for your consideration.

Best regards,
Talel Laarif
+216 93 810 188
talellaarif50@gmail.com
linkedin.com/in/laarif-talel | github.com/talelas

---
This email was sent via the CV Pipeline automation system.
"""
        
        attachments_list = [cv_path]
        if cover_letter_path:
            attachments_list.append(cover_letter_path)
        
        return send_email({
            "to": to_email,
            "subject": subject,
            "body": body,
            "attachments": attachments_list
        })


def send_email(request: Dict[str, Any]) -> Dict[str, Any]:
    """Main entry point for sending emails from Tauri."""
    
    to_email = request.get("to", "")
    subject = request.get("subject", "")
    body = request.get("body", "")
    attachments = request.get("attachments", [])
    is_html = request.get("is_html", False)
    cc_emails = request.get("cc", request.get("cc_emails"))
    
    if not to_email or not subject or not body:
        return {"success": False, "error": "Missing required fields: to, subject, body"}
    
    try:
        return asyncio.run(send_email_async(
            to_email=request["to"],
            subject=request["subject"],
            body=request["body"],
            attachments=request.get("attachments", []),
            is_html=request.get("is_html", False),
            cc_emails=cc_emails
        ))
    except RuntimeError:
        loop = asyncio.new_event_loop()
        asyncio.set_event_loop(loop)
        try:
            return loop.run_until_complete(send_email_async(
                to_email=request["to"],
                subject=request["subject"],
                body=request["body"],
                attachments=request.get("attachments", []),
                is_html=request.get("is_html", False),
                cc_emails=cc_emails
            ))
        finally:
            loop.close()
    except Exception as e:
        return {"success": False, "error": str(e)}


if __name__ == "__main__":
    import sys
    if len(sys.argv) > 1:
        request_json = sys.argv[1]
        request = json.loads(request_json)
        result = send_email(request)
        print(json.dumps(result, indent=2))
    else:
        print("Usage: python mailer.py <request_json>")