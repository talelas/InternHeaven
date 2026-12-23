"""
Excel tracker for job applications using openpyxl.
"""
import json
import os
from datetime import datetime, timedelta
from pathlib import Path
from typing import List, Dict, Any, Optional
from openpyxl import Workbook, load_workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.utils import get_column_letter
import uuid


_APP_ROOT = Path(__file__).resolve().parent.parent
TRACKER_FILE = os.environ.get("TRACKER_FILE") or str(_APP_ROOT / "tracker.xlsx")
JOBS_DIR = Path(os.environ.get("JOBS_DIR") or (_APP_ROOT / "jobs"))
OUTPUT_DIR = Path(os.environ.get("OUTPUT_DIR") or os.environ.get("OUTPUT_DIR_PATH") or (_APP_ROOT / "output"))


COLUMNS = [
    "id",
    "date_applied",
    "company",
    "role",
    "location",
    "url",
    "contact_name",
    "contact_role",
    "contact_email",
    "contact_linkedin",
    "company_size",
    "tech_stack",
    "team_info",
    "projects",
    "cv_path",
    "cover_letter_path",
    "status",
    "sent_date",
    "response",
    "response_date",
    "notes",
    "salary_min",
    "salary_max",
    "source",
    "referral",
    "priority"
]

# Column headers for display
HEADERS = [
    "ID",
    "Date Applied",
    "Company",
    "Role",
    "Location",
    "URL",
    "Contact Name",
    "Contact Role",
    "Contact Email",
    "Contact LinkedIn",
    "Company Size",
    "Tech Stack",
    "Team Info",
    "Projects",
    "CV Path",
    "Cover Letter Path",
    "Status",
    "Sent Date",
    "Response",
    "Response Date",
    "Notes",
    "Salary Min",
    "Salary Max",
    "Source",
    "Referral",
    "Priority"
]


def _get_workbook():
    """Get or create the workbook."""
    tracker_path = Path(TRACKER_FILE)
    if tracker_path.exists():
        wb = load_workbook(tracker_path)
        ws = wb.active
    else:
        wb = Workbook()
        ws = wb.active
        ws.title = "Applications"
        # Write headers
        for col_idx, header in enumerate(HEADERS, 1):
            cell = ws.cell(row=1, column=col_idx, value=header)
            cell.font = Font(bold=True, color="FFFFFF")
            cell.fill = PatternFill(start_color="2563EB", end_color="2563EB", fill_type="solid")
            cell.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
        
        # Set column widths
        col_widths = {
            1: 8,   # ID
            2: 12,  # Date Applied
            3: 20,  # Company
            4: 25,  # Role
            4: 15,  # Location
            5: 30,  # URL
            6: 15,  # Contact Name
            7: 15,  # Contact Role
            8: 15,  # Contact Email
            9: 25,  # Contact LinkedIn
            10: 12, # Company Size
            11: 20, # Tech Stack
            12: 20, # Team Info
            13: 20, # Projects
            14: 25, # CV Path
            15: 25, # Cover Letter Path
            16: 12, # Status
            16: 12, # Sent Date
            17: 15, # Response
            17: 12, # Response Date
            18: 25, # Notes
            18: 10, # Salary Min
            19: 10, # Salary Max
            19: 15, # Source
            20: 15, # Referral
            20: 10, # Priority
        }
        
        for col, width in col_widths.items():
            ws.column_dimensions[get_column_letter(col)].width = width
        
        # Freeze panes
        ws.freeze_panes = "A2"
        
        # Auto-filter
        ws.auto_filter.ref = f"A1:{get_column_letter(len(HEADERS))}1"
    
    return wb, ws


def _style_header(ws):
    """Style the header row."""
    for col_idx in range(1, len(HEADERS) + 1):
        cell = ws.cell(row=1, column=col_idx)
        cell.font = Font(bold=True, color="FFFFFF", size=10)
        cell.fill = PatternFill(start_color="2563EB", end_color="2563EB", fill_type="solid")
        cell.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
        cell.border = Border(
            bottom=Side(style="thin", color="2563EB")
        )


def _style_row(ws, row_idx: int, status: str):
    """Style a row based on status."""
    status_colors = {
        "Applied": "E0F2FE",
        "Interview": "FEF3C7",
        "Offer": "D1FAE5",
        "Rejected": "FEE2E2",
        "Withdrawn": "F3F4F6",
        "Draft": "F3F4F6"
    }
    
    color = status_colors.get(status, "FFFFFF")
    fill = PatternFill(start_color=color, end_color=color, fill_type="solid")
    
    for col_idx in range(1, len(HEADERS) + 1):
        cell = ws.cell(row=row_idx, column=col_idx)
        cell.fill = fill
        cell.alignment = Alignment(vertical="top", wrap_text=True)
        cell.border = Border(
            bottom=Side(style="thin", color="E5E7EB")
        )


def _record_to_row(record: dict) -> List[Any]:
    """Convert record dict to row values."""
    row = []
    for col in COLUMNS:
        value = record.get(col, "")
        if isinstance(value, list):
            value = ", ".join(str(v) for v in value)
        elif value is None:
            value = ""
        row.append(value)
    return row


def _row_to_record(ws, row_idx: int) -> dict:
    """Convert row to record dict."""
    record = {}
    for col_idx, col_name in enumerate(COLUMNS, 1):
        cell = ws.cell(row=row_idx, column=col_idx)
        value = cell.value
        if isinstance(value, str) and "," in value and col_idx in [11, 13]:  # tech_stack, projects
            value = [v.strip() for v in value.split(",") if v.strip()]
        record[col_name] = value
    return record


