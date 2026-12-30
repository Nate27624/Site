#!/usr/bin/env bash
set -eo pipefail
mkdir -p _results
python - <<'PY_VERIFY'
import json,hashlib
from pathlib import Path
p=json.loads(Path("stage-evidence.json").read_text());v=json.loads(Path("visual-unqualified.json").read_text())
assert p["source"]==v["source"]=="744dc074c56019bd3b818faa09fbda6094568f6a" and not v["visualPass"] and not v["releaseGatePass"] and v["movingDeltaSupportIdentical"]
actual={f.relative_to("staged").as_posix():hashlib.sha256(f.read_bytes()).hexdigest() for f in Path("staged").rglob("*") if f.is_file()}
assert actual==p["files"] and len(actual)==84 and p["bundle"]==v["stageBundle"]
PY_VERIFY
cp stage-evidence.json visual-unqualified.json strict-visual-red.json _results/
# Do not re-run or weaken original visual qualification. It was RED for this exact bundle.
python -m http.server 8765 --bind 127.0.0.1 --directory staged > _results/server.log 2>&1 &
pid=$!;trap 'kill $pid || true' EXIT
for i in $(seq 1 60); do curl -fsS http://127.0.0.1:8765/test/gpu-slice.html >/dev/null && break; sleep 1; done
curl -fsS http://127.0.0.1:8765/test/gpu-slice.html >/dev/null
export REALM_VIEWPORT=1536,791,2.5 REALM_TEN_TAB_PROFILE=long-warm REALM_PRESENTATION_TRACE=1
for arm in canvas-1 gl-1 pixi-1 pixi-2 gl-2 canvas-2 full-e236; do
 mkdir -p "_results/$arm"; kind="${arm%-*}"
 url="http://127.0.0.1:8765/test/gpu-slice.html?renderer=$kind"
 if [[ "$arm" == full-e236 ]]; then url='http://127.0.0.1:8765/test/?measure=1'; fi
 set +e
 node tools/slice_ten_tabs.mjs "$url" "_results/$arm/ten-tabs.json" > "_results/$arm/browser.log" 2>&1
 code=$?; echo "$code" > "_results/$arm/browser.exit"
 if [[ "$code" == 0 ]]; then
   python tools/world_presented_gate.py "_results/$arm/ten-tabs.json" "_results/$arm/presentation.json" --profile long-warm > "_results/$arm/gate.log" 2>&1
   echo "$?" > "_results/$arm/gate.exit"
 fi
 set -e
done
set +e
python tools/world_require_presented.py _results _results/gl-strict-timing.json --candidate gl --baseline canvas --trials 2 --profile long-warm
echo "$?" > _results/gl-strict-timing.exit
python tools/world_require_presented.py _results _results/pixi-strict-timing.json --candidate pixi --baseline canvas --trials 2 --profile long-warm
echo "$?" > _results/pixi-strict-timing.exit
python diagnostic-timing-summary.py _results
