#!/usr/bin/env bash
# Lighthouse runs for the perf report. Sequential on purpose: parallel runs fight for CPU and skew the numbers.
# Run: bash lh.sh   (server must already be up on :3240)
export PATH="$HOME/.local/bin:$PATH"
cd "$(dirname "$0")/raw"
B=http://localhost:3240
run() { # name url extra-flags...
  local name=$1 url=$2; shift 2
  CHROME_PATH=/usr/bin/google-chrome npx -y lighthouse "$url" --no-enable-error-reporting --quiet --output=json \
    --output-path="lh-$name.json" --chrome-flags="--headless=new --disable-gpu" "$@" || echo "FAILED $name"
  echo "done $name $(uptime | sed 's/.*load average/load/')"
}
for i in 1 2 3; do
  run "home-$i" "$B/"
  run "off-$i" "$B/?loader=off"
  run "solo-$i" "$B/?loader=off&for=solo&budget=20000"
done
run "home-devtools" "$B/" --throttling-method=devtools
run "off-devtools" "$B/?loader=off" --throttling-method=devtools
run "home-desktop" "$B/" --preset=desktop
run "off-desktop" "$B/?loader=off" --preset=desktop
