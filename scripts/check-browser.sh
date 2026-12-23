#!/usr/bin/env bash
# Foreground checks on a single immutable build. Each case releases the
# shared workstation lock so other worlds can take their turn.
set -euo pipefail
cd "$(dirname "$0")/.."
scripts/serve.sh
root="${OUT:-shots/verify}"
mkdir -p "$root"
export SIZE=1280x800
batches=(pro1280 pro1440 impacts campaign live guided isokeys iso1440keys controls field offline rodeo survey stories layout reader graphics resources passes junior junior1280 jr1440keys first sticks touch advisor rings entry compact)
if (( $# == 0 )); then set -- campaign live controls
elif [[ "$1" == --all ]]; then set -- "${batches[@]}"
fi
start=$(sha256sum web/index.html)
failed=()
run_browser_case() {
  local script=$1
  shift
  OUT="$root/$test" scripts/one-browser.sh node "tests/$script.mjs" "$@"
}
for test in "$@"; do
  echo
  echo "Checking $test"
  mkdir -p "$root/$test"
  {
    case "$test" in
      campaign) LOCAL=1 run_browser_case autopilot --browser ;;
      live) run_browser_case live-seat ;;
      offline) run_browser_case offline ;;
      controls) run_browser_case seat-controls ;;
      field) run_browser_case field-replay ;;
      rodeo) LOCAL=1 run_browser_case rodeo-menu ;;
      survey) run_browser_case survey-keys ;;
      stories) SIZE=1280x800 run_browser_case field-journal ;;
      layout) run_browser_case seat-layout ;;
      impacts) LOCAL=1 SIZE=1440x900 CAPTURE=1 run_browser_case contact-tiers --browser ;;
      pro1280) LOCAL=1 SIZE=1280x800 CAPTURE=iso run_browser_case autopilot --pro --browser ;;
      pro1440) LOCAL=1 SIZE=1440x900 CAPTURE=iso run_browser_case autopilot --pro --browser ;;
      junior) LOCAL=1 SIZE=1440x900 CAPTURE=proof run_browser_case autopilot --junior --browser ;;
      junior1280) LOCAL=1 SIZE=1280x800 CAPTURE=proof run_browser_case autopilot --junior --browser ;;
      jr1440keys) LOCAL=1 SIZE=1440x900 run_browser_case guided-keys ;;
      entry) run_browser_case entry-keys ;;
      compact) LOCAL=1 run_browser_case advisor-compact ;;
      advisor) LOCAL=1 run_browser_case advisor-browser ;;
      rings) LOCAL=1 run_browser_case lesson-ring ;;
      first) LOCAL=1 run_browser_case first-load ;;
      guided) LOCAL=1 SIZE=1280x800 run_browser_case guided-keys ;;
      isokeys) LOCAL=1 SIZE=1280x800 run_browser_case guided-keys --pro ;;
      iso1440keys) LOCAL=1 SIZE=1440x900 run_browser_case guided-keys --pro ;;
      sticks) run_browser_case secondary-inputs ;;
      touch) run_browser_case touch-lesson ;;
      reader) LOCAL=1 run_browser_case reading ;;
      graphics) run_browser_case graphics ;;
      passes) HILL=1 run_browser_case passes ;;
      resources) LAPS=2 FILM=1 run_browser_case resources ;;
      *) echo "Unknown test name $test" >&2; exit 2 ;;
    esac
  } 2>&1 | tee "$root/$test.log" || failed+=("$test")
  if [[ "$(sha256sum web/index.html)" != "$start" ]]; then
    echo "Game changed during these checks. Repeat on the intended build." >&2
    exit 1
  fi
done
echo "$start"
if (( ${#failed[@]} )); then echo "Failed checks ${failed[*]}" >&2; exit 1; fi
echo "$# browser checks passed"
