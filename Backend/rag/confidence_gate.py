"""
confidence_gate.py — 3-tier confidence gate for dynamic RAG retrieval.

Sits between the retriever and prompt_builder. Inspects ChromaDB vector
distances and routes each component request through one of three paths:

  HIGH   (dist < THRESHOLD_HIGH)   → return KB doc directly (fast, free)
  MEDIUM (dist < THRESHOLD_MEDIUM) → LLM adapts KB examples for this product
  LOW    (dist ≥ THRESHOLD_MEDIUM) → LLM generates fresh from scratch

Generated entries are stored back to ChromaDB (via upsert) and MySQL
so they enrich the KB organically from real production traffic.

Thresholds are calibrated for MiniLM L2 distances. Log distances in
production for a week and adjust THRESHOLD_HIGH / THRESHOLD_MEDIUM
based on your distribution.
"""

import hashlib
import json
import os
import re
import time
from typing import Any

from . import rate_limiter as _rate_limiter

import httpx

from .retriever import PromptRetriever

# ── Tunable thresholds ──────────────────────────────────────────────────────
THRESHOLD_HIGH   = 0.70   # dist < 0.70  → KB directly
THRESHOLD_MEDIUM = 1.30   # dist < 1.30  → LLM few-shot; ≥ 1.30 → full gen

# ── Gemini constants ────────────────────────────────────────────────────────
_GEMINI_REST = "https://generativelanguage.googleapis.com/v1beta/models"
_TEXT_MODEL  = "gemini-2.5-flash"

# ── Collection purpose descriptions (used in generation prompts) ────────────
_COLLECTION_PURPOSE = {
    "interaction_rules": (
        "product interaction and pose rules for commercial advertisement avatars — "
        "how an avatar should hold, wear, apply, or demonstrate a product"
    ),
    "domain_guidelines": (
        "domain-specific messaging, visual aesthetic, audience hook, and brand feel "
        "guidelines for advertisement campaigns"
    ),
    "tone_profiles": (
        "tone and voice style guides for advertisement scripts — "
        "messaging style, hook patterns, body patterns, CTA patterns"
    ),
    "scene_templates": (
        "Veo3 video scene direction — environment, lighting, framing, model state, "
        "silence action for commercial advertisement video clips"
    ),
    "safety_rules": (
        "content safety rules for a product safety tier — presenter rules, "
        "action rules, forbidden content descriptions for commercial ads"
    ),
    "platform_audience": (
        "platform and audience targeting guidelines — hook strategy, language register, "
        "message focus, content strategy for different audience segments"
    ),
}


def _gemini_call(prompt: str, api_key: str, temperature: float = 0.3) -> str:
    """Single Gemini REST call. Returns generated text or '' on failure."""
    _rate_limiter.wait("ConfidenceGate")
    url     = f"{_GEMINI_REST}/{_TEXT_MODEL}:generateContent?key={api_key}"
    payload = {
        "contents": [{"role": "user", "parts": [{"text": prompt}]}],
        "generationConfig": {"temperature": temperature},
    }
    try:
        with httpx.Client(timeout=30.0) as client:
            resp = client.post(url, json=payload)
        if resp.status_code != 200:
            print(f"⚠️  [ConfidenceGate] Gemini HTTP {resp.status_code}")
            return ""
        data = resp.json()
        text = ""
        for candidate in data.get("candidates", []):
            for part in candidate.get("content", {}).get("parts", []):
                if part.get("text"):
                    text += part["text"]
        return text.strip()
    except Exception as exc:
        print(f"⚠️  [ConfidenceGate] Gemini call failed: {exc}")
        return ""


def _entry_id(collection: str, ctx: dict, query: str) -> str:
    """Deterministic ID for a generated entry — avoids collisions with KB IDs."""
    key = f"{collection}::{ctx.get('type','')}::{ctx.get('domain','')}::{query[:80]}"
    digest = hashlib.sha256(key.encode()).hexdigest()[:12]
    return f"gen-{collection[:20]}-{digest}"


