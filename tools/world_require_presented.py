"""Hard CI qualification for complete hosted presentation evidence.

An experimental baseline may miss absolute performance targets. Its trace
must still be complete and workload comparable. Every candidate trial must
pass the individual strict gate; averaging or unchanged FPS cannot rescue a
failed tail/input gate. Always write a summary before failing CI.
"""
import argparse
import json
import math
from pathlib import Path
from world_tab_profiles import PROFILES, workload_errors, lifecycle_errors, resume_latency


def qualify(root, candidate, baseline=None, trials=2, profile='short'):
    if profile not in PROFILES: raise ValueError('Unknown ten-tab qualification profile')
    labels = [f"{kind}-{i}" for kind in (candidate, baseline) if kind
              for i in range(1, trials + 1)]
    result = {"hostedOnly": True, "candidate": candidate, "baseline": baseline, "qualificationProfile": profile,
              "requiredTrials": labels, "trials": {}, "failures": []}
    failures = result["failures"]
    for label in labels:
        try:
            data = json.loads((root / label / "presentation.json").read_text())
            raw = json.loads((root / label / "ten-tabs.json").read_text())
            if data.get("structuralPass") is not True or raw.get("passes") is not True:
                raise ValueError("structural ten-tab test failed")
            if data.get("physicalDeviceVerified") is not False or raw.get("headless") is not False:
                raise ValueError("not a headed hosted-only result")
            if set(data.get("rows", {})) != {"single", "cold", "warm"}:
                raise ValueError("missing phase evidence")
            if data.get("qualificationProfile") != profile:
                raise ValueError("presentation qualification profile differs from selected profile")
            profile_errors = workload_errors(raw, data["rows"], profile) + lifecycle_errors(raw, profile)
            if profile_errors:
                raise ValueError("; ".join(profile_errors))
            latency = resume_latency(raw, profile)
            coverage = {}
            for kind, key in (("single", "single"), ("cold", "coldPacing"), ("warm", "loadedPacing")):
                for phase in ("idle", "move"):
                    p = data["rows"][kind][phase]["presentation"]
                    for field in ("fps", "p95_ms", "p99_ms", "worst_ms", "phase_edge_worst_ms"):
                        v = p.get(field)
                        if not isinstance(v, (int, float)) or not math.isfinite(v):
                            raise ValueError(f"{kind}/{phase}: missing or invalid {field}")
                move = raw[key]["moving"]
                scheduled, sent, received = (move.get(k) for k in ("scheduled", "sent", "trustedMoves"))
                coverage[kind] = received / scheduled
            result["trials"][label] = {"strictPass": data.get("presentedGatePass") is True,
                                      "coverage": coverage, "warmMoveFPS": data["rows"]["warm"]["move"]["presentation"]["fps"],
                                      "returnLatencyProxy": latency, "failures": data.get("failures", [])}
            if label.startswith(candidate + "-") and data.get("presentedGatePass") is not True:
                failures.append(f"{label}: strict presentation gate failed: {data.get('failures')}")
            if label.startswith(candidate + "-") and latency and latency["p95_ms"] > latency["limit_p95_ms"]:
                failures.append(f"{label}: return-to-ready proxy p95 {latency['p95_ms']}ms exceeds {latency['limit_p95_ms']}ms")
        except (OSError, ValueError, KeyError, TypeError, AttributeError) as exc:
            failures.append(f"{label}: evidence invalid: {exc}")
    if baseline and len(result["trials"]) == len(labels):
        for kind in ("single", "cold", "warm"):
            rates = [r["coverage"][kind] for r in result["trials"].values()]
            if max(rates) - min(rates) > .10 + 1e-9:
                failures.append(f"{kind}: received workload differs by over 10 percentage points: {rates}")
        # Preserve the original relative pacing guard as well.
        from statistics import median
        def fps(kind):
            return median(r["warmMoveFPS"] for label, r in result["trials"].items() if label.startswith(kind + "-"))
        if fps(candidate) < .95 * fps(baseline):
            failures.append("warm movement presentation regressed over 5%")
    result["releaseGatePass"] = not failures and len(result["trials"]) == len(labels)
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("root", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--candidate", default="merged")
    parser.add_argument("--baseline")
    parser.add_argument("--trials", type=int, default=2)
    parser.add_argument("--profile", choices=PROFILES, default="short")
    args = parser.parse_args()
    if args.trials < 1 or args.baseline == args.candidate:
        parser.error("positive trial count and distinct candidate/baseline required")
    result = qualify(args.root, args.candidate, args.baseline, args.trials, args.profile)
    args.output.write_text(json.dumps(result, indent=2) + "\n")
    print(json.dumps(result, indent=2))
    return 0 if result["releaseGatePass"] else 1


if __name__ == "__main__":
    raise SystemExit(main())
