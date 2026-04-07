"""
classifier.py — LLM-based product context extractor.

Uses Gemini REST API (same pattern as main.py) to convert a free-form
product name + description into a structured ProductContext dict.

Result is cached in-memory by (product_type, description) so each
unique product is only classified once per server session.
"""

import json
import pathlib
import re
import httpx

# ── Constants (mirror main.py pattern — no SDK imports) ─────────────────────
_GEMINI_REST = "https://generativelanguage.googleapis.com/v1beta/models"
_TEXT_MODEL  = "gemini-2.5-flash"
_KB_DIR      = pathlib.Path(__file__).parent / "knowledge_base" / "prompt_templates"

# In-memory cache: key = "product_type::description[:120]"
_cache: dict[str, dict] = {}

# ── Safe fallback context — used if classification fails ────────────────────
_FALLBACK_CONTEXT: dict = {
    "type":               "digital",
    "interaction":        "hold",
    "domain":             "lifestyle",
    "primary_benefit":    "enhances daily life",
    "body_placement":     None,
    "gender_specificity": "unisex",
    "safety_tier":        "standard",
}

# ── Valid enum values for validation ────────────────────────────────────────
_VALID_TYPES        = {"wearable", "consumable", "digital", "service", "topical", "accessory"}
_VALID_INTERACTIONS = {"wear", "apply", "drink", "use", "hold", "experience", "demonstrate"}
_VALID_TIERS        = {"standard", "body_contact", "topical", "ingestible"}
_VALID_GENDER_SPEC  = {"gender_specific", "unisex"}


def classify_product(product: dict, api_key: str) -> dict:
    """
    Classifies a product into a structured ProductContext dict.

    Args:
        product:  Dict with at least 'product_type' and 'product_description'.
        api_key:  Gemini TEXT_API_KEY from main.py's env.

    Returns:
        A dict with keys: type, interaction, domain, primary_benefit,
        body_placement, gender_specificity, safety_tier.
        Never raises — falls back to _FALLBACK_CONTEXT on any error.
    """
    product_type = (product.get("product_type") or "unknown product").strip()
    description  = (product.get("product_description") or "").strip()

    cache_key = f"{product_type.lower()}::{description[:120].lower()}"
    if cache_key in _cache:
        return _cache[cache_key]

    result = _do_classify(product_type, description, api_key)
    _cache[cache_key] = result
    return result


def _build_classify_prompt(product_type: str, description: str) -> str:
    """Builds the classification prompt from KB data and module-level constants."""
    try:
        with open(_KB_DIR / "domain_guidelines.json", encoding="utf-8") as f:
            domain_examples = ", ".join(
                d["domain"] for d in json.load(f) if "domain" in d
            )
    except Exception:
        domain_examples = "beauty, tech, fitness, fashion, food, lifestyle, wellness, home, education"

    types_list        = ", ".join(sorted(_VALID_TYPES))
    interactions_list = ", ".join(sorted(_VALID_INTERACTIONS))
    tiers_list        = ", ".join(sorted(_VALID_TIERS))
    gender_list       = ", ".join(sorted(_VALID_GENDER_SPEC))

    return f"""You are a product classification engine. Analyze the product below and output ONLY valid JSON. No markdown, no code fences, no explanation whatsoever.

Product Name: {product_type}
Description: {description}

Classify using EXACTLY these allowed values:

type         → one of: {types_list}
interaction  → one of: {interactions_list}
domain       → a single lowercase word (e.g. {domain_examples})
primary_benefit → 5 words max describing the main benefit for the user
body_placement  → where on the body the product is used (feet, face, wrist, body, hair, hand) — or null if not applicable
gender_specificity → one of: {gender_list}
safety_tier  → one of: {tiers_list}

Rules:
- topical: products applied ON skin/hair (serums, creams, shampoos)
- ingestible: products consumed internally (protein powder, drinks, supplements, food)
- body_contact: products worn on body (clothing, shoes, accessories — physical contact)
- standard: everything else (electronics, services, digital products)

Output ONLY this JSON object, no other text:
{{
  "type": "...",
  "interaction": "...",
  "domain": "...",
  "primary_benefit": "...",
  "body_placement": "...",
  "gender_specificity": "...",
  "safety_tier": "..."
}}"""


def _do_classify(product_type: str, description: str, api_key: str) -> dict:
    """Makes the Gemini API call and parses the JSON response."""
    prompt = _build_classify_prompt(product_type, description)

    url     = f"{_GEMINI_REST}/{_TEXT_MODEL}:generateContent?key={api_key}"
    payload = {
        "contents": [{"role": "user", "parts": [{"text": prompt}]}],
        "generationConfig": {"temperature": 0.1},
    }

    try:
        with httpx.Client(timeout=20.0) as client:
            resp = client.post(url, json=payload)

        if resp.status_code != 200:
            print(f"⚠️  [Classifier] HTTP {resp.status_code} — using fallback context")
            return dict(_FALLBACK_CONTEXT)

        raw = ""
        for candidate in resp.json().get("candidates", []):
            for part in candidate.get("content", {}).get("parts", []):
                if part.get("text"):
                    raw += part["text"]

        raw = raw.strip()
        raw = re.sub(r"^```[a-zA-Z]*\n?", "", raw)
        raw = re.sub(r"\n?```$",           "", raw)
        raw = raw.strip()

        ctx = json.loads(raw)
        ctx = _validate_and_fill(ctx)

        print(f"✅ [Classifier] {product_type!r} → "
              f"type={ctx['type']} interaction={ctx['interaction']} "
              f"domain={ctx['domain']} tier={ctx['safety_tier']}")
        return ctx

    except Exception as exc:
        print(f"⚠️  [Classifier] Error: {exc} — using fallback context")
        return dict(_FALLBACK_CONTEXT)


def _validate_and_fill(ctx: dict) -> dict:
    """Ensures all required keys exist and values are within allowed enums."""
    result = dict(_FALLBACK_CONTEXT)

    if ctx.get("type") in _VALID_TYPES:
        result["type"] = ctx["type"]
    if ctx.get("interaction") in _VALID_INTERACTIONS:
        result["interaction"] = ctx["interaction"]
    if ctx.get("domain") and isinstance(ctx["domain"], str):
        result["domain"] = ctx["domain"].lower().strip()
    if ctx.get("primary_benefit") and isinstance(ctx["primary_benefit"], str):
        result["primary_benefit"] = ctx["primary_benefit"].strip()
    if "body_placement" in ctx:
        result["body_placement"] = ctx["body_placement"]
    if ctx.get("gender_specificity") in _VALID_GENDER_SPEC:
        result["gender_specificity"] = ctx["gender_specificity"]
    if ctx.get("safety_tier") in _VALID_TIERS:
        result["safety_tier"] = ctx["safety_tier"]

    return result
