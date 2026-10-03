#!/bin/bash
# Check for ChipFoundry reply to the MPW shuttle inquiry
RESULT=$(hatch_gws_cli gmail +triage --query 'from:chipfoundry.io newer_than:7d' --max 5 --format json 2>/dev/null)
COUNT=$(echo "$RESULT" | python3 -c "import sys,json; d=json.load(sys.stdin); print(len(d.get('messages',[])))" 2>/dev/null)
if [ "$COUNT" -gt 0 ]; then
  echo "REPLY RECEIVED from ChipFoundry:"
  echo "$RESULT" | python3 -c "
import sys,json
d=json.load(sys.stdin)
for m in d.get('messages',[]):
    print(f\"Subject: {m.get('subject','?')}\")
    print(f\"Date: {m.get('date','?')}\")
    print(f\"Snippet: {m.get('snippet','?')[:200]}\")
"
else
  echo "No reply yet from ChipFoundry."
fi
