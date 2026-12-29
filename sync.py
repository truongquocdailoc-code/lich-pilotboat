import os
import re
import json
import base64
import datetime
import requests
import openpyxl
from nacl import encoding, public

PATH_PILOT_05 = "/CANO PILOT/PILOT 05.xlsx"
PATH_PILOT_0708 = "/CANO PILOT/PILOT 07-08.xlsx"
GITHUB_REPO = os.environ["GITHUB_REPOSITORY"]

MS_CLIENT_ID = "14d82eec-204b-4c2f-b7e8-296a70dab67e"
MS_REFRESH_TOKEN = os.environ["MS_REFRESH_TOKEN"]
GH_PAT = os.environ["GH_PAT"]


def update_github_secret(secret_name: str, secret_value: str):
    headers = {
        "Authorization": f"Bearer {GH_PAT}",
        "Accept": "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
    }
    key_url = f"https://api.github.com/repos/{GITHUB_REPO}/actions/secrets/public-key"
    key_resp = requests.get(key_url, headers=headers, timeout=30)
    key_resp.raise_for_status()
    key_data = key_resp.json()

    public_key = public.PublicKey(key_data["key"].encode("utf-8"), encoding.Base64Encoder())
    sealed_box = public.SealedBox(public_key)
    encrypted = sealed_box.encrypt(secret_value.encode("utf-8"))
    encrypted_value = base64.b64encode(encrypted).decode("utf-8")

    put_url = f"https://api.github.com/repos/{GITHUB_REPO}/actions/secrets/{secret_name}"
    put_resp = requests.put(
        put_url,
        headers=headers,
        json={"encrypted_value": encrypted_value, "key_id": key_data["key_id"]},
        timeout=30,
    )
    put_resp.raise_for_status()
    print(f"Đã cập nhật {secret_name} mới thành công.")


def get_microsoft_access_token() -> str:
    token_url = "https://login.microsoftonline.com/consumers/oauth2/v2.0/token"
    headers = {"Origin": "http://localhost"}
    payload = {
        "client_id": MS_CLIENT_ID,
        "refresh_token": MS_REFRESH_TOKEN,
        "grant_type": "refresh_token",
        "scope": "offline_access Files.Read",
    }
    resp = requests.post(token_url, headers=headers, data=payload, timeout=30)
    resp.raise_for_status()
    data = resp.json()

    new_refresh_token = data.get("refresh_token")
    if new_refresh_token and new_refresh_token != MS_REFRESH_TOKEN:
        update_github_secret("MS_REFRESH_TOKEN", new_refresh_token)

    return data["access_token"]


def download_onedrive_file(access_token: str, onedrive_path: str, local_filename: str):
    clean_path = onedrive_path.lstrip("/")
    url = f"https://graph.microsoft.com/v1.0/me/drive/root:/{clean_path}:/content"
    headers = {"Authorization": f"Bearer {access_token}"}
    resp = requests.get(url, headers=headers, timeout=60)
    resp.raise_for_status()
    with open(local_filename, "wb") as f:
        f.write(resp.content)
    print(f"Đã tải xong: {local_filename}")


def format_excel_time(val) -> str:
    if val is None or val == "":
        return "00:00"
    if isinstance(val, datetime.datetime):
        base = datetime.datetime(1899, 12, 30)
        delta = val - base
        total_minutes = int(round(delta.total_seconds() / 60))
        return f"{total_minutes // 60:02d}:{total_minutes % 60:02d}"
    if isinstance(val, datetime.time):
        return f"{val.hour:02d}:{val.minute:02d}"
    if isinstance(val, datetime.timedelta):
        total_minutes = int(round(val.total_seconds() / 60))
        return f"{total_minutes // 60:02d}:{total_minutes % 60:02d}"
    if isinstance(val, (int, float)):
        total_minutes = int(round(float(val) * 24 * 60))
        return f"{total_minutes // 60:02d}:{total_minutes % 60:02d}"
    s = str(val).strip()
    m = re.match(r"^(\d+):(\d{2})(?::\d{2})?$", s)
    if m:
        return f"{int(m.group(1)):02d}:{m.group(2)}"
    return s or "00:00"


def format_excel_date(val) -> str:
    if val is None or val == "":
        return ""
    if isinstance(val, (datetime.datetime, datetime.date)):
        return val.strftime("%d/%m")
    s = str(val).strip()
    if s.lower() == "none":
        return ""
    if len(s) >= 10 and s[4] == "-" and s[7] == "-":
        return f"{s[8:10]}/{s[5:7]}"
    return s


def parse_workbooks():
    wb05 = openpyxl.load_workbook("/tmp/pilot05.xlsx", data_only=True)
    ws05 = wb05["HD"]

    wb07 = openpyxl.load_workbook("/tmp/pilot0708.xlsx", data_only=True)
    ws07 = wb07["HD"]

    map_0708 = {}
    for r in range(5, 36):
        ngay = format_excel_date(ws07.cell(r, 84).value)
        if not ngay:
            continue
        map_0708[ngay] = {
            "p07_me": format_excel_time(ws07.cell(r, 85).value),
            "p08_me": format_excel_time(ws07.cell(r, 86).value),
            "p08_ge": format_excel_time(ws07.cell(r, 87).value),
            "sum_p07_me": format_excel_time(ws07.cell(r, 88).value),
            "sum_p08_me": format_excel_time(ws07.cell(r, 89).value),
            "sum_p08_ge": format_excel_time(ws07.cell(r, 90).value),
        }

    rows = []
    for r in range(5, 36):
        ngay = format_excel_date(ws05.cell(r, 84).value)
        if not ngay:
            continue
        d07 = map_0708.get(ngay, {
            "p07_me": "00:00", "p08_me": "00:00", "p08_ge": "00:00",
            "sum_p07_me": "00:00", "sum_p08_me": "00:00", "sum_p08_ge": "00:00",
        })
        rows.append({
            "ngay": ngay,
            "p05_cr": format_excel_time(ws05.cell(r, 85).value),
            "p05_tc": format_excel_time(ws05.cell(r, 86).value),
            "sum_p05_cr": format_excel_time(ws05.cell(r, 87).value),
            "sum_p05_tc": format_excel_time(ws05.cell(r, 88).value),
            **d07,
        })

    output = {
        "updated_at": (datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(hours=7)).strftime("%d/%m/%Y %H:%M:%S"),
        "rows": rows,
    }
    with open("data.json", "w", encoding="utf-8") as f:
        json.dump(output, f, ensure_ascii=False, indent=2)
    print(f"Đã xuất data.json gồm {len(rows)} ngày.")


if __name__ == "__main__":
    token = get_microsoft_access_token()
    download_onedrive_file(token, PATH_PILOT_05, "/tmp/pilot05.xlsx")
    download_onedrive_file(token, PATH_PILOT_0708, "/tmp/pilot0708.xlsx")
    parse_workbooks()
