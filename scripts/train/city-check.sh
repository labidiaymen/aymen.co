#!/usr/bin/env bash
# The hourly check on the City training: starts the trainer again if it is
# not running and the plan is not finished, then saves its state to git.
set -u
cd "$(dirname "$0")/../.."
BRANCH=claude/admiring-allen-pc5am1
node scripts/train/city-train.mjs --status
if ! pgrep -f "scripts/train/city-train.mjs$" >/dev/null && ! grep -q '"done":true' scripts/train/city-run/state.json 2>/dev/null; then
  echo "Trainer not running: starting it again."
  nohup node scripts/train/city-train.mjs >> scripts/train/city-run/out.log 2>&1 &
fi
tail -n 3 scripts/train/city-run/log.txt 2>/dev/null
git add scripts/train/city-run
if ! git diff --cached --quiet; then
  git -c user.name="Labidi Aymen" -c user.email="labidipc@aymen.co" commit -qm "City training: checkpoint"
  for i in 1 2 3 4; do git push -q origin "HEAD:$BRANCH" && break; sleep $((i * 2)); done
fi