class ConfidenceGate:
    """
    Routes retrieval requests through 3 tiers based on ChromaDB distance.
    Stores generated entries back to ChromaDB and MySQL.
    """

    def __init__(self, retriever: "PromptRetriever", api_key: str, db_path: str):
        self._retriever = retriever
        self._api_key   = api_key
        self._db_path   = db_path

    # ── Tier classification ──────────────────────────────────────────────────

    def _tier(self, distances: list[float]) -> str:
        if not distances:
            return "low"
        min_dist = min(distances)
        if min_dist < THRESHOLD_HIGH:
            return "high"
        if min_dist < THRESHOLD_MEDIUM:
            return "medium"
        return "low"

    # ── Main dispatch ────────────────────────────────────────────────────────

    def resolve(
        self,
        collection: str,
        query: str,
        ctx: dict,
        n: int = 2,
        where: dict | None = None,
    ) -> str:
        """
        Retrieves the best component text for a collection + query.
        Routes through HIGH / MEDIUM / LOW based on vector distance.
        Returns concatenated doc text (same shape as old _query() join).
        """
        docs, distances = self._retriever._query_with_distances(
            collection, query, n=n, where=where
        )

        tier = self._tier(distances)
        min_dist = min(distances) if distances else 999.0

        print(
            f"  🎯 [Gate] {collection:<22} dist={min_dist:.3f}  tier={tier.upper()}"
        )

        if tier == "high":
            return "\n\n".join(docs)

        if tier == "medium":
            result = self._llm_few_shot(collection, query, docs, ctx)
            if result:
                entry_id = _entry_id(collection, ctx, query)
                meta     = self.__build_meta(collection, ctx)
                self._store_generated(collection, entry_id, result, meta, "few_shot", ctx)
                return result
            # Fallback to docs if generation fails
            return "\n\n".join(docs)

        # low — full generation
        result = self._llm_full_generate(collection, query, ctx)
        if result:
            entry_id = _entry_id(collection, ctx, query)
            meta     = self.__build_meta(collection, ctx)
            self._store_generated(collection, entry_id, result, meta, "full_gen", ctx)
            return result
        # Last resort: use whatever was retrieved even if low-confidence
        return "\n\n".join(docs)

    # ── Batch resolve (multiple components → 1 Gemini call) ─────────────────

    def resolve_batch(self, items: list[dict], ctx: dict) -> dict[str, str]:
        """
        Resolve multiple components, batching all MEDIUM/LOW items into ONE
        Gemini call instead of one call per component.

        Each item: {"collection": str, "query": str, "n": int, "where": dict|None}
        Returns:   {collection: resolved_text}
        """
        results: dict[str, str] = {}
        needs_gen: list[dict]   = []

        # Phase 1 — distance check for every item (no Gemini calls)
        for item in items:
            col   = item["collection"]
            query = item["query"]
            docs, distances = self._retriever._query_with_distances(
                col, query, n=item.get("n", 2), where=item.get("where")
            )
            tier     = self._tier(distances)
            min_dist = min(distances) if distances else 999.0
            print(f"  \U0001f3af [Gate] {col:<22} dist={min_dist:.3f}  tier={tier.upper()}")

            if tier == "high":
                results[col] = "\n\n".join(docs)
            else:
                needs_gen.append({"collection": col, "query": query,
                                   "tier": tier, "docs": docs})

        if not needs_gen:
            return results  # all HIGH — zero Gemini calls

        # Phase 2 — one Gemini call for all MEDIUM/LOW
        print(f"  \U0001f501 [Gate] Batching {len(needs_gen)} component(s) \u2192 1 Gemini call")
        generated = self._llm_batch_generate(needs_gen, ctx)

        for item in needs_gen:
            col      = item["collection"]
            fallback = "\n\n".join(item["docs"])
            text     = generated.get(col) or fallback
            results[col] = text

            if text and text != fallback:
                entry_id = _entry_id(col, ctx, item["query"])
                meta     = self.__build_meta(col, ctx)
                gen_by   = "few_shot" if item["tier"] == "medium" else "full_gen"
                self._store_generated(col, entry_id, text, meta, gen_by, ctx)

        return results

    def _llm_batch_generate(self, items: list[dict], ctx: dict) -> dict[str, str]:
        """Single Gemini call generating all non-HIGH components. Returns {col: text}."""
        product     = ctx.get("product_type", "product")
        domain      = ctx.get("domain", "lifestyle")
        interaction = ctx.get("interaction", "hold")
        safety_tier = ctx.get("safety_tier", "standard")
        p_type      = ctx.get("type", "digital")
        benefit     = ctx.get("primary_benefit", "")

        context_block = (
            f"Product context (applies to ALL components):\n"
            f"  Product type: {product} | Type: {p_type} | Domain: {domain}\n"
            f"  Interaction: {interaction} | Safety tier: {safety_tier}\n"
            f"  Primary benefit: {benefit}\n"
        )

        component_blocks = ""
        output_keys      = []
        for item in items:
            col     = item["collection"]
            output_keys.append(col)
            purpose = _COLLECTION_PURPOSE.get(col, col)
            docs    = item["docs"]
            tier    = item["tier"]

            if tier == "medium" and docs:
                examples = "\n---\n".join(docs)
                component_blocks += (
                    f'\n\u2500\u2500 COMPONENT "{col}" \u2500\u2500\n'
                    f"Purpose: {purpose}\n"
                    f"Style examples (adapt for this product \u2014 do not copy):\n"
                    f"===\n{examples}\n===\n"
                )
            else:
                style_docs, _ = self._retriever._query_with_distances(
                    col, "general commercial advertisement", n=2
                )
                style_section = (
                    f"Style reference (match format/tone only):\n===\n"
                    f"{chr(10).join(style_docs)}\n==="
                    if style_docs else ""
                )
                component_blocks += (
                    f'\n\u2500\u2500 COMPONENT "{col}" \u2500\u2500\n'
                    f"Purpose: {purpose}\n"
                    f"{style_section}\n"
                    f"Generate from scratch \u2014 no close KB match exists.\n"
                )

        keys_json = json.dumps({k: "<rule/guideline text>" for k in output_keys}, indent=2)
        prompt = (
            f"You are an expert commercial advertisement production rule generator.\n\n"
            f"{context_block}\n"
            f"Generate one rule/guideline for EACH component below.\n"
            f"Rules:\n"
            f"  - Return ONLY valid JSON with the exact keys shown\n"
            f"  - Each value is the rule text only \u2014 no nested JSON, no preamble\n"
            f"  - Be specific to this product \u2014 generic rules are not acceptable\n"
            f"  - Match the length, tone, and specificity of the examples\n"
            f"  - Apply safety tier \"{safety_tier}\" restrictions throughout\n"
            f"{component_blocks}\n"
            f"Return JSON:\n{keys_json}"
        )

        raw = _gemini_call(prompt, self._api_key, temperature=0.35)
        if not raw:
            return {}
        raw = re.sub(r"^```[a-zA-Z]*\n?", "", raw.strip())
        raw = re.sub(r"\n?```$", "", raw).strip()
        try:
            return json.loads(raw)
        except json.JSONDecodeError:
            print(f"\u26a0\ufe0f  [Gate] Batch JSON parse failed. Raw:\n{raw[:400]}")
            return {}

    # ── LLM few-shot (medium tier) ───────────────────────────────────────────

    def _llm_few_shot(
        self, collection: str, query: str, docs: list[str], ctx: dict
    ) -> str:
        purpose     = _COLLECTION_PURPOSE.get(collection, collection)
        examples    = "\n---\n".join(docs) if docs else "(none available)"
        product     = ctx.get("product_type", "product")
        domain      = ctx.get("domain", "lifestyle")
        interaction = ctx.get("interaction", "hold")
        safety_tier = ctx.get("safety_tier", "standard")
        p_type      = ctx.get("type", "digital")

        prompt = f"""You are an expert commercial advertisement production rule generator.

Your task: Generate a {collection.replace('_', ' ')} entry for the product described below.
Purpose of this collection: {purpose}

Here are {len(docs)} similar example entries from the knowledge base (use these as style and format reference only):
===
{examples}
===

Generate a new entry for this specific product/context:
- Product type: {product}
- Classification type: {p_type}
- Domain: {domain}
- Interaction: {interaction}
- Safety tier: {safety_tier}
- Query context: {query}

Rules:
- Output ONLY the rule/guideline text itself — no JSON, no IDs, no keys
- Match the length, tone, and specificity of the examples above
- Be specific to the product type and domain, not generic
- Follow the same content safety standards as the examples
- Do not include forbidden content types shown as forbidden in examples"""

        return _gemini_call(prompt, self._api_key, temperature=0.3)

    # ── LLM full generation (low tier) ──────────────────────────────────────

    def _llm_full_generate(self, collection: str, query: str, ctx: dict) -> str:
        purpose     = _COLLECTION_PURPOSE.get(collection, collection)
        product     = ctx.get("product_type", "product")
        domain      = ctx.get("domain", "lifestyle")
        interaction = ctx.get("interaction", "hold")
        safety_tier = ctx.get("safety_tier", "standard")
        p_type      = ctx.get("type", "digital")
        benefit     = ctx.get("primary_benefit", "")

        # Pull 2 random examples from collection for style reference
        style_docs, _ = self._retriever._query_with_distances(
            collection, "general commercial advertisement", n=2
        )
        style_section = (
            f"\nStyle reference (DO NOT copy — match the format and tone only):\n"
            f"===\n{chr(10).join(style_docs)}\n==="
            if style_docs else ""
        )

        prompt = f"""You are an expert commercial advertisement production rule generator.

Your task: Generate a brand new {collection.replace('_', ' ')} entry.
Purpose of this collection: {purpose}

This product is NOVEL — it does not match any existing category closely.
You must generate a highly specific and accurate entry from scratch.

Product details:
- Product name/type: {product}
- Classification type: {p_type}
- Domain: {domain}
- Intended interaction: {interaction}
- Safety tier: {safety_tier}
- Primary benefit: {benefit}
- Retrieval query context: {query}
{style_section}

Requirements:
- Output ONLY the rule/guideline text — no JSON, no keys, no preamble
- Be highly specific to this product — generic rules are not acceptable
- Maintain professional commercial advertisement standards
- Safety tier "{safety_tier}": apply appropriate content restrictions
- Address the specific interaction type "{interaction}" for this product"""

        return _gemini_call(prompt, self._api_key, temperature=0.4)

    # ── Storage ──────────────────────────────────────────────────────────────

    def _store_generated(
        self,
        collection: str,
        entry_id: str,
        doc_text: str,
        metadata: dict,
        generated_by: str,
        ctx: dict,
    ) -> None:
        """Upserts generated entry into ChromaDB and records it in MySQL kb_entries."""
        self._upsert_chroma(collection, entry_id, doc_text, metadata)
        self._insert_mysql(collection, entry_id, doc_text, metadata, generated_by, ctx)

    def _upsert_chroma(
        self, collection: str, entry_id: str, doc_text: str, metadata: dict
    ) -> None:
        try:
            self._retriever._ensure_loaded()
            col = self._retriever._cols.get(collection)
            if col is None:
                print(f"⚠️  [Gate] ChromaDB collection '{collection}' not available for upsert")
                return
            # metadata values must be str/int/float/bool for Chroma
            safe_meta = {k: (str(v) if v is not None else "") for k, v in metadata.items()}
            col.upsert(ids=[entry_id], documents=[doc_text], metadatas=[safe_meta])
            # Invalidate retriever load cache so new entry is visible immediately
            self._retriever._cols[collection] = self._retriever._client.get_collection(
                name=collection,
                embedding_function=self._retriever._ef,
            )
            print(f"  ✅ [Gate] Upserted '{entry_id}' into ChromaDB '{collection}'")
        except Exception as exc:
            print(f"⚠️  [Gate] ChromaDB upsert failed for '{entry_id}': {exc}")

    def _insert_mysql(
        self,
        collection: str,
        entry_id: str,
        doc_text: str,
        metadata: dict,
        generated_by: str,
        ctx: dict,
    ) -> None:
        try:
            import mysql.connector
            from mysql.connector import Error as MySQLError
            conn = mysql.connector.connect(
                host    =os.getenv("DB_HOST", "localhost"),
                port    =int(os.getenv("DB_PORT", "3306")),
                database=os.getenv("DB_NAME", "adaura"),
                user    =os.getenv("DB_USER", "root"),
                password=os.getenv("DB_PASSWORD", ""),
                autocommit=True,
            )
            cur = conn.cursor()
            cur.execute(
                """
                INSERT INTO kb_entries
                    (id, collection, doc_text, metadata, generated_by, ctx_snapshot)
                VALUES (%s, %s, %s, %s, %s, %s)
                ON DUPLICATE KEY UPDATE
                    doc_text     = VALUES(doc_text),
                    metadata     = VALUES(metadata),
                    generated_by = VALUES(generated_by),
                    ctx_snapshot = VALUES(ctx_snapshot)
                """,
                (
                    entry_id,
                    collection,
                    doc_text,
                    json.dumps(metadata),
                    generated_by,
                    json.dumps(ctx),
                ),
            )
            cur.close()
            conn.close()
            print(f"  ✅ [Gate] Stored '{entry_id}' in MySQL kb_entries ({generated_by})")
        except Exception as exc:
            # Non-fatal: ChromaDB already has it, MySQL is audit trail only
            print(f"⚠️  [Gate] MySQL kb_entries insert failed for '{entry_id}': {exc}")

    # ── Metadata builder ─────────────────────────────────────────────────────

    def __build_meta(self, collection: str, ctx: dict) -> dict:
        """Build minimal ChromaDB-compatible metadata for a generated entry."""
        base = {
            "generated": "true",
            "safety_tier": ctx.get("safety_tier", "standard"),
        }
        if collection == "interaction_rules":
            base.update({
                "interaction":    ctx.get("interaction", "hold"),
                "body_placement": ctx.get("body_placement") or "hand",
                "gender_match":   "any",
                "is_fallback":    "False",
            })
        elif collection == "domain_guidelines":
            base["domain"] = ctx.get("domain", "lifestyle")
        elif collection == "tone_profiles":
            base["tone_key"] = ctx.get("tone", "relatable")
            base["energy"]   = "medium"
        elif collection == "scene_templates":
            base["scene"] = ctx.get("scene", "hook")
        elif collection == "platform_audience":
            base["source"]   = "audience"
            base["audience"] = ctx.get("target_audience", "general")
        return base