def save_application(record: dict) -> str:
    """Save or update an application record."""
    wb, ws = _get_workbook()
    
    # Ensure ID
    if not record.get("id"):
        record["id"] = str(uuid.uuid4())
    
    if not record.get("date_applied"):
        record["date_applied"] = datetime.now().strftime("%Y-%m-%d")
    
    # Check if exists
    existing_row = None
    for row_idx in range(2, ws.max_row + 1):
        if ws.cell(row=row_idx, column=1).value == record.get("id"):
            existing_row = row_idx
            break
    
    if existing_row:
        # Update existing
        row_idx = existing_row
    else:
        # Append new
        row_idx = ws.max_row + 1
    
    # Write row
    row_data = _record_to_row(record)
    for col_idx, value in enumerate(row_data, 1):
        cell = ws.cell(row=row_idx, column=col_idx, value=value)
        cell.alignment = Alignment(vertical="top", wrap_text=True)
    
    # Style row
    _style_row(ws, row_idx, record.get("status", "Draft"))
    
    # Save
    wb.save(TRACKER_FILE)
    
    return "Saved"


def get_all_applications() -> List[dict]:
    """Get all applications from tracker."""
    tracker_path = Path(TRACKER_FILE)
    if not tracker_path.exists():
        return []
    
    wb = load_workbook(TRACKER_FILE)
    ws = wb.active
    
    records = []
    for row_idx in range(2, ws.max_row + 1):
        if ws.cell(row=row_idx, column=1).value is None:
            continue
        
        record = {}
        for col_idx, col_name in enumerate(COLUMNS, 1):
            cell = ws.cell(row=row_idx, column=col_idx)
            value = cell.value
            if isinstance(value, str) and "," in value and value.strip():
                # Try to parse as list
                if col_idx in [11, 13]:  # tech_stack, projects
                    value = [v.strip() for v in value.split(",") if v.strip()]
            record[col_name] = value
        
        records.append(record)
    
    return records


def get_application(app_id: str) -> Optional[dict]:
    """Get a specific application by ID."""
    tracker_path = Path(TRACKER_FILE)
    if not tracker_path.exists():
        return None
    
    wb = load_workbook(TRACKER_FILE)
    ws = wb.active
    
    for row_idx in range(2, ws.max_row + 1):
        if ws.cell(row=row_idx, column=1).value == app_id:
            record = {}
            for col_idx, col_name in enumerate(COLUMNS, 1):
                cell = ws.cell(row=row_idx, column=col_idx)
                value = cell.value
                if isinstance(value, str) and "," in value:
                    if col_idx in [11, 13]:
                        value = [v.strip() for v in value.split(",") if v.strip()]
                record[col_name] = value
            return record
    
    return None


def update_status(app_id: str, status: str) -> dict:
    """Update application status."""
    tracker_path = Path(TRACKER_FILE)
    if not tracker_path.exists():
        return {"success": False, "error": "Tracker not found"}
    
    wb = load_workbook(TRACKER_FILE)
    ws = wb.active
    
    for row_idx in range(2, ws.max_row + 1):
        if ws.cell(row=row_idx, column=1).value == app_id:
            # Update status column (column 16)
            ws.cell(row=row_idx, column=16, value=status)
            _style_row(ws, row_idx, status)
            wb.save(TRACKER_FILE)
            return {"success": True, "message": f"Status updated to {status}"}
    
    return {"success": False, "error": "Application not found"}


def get_stats() -> dict:
    """Get application statistics."""
    records = get_all_applications()
    
    stats = {
        "total": len(records),
        "by_status": {},
        "by_source": {},
        "this_week": 0,
        "this_month": 0
    }
    
    now = datetime.now()
    week_ago = now - timedelta(days=7)
    month_ago = now - timedelta(days=30)
    
    for record in records:
        status = record.get("status", "Unknown")
        stats["by_status"][status] = stats["by_status"].get(status, 0) + 1
        
        source = record.get("source", "Unknown")
        stats["by_source"][source] = stats["by_source"].get(source, 0) + 1
        
        # Check date
        date_str = record.get("date_applied", "")
        try:
            applied_date = datetime.strptime(date_str, "%Y-%m-%d")
            if applied_date >= week_ago:
                stats["this_week"] += 1
            if applied_date >= month_ago:
                stats["this_month"] += 1
        except:
            pass
    
    return stats


def export_to_csv(output_path: str = None) -> str:
    """Export tracker to CSV."""
    import csv
    
    if output_path is None:
        # Exports are generated data: always write into the output dir,
        # never the process CWD (which may be inside the git repo).
        OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
        output_path = str(OUTPUT_DIR / f"applications_export_{datetime.now().strftime('%Y%m%d_%H%M%S')}.csv")
    
    records = get_all_applications()
    
    with open(output_path, 'w', newline='', encoding='utf-8') as f:
        writer = csv.DictWriter(f, fieldnames=COLUMNS)
        writer.writeheader()
        for record in records:
            row = {}
            for col in COLUMNS:
                value = record.get(col, "")
                if isinstance(value, list):
                    value = ", ".join(str(v) for v in value)
                row[col] = value if value is not None else ""
            writer.writerow(row)
    
    return output_path


if __name__ == "__main__":
    import sys
    if len(sys.argv) > 1:
        cmd = sys.argv[1]
        if cmd == "list":
            apps = get_all_applications()
            print(json.dumps(apps, indent=2))
        elif cmd == "stats":
            print(json.dumps(get_stats(), indent=2))
        elif cmd == "export":
            path = export_to_csv()
            print(f"Exported to {path}")
        elif cmd == "get" and len(sys.argv) > 2:
            app = get_application(sys.argv[2])
            print(json.dumps(app, indent=2))
    else:
        print("Usage: python tracker.py [list|stats|export|get <id>]")