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
    print("Error: Could not retrieve GitHub token from git credentials", flush=True)
    sys.exit(1)

headers = {
    "Authorization": f"token {token}",
    "User-Agent": "Aetherion-Release-Publisher",
    "Accept": "application/vnd.github.v3+json"
}

root_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
get_url = f"https://api.github.com/repos/{REPO_OWNER}/{REPO_NAME}/releases/tags/{TAG_NAME}"

req = urllib.request.Request(get_url, headers=headers)
with urllib.request.urlopen(req) as resp:
    release = json.loads(resp.read().decode())
    print(f"Found release: ID {release['id']}, URL: {release.get('html_url')}", flush=True)

upload_url_template = release["upload_url"].split("{")[0]
existing_assets = {a["name"]: a["id"] for a in release.get("assets", [])}
print(f"Already uploaded: {list(existing_assets.keys())}", flush=True)

target_file = sys.argv[1] if len(sys.argv) > 1 else None
release_dir = os.path.join(root_dir, "release")

if target_file:
    candidate_files = [target_file]
else:
    candidate_files = [
        "Aetherion-Oracle-0.5.0-mac-arm64.zip",
        "Aetherion-Oracle-0.5.0-mac-x64.zip"
    ]

for file_name in candidate_files:
    file_path = os.path.join(release_dir, file_name)
    if not os.path.exists(file_path):
        print(f"Skipping {file_name} (not found on disk)", flush=True)
        continue
    
    file_size = os.path.getsize(file_path)
    if file_name in existing_assets:
        print(f"Asset '{file_name}' already exists on GitHub. Skipping.", flush=True)
        continue

    print(f"\n==> Uploading {file_name} ({file_size / (1024*1024):.2f} MB)...", flush=True)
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
            asset_info = json.loads(resp.read().decode())
            print(f"✓ Successfully uploaded {file_name} (ID: {asset_info['id']}, size: {asset_info['size']} bytes)", flush=True)
    except Exception as e:
        print(f"✗ Failed to upload {file_name}: {e}", flush=True)

print("\n--- Done ---", flush=True)