# ── SmartRetriever ──────────────────────────────────────────────────────────

class SmartRetriever(PromptRetriever):
    """
    Drop-in replacement for PromptRetriever that adds confidence-gated
    retrieval. Exposes identical public API — no changes needed in main.py
    call sites beyond swapping the class used at initialization.

    Sections (structural prompt headers) always bypass the confidence gate
    — they are exact-match lookups by prompt_type, not semantic content.
    """

    def __init__(self, db_path: str, api_key: str):
        super().__init__(db_path=db_path)
        self._gate = ConfidenceGate(
            retriever=self,
            api_key=api_key,
            db_path=db_path,
        )

    # ── Override: image composition ──────────────────────────────────────────

    def retrieve_for_image_composition(self, ctx: dict) -> dict:
        interaction    = ctx.get("interaction", "hold")
        body_placement = ctx.get("body_placement") or "hand"
        domain         = ctx.get("domain", "lifestyle")
        safety_tier    = ctx.get("safety_tier", "standard")

        r = self._gate.resolve_batch([
            {
                "collection": "interaction_rules",
                "query":      f"{interaction} {body_placement} {domain} product interaction pose rules advertisement",
                "n":          2,
            },
            {
                "collection": "safety_rules",
                "query":      f"{safety_tier} {domain} commercial safety rules",
                "n":          1,
            },
            {
                "collection": "domain_guidelines",
                "query":      f"{domain} visual aesthetic brand feel",
                "n":          1,
            },
        ], ctx)

        return {
            "interaction_rules": r.get("interaction_rules", ""),
            "safety_rules":      r.get("safety_rules", ""),
            "domain_guidelines": r.get("domain_guidelines", ""),
            "sections":          self._get_prompt_sections("image_composition"),
        }

    # ── Override: script ─────────────────────────────────────────────────────

    def retrieve_for_script(self, ctx: dict, tone: str) -> dict:
        domain   = ctx.get("domain", "lifestyle")
        audience = ctx.get("target_audience", "general audience")
        platform = ctx.get("platform", "Instagram")

        gate_ctx = dict(ctx, tone=tone)

        r = self._gate.resolve_batch([
            {
                "collection": "tone_profiles",
                "query":      f"{tone} tone messaging style script voice",
                "n":          1,
            },
            {
                "collection": "domain_guidelines",
                "query":      f"{domain} messaging brand feel audience language",
                "n":          1,
            },
            {
                "collection": "platform_audience",
                "query":      f"{audience} {platform} hook strategy pain points messaging",
                "n":          2,
            },
        ], gate_ctx)

        return {
            "tone_rules":          r.get("tone_profiles", ""),
            "domain_guidelines":   r.get("domain_guidelines", ""),
            "audience_guidelines": r.get("platform_audience", ""),
            "sections":            self._get_prompt_sections("script"),
        }

    # ── Override: veo3 ───────────────────────────────────────────────────────

    def retrieve_for_veo3(self, ctx: dict, scene: str) -> dict:
        interaction = ctx.get("interaction", "hold")
        domain      = ctx.get("domain", "lifestyle")
        safety_tier = ctx.get("safety_tier", "standard")

        gate_ctx = dict(ctx, scene=scene)

        # scene_templates appears twice (scene-specific + global) — resolve separately
        # since they have different `where` filters and different metadata keys.
        scene_text = self._gate.resolve(
            "scene_templates",
            f"{scene} scene direction environment lighting camera",
            gate_ctx,
            n=1,
            where={"scene": {"$eq": scene}},
        )
        if not scene_text:
            scene_text = self._gate.resolve(
                "scene_templates",
                f"{scene} scene direction camera lighting model",
                gate_ctx,
                n=1,
            )

        dna_text = self._gate.resolve(
            "scene_templates",
            "global visual dna palette lighting aesthetic consistency",
            gate_ctx,
            n=1,
            where={"scene": {"$eq": "global"}},
        )
        if not dna_text:
            dna_text = self._gate.resolve(
                "scene_templates",
                "global palette lighting aesthetic forbidden",
                gate_ctx,
                n=1,
            )

        # interaction_rules + safety_rules batched together
        r = self._gate.resolve_batch([
            {
                "collection": "interaction_rules",
                "query":      f"{interaction} {domain} product veo3 action guidance safe commercial",
                "n":          2,
            },
            {
                "collection": "safety_rules",
                "query":      f"{safety_tier} {domain} veo3 safety rules presenter",
                "n":          1,
            },
        ], gate_ctx)

        # negative_prompt needs metadata field — _query_meta bypasses gate
        safety_results  = self._query_meta(
            "safety_rules",
            f"{safety_tier} {domain} veo3 safety rules presenter",
            n=1,
        )
        negative_prompt = safety_results[0]["meta"].get("negative_prompt", "") if safety_results else ""

        return {
            "scene_config":      scene_text,
            "visual_dna":        dna_text,
            "interaction_rules": r.get("interaction_rules", ""),
            "safety_rules":      r.get("safety_rules", ""),
            "negative_prompt":   negative_prompt,
            "sections":          self._get_prompt_sections("veo3"),
        }
