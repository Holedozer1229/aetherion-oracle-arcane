#!/bin/bash
# Aetherion email auto-responder
# Watches for Aetherion-related emails, categorizes, drafts responses, alerts Lux
# Runs via cron every 15 minutes

STATE_FILE="$HOME/workspace/aetherion-oracle-arcane/hardware/aetherion-qai/funding/email_autoresponder_state.json"
DRAFT_DIR="$HOME/workspace/aetherion-oracle-arcane/hardware/aetherion-qai/funding/email_drafts"

mkdir -p "$DRAFT_DIR"

# Initialize state if needed
if [ ! -f "$STATE_FILE" ]; then
  echo '{"seen_ids":[],"last_check":""}' > "$STATE_FILE"
fi

# Search for Aetherion-related emails from last 24h (simplified query to avoid quoting issues)
RESULT=$(hatch_gws_cli gmail +triage --query 'aetherion OR chipfoundry OR shuttle OR MPW OR investor OR funding OR grant OR SBIR newer_than:1d' --max 20 --format json 2>&1)

# Process new messages (RESULT passed via temp file — the heredoc below
# owns stdin, so piping into python here would feed the heredoc, not the JSON)
TMP_RESULT=$(mktemp)
echo "$RESULT" > "$TMP_RESULT"
python3 - "$TMP_RESULT" << 'PYEOF'
import json, sys, os

state_file = os.path.expanduser("~/workspace/aetherion-oracle-arcane/hardware/aetherion-qai/funding/email_autoresponder_state.json")
draft_dir = os.path.expanduser("~/workspace/aetherion-oracle-arcane/hardware/aetherion-qai/funding/email_drafts")

# Lux's own addresses — outbound mail needs no response
SELF_SENDERS = {"sphinxqasi@gmail.com"}

with open(state_file) as f:
    state = json.load(f)
seen = set(state.get("seen_ids", []))

with open(sys.argv[1]) as f:
    data = json.load(f)
messages = data.get("messages", [])

new_important = []
for m in messages:
    mid = m.get("id")
    if mid in seen:
        continue
    seen.add(mid)

    sender = m.get("from", "unknown")
    subject = m.get("subject", "no subject")
    snippet = m.get("snippet", "")[:300]
    date = m.get("date", "")

    # Skip Lux's own outbound mail — no response needed
    if any(s in sender.lower() for s in SELF_SENDERS):
        print(f"[LOW] [OUTBOUND] From: {sender}")
        print(f"  Subject: {subject}")
        print(f"  (own outbound mail — skipped)")
        print()
        continue

    # Categorize
    subj_low = subject.lower()
    snip_low = snippet.lower()
    sender_low = sender.lower()
    combined = subj_low + " " + snip_low

    # Marketing mailers impersonating grant language (e.g. AliDropship "grant program"
    # weekly-draw promo sent via AWeber) — demote before keyword matching
    if any(x in sender_low for x in ["alidropship", "aweber", "mailchimp", "constantcontact", "getresponse", "sendinblue", "klaviyo"]):
        category = "PROMO"
        priority = "LOW"
    elif any(x in combined for x in ["chipfoundry", "shuttle", "mpw", "tapeout"]):
        category = "FOUNDRY"
        priority = "HIGH"
    elif any(x in combined for x in ["invest", "funding", "vc", "partner", "term sheet", "due diligence"]):
        category = "INVESTOR"
        priority = "HIGH"
    elif any(x in combined for x in ["grant", "sbir", "nsf", "doe", "darpa", "chips act"]):
        category = "GRANT"
        priority = "HIGH"
    elif any(x in combined for x in ["unsubscribe", "newsletter", "promo", "webinar"]):
        category = "PROMO"
        priority = "LOW"
    else:
        category = "GENERAL"
        priority = "MEDIUM"

    # Log it
    print(f"[{priority}] [{category}] From: {sender}")
    print(f"  Subject: {subject}")
    print(f"  Snippet: {snippet[:150]}")
    print()

    if priority in ("HIGH", "MEDIUM"):
        new_important.append({
            "from": sender,
            "subject": subject,
            "snippet": snippet,
            "category": category,
            "priority": priority,
            "id": mid
        })

    # Save draft response template for HIGH priority
    if priority == "HIGH":
        draft_file = os.path.join(draft_dir, f"{mid}.md")
        if not os.path.exists(draft_file):
            with open(draft_file, "w") as df:
                df.write(f"# DRAFT RESPONSE NEEDED\n\n")
                df.write(f"**From:** {sender}\n")
                df.write(f"**Subject:** {subject}\n")
                df.write(f"**Category:** {category}\n")
                df.write(f"**Date:** {date}\n\n")
                df.write(f"**Original snippet:**\n> {snippet}\n\n")
                df.write(f"**Suggested response angle:**\n")
                if category == "FOUNDRY":
                    df.write("- Acknowledge, ask for specific next steps/timeline\n")
                elif category == "INVESTOR":
                    df.write("- Thank them, offer pitch deck + 30-min call\n")
                    df.write("- Attach: pitch deck from funding/PITCH_DECK.md\n")
                elif category == "GRANT":
                    df.write("- Acknowledge, confirm eligibility, ask about deadlines\n")
                df.write(f"\n**Status:** AWAITING LUX APPROVAL\n")

# Update state
state["seen_ids"] = list(seen)[-200:]  # keep last 200
with open(state_file, "w") as f:
    json.dump(state, f)

# Output summary for notification
if new_important:
    print(f"=== {len(new_important)} IMPORTANT EMAILS NEED ATTENTION ===")
    for e in new_important:
        print(f"- [{e['category']}] {e['from']}: {e['subject']}")
else:
    print("No new important emails.")
PYEOF
