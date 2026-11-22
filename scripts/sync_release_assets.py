import os
import sys
import json
import mimetypes
import subprocess
import urllib.request
import urllib.error

sys.stdout.reconfigure(line_buffering=True)

REPO_OWNER = "Holedozer1229"
REPO_NAME = "aetherion-oracle-arcane"
TAG_NAME = "v0.5.0"

def get_token():
    proc = subprocess.Popen(['git', 'credential', 'fill'], stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
    stdout, _ = proc.communicate(input="protocol=https\nhost=github.com\n\n")
    for line in stdout.splitlines():
        if line.startswith("password="):
            return line.split("=", 1)[1].strip()
    return None

token = get_token()
if not token:
    print("Error: Could not retrieve GitHub token")
    sys.exit(1)

headers = {
    "Authorization": f"token {token}",
    "User-Agent": "Aetherion-Release-Publisher",
    "Accept": "application/vnd.github.v3+json"
}

root_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
release_dir = os.path.join(root_dir, "release")

# 1. Get Release info
req = urllib.request.Request(f"https://api.github.com/repos/{REPO_OWNER}/{REPO_NAME}/releases/tags/{TAG_NAME}", headers=headers)
with urllib.request.urlopen(req) as resp:
    release = json.loads(resp.read().decode())
    print(f"Release: {release['name']} (ID: {release['id']})")

upload_url_template = release["upload_url"].split("{")[0]
existing_assets = {a["name"]: a for a in release.get("assets", [])}

target_file = sys.argv[1] if len(sys.argv) > 1 else None
files_to_sync = [target_file] if target_file else [
    "Aetherion-Oracle-Setup-0.5.0.exe",
    "Aetherion-Oracle-Setup-0.5.0.exe.blockmap",
    "Aetherion-Oracle-0.5.0-x64.exe",
    "latest.yml",
    "Aetherion-Oracle-0.5.0-android.zip",
    "Aetherion-Oracle-0.5.0-ios.zip",
    "Aetherion-Oracle-0.5.0-mac-arm64.zip",
    "Aetherion-Oracle-0.5.0-mac-x64.zip"
]

for file_name in files_to_sync:
    file_path = os.path.join(release_dir, file_name)
    if not os.path.exists(file_path):
        print(f"Skipping {file_name}: not found locally")
        continue

    file_size = os.path.getsize(file_path)

    # If exists on GitHub and size matches, we can skip or replace
    if file_name in existing_assets:
        remote_size = existing_assets[file_name]["size"]
        if remote_size == file_size:
            print(f"Asset '{file_name}' already up-to-date ({file_size / (1024*1024):.2f} MB).")
            continue
        else:
            print(f"Replacing asset '{file_name}' (local: {file_size} vs remote: {remote_size})...")
            del_url = f"https://api.github.com/repos/{REPO_OWNER}/{REPO_NAME}/releases/assets/{existing_assets[file_name]['id']}"
            del_req = urllib.request.Request(del_url, headers=headers, method="DELETE")
            try:
                urllib.request.urlopen(del_req)
                print(f"  Deleted previous version of {file_name}")
            except Exception as e:
                print(f"  Could not delete existing {file_name}: {e}")

    print(f"Uploading {file_name} ({file_size / (1024*1024):.2f} MB)...")
    content_type, _ = mimetypes.guess_type(file_path)
    if not content_type:
        content_type = "application/octet-stream"

    upload_url = f"{upload_url_template}?name={urllib.parse.quote(file_name)}"
    upload_headers = {
        "Authorization": f"token {token}",
        "User-Agent": "Aetherion-Release-Publisher",
        "Content-Type": content_type,
        "Content-Length": str(file_size),
        "Accept": "application/vnd.github.v3+json"
    }

    with open(file_path, "rb") as f:
        data = f.read()

    req = urllib.request.Request(upload_url, data=data, headers=upload_headers, method="POST")
    try:
        with urllib.request.urlopen(req) as resp:
            info = json.loads(resp.read().decode())
            print(f"✓ Uploaded {file_name} (ID: {info['id']})")
    except Exception as e:
        print(f"✗ Failed {file_name}: {e}")

print("Sync completed.")
