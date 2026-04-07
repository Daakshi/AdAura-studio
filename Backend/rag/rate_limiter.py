"""
rate_limiter.py — Shared Gemini rate-limit guard.

Both main.py (_gemini_post) and confidence_gate.py (_gemini_call) import
and call wait() before every Gemini REST call. Because this module is a
singleton, a single timestamp is shared across ALL callers in the same
process — regardless of which file makes the call.

Free-tier default: 5 RPM → minimum 12.5s between any two calls.
"""

import time

_last_call_ts:  float = 0.0
MIN_CALL_GAP:   float = 12.5   # seconds — 60 / 5 RPM + small buffer


def wait(label: str = "") -> None:
    """Block until MIN_CALL_GAP seconds have elapsed since the last call.
    Updates the shared timestamp. Call this immediately before every Gemini request."""
    global _last_call_ts
    elapsed = time.time() - _last_call_ts
    if elapsed < MIN_CALL_GAP:
        secs = MIN_CALL_GAP - elapsed
        tag  = f" [{label}]" if label else ""
        print(f"  ⏳ Gemini rate-limit{tag}: waiting {secs:.1f}s")
        time.sleep(secs)
    _last_call_ts = time.time()
