"""
ingest.py — One-time knowledge base ingestion script.

Reads all 7 JSON files from knowledge_base/prompt_templates/,
creates document representations, and stores them in Chroma
with metadata for filtered retrieval.

Run once:
    python3.10 Backend/rag/ingest.py

Re-run any time the JSON files change to refresh the vector DB.
Uses chromadb's DefaultEmbeddingFunction (local ONNX MiniLM, 384-dim)
— no external API calls needed.

Collections created:
    interaction_rules   — product interaction & pose rules
    domain_guidelines   — domain-specific messaging & aesthetics
    tone_profiles       — tone style guides (10 tones)
    scene_templates     — Veo3 scene directorial templates + global DNA
    safety_rules        — content safety per product safety tier
    platform_audience   — platform + audience guidelines (merged)
"""

import json
import os
import sys

# Allow running from any directory
_THIS_DIR   = os.path.dirname(os.path.abspath(__file__))
_KB_DIR     = os.path.join(_THIS_DIR, "knowledge_base", "prompt_templates")
_CHROMA_DIR = os.path.join(_THIS_DIR, "chroma_db")

try:
    import chromadb
    from chromadb.utils.embedding_functions import DefaultEmbeddingFunction
except ImportError:
    sys.exit("❌  chromadb not installed. Run: pip install chromadb")


def _load_json(filename: str) -> list[dict]:
    path = os.path.join(_KB_DIR, filename)
    with open(path, "r", encoding="utf-8") as f:
        data = json.load(f)
    print(f"   📄 {filename}: {len(data)} entries")
    return data


def _doc_text(entry: dict, extra_fields: list[str] | None = None) -> str:
    """
    Builds a plain-text representation of a JSON entry for embedding.
    Joins tags + key text fields for semantic similarity.
    """
    parts: list[str] = []

    # Tags provide semantic anchors
    if entry.get("tags"):
        parts.append("tags: " + ", ".join(entry["tags"]))

    # Include these fields as text if present
    text_fields = extra_fields or [
        "rule", "veo3_guidance", "image_pose", "description",
        "messaging_style", "hook_pattern", "body_pattern", "cta_pattern",
        "presenter_rules", "action_rules", "forbidden",
        "visual_aesthetic", "audience_hook", "brand_feel",
        "profile", "pain_points", "aspirations", "hook_strategy",
        "language_register", "message_focus",
        "environment", "lighting", "framing", "model_state", "silence_action",
        "full_text", "content_strategy", "format",
    ]
    for field in text_fields:
        val = entry.get(field)
        if val and isinstance(val, str):
            parts.append(f"{field}: {val}")

    return "\n".join(parts)


def _reset_collection(client: chromadb.ClientAPI,
                      name: str,
                      ef: DefaultEmbeddingFunction) -> chromadb.Collection:
    """Deletes and recreates a collection (idempotent re-ingestion)."""
    try:
        client.delete_collection(name)
        print(f"   🗑  Deleted existing '{name}' collection")
    except Exception:
        pass
    return client.create_collection(name=name, embedding_function=ef)


def ingest_interaction_rules(client, ef) -> None:
    print("\n📥 Ingesting: interaction_rules")
    col  = _reset_collection(client, "interaction_rules", ef)
    data = _load_json("interaction_rules.json")

    ids, docs, metas = [], [], []
    for entry in data:
        ids.append(entry["id"])
        docs.append(_doc_text(entry))
        metas.append({
            "interaction":    entry.get("interaction", "hold"),
            "body_placement": entry.get("body_placement") or "hand",
            "safety_tier":    entry.get("safety_tier", "standard"),
            "gender_match":   entry.get("gender_match", "any"),
            "is_fallback":    str(entry.get("is_fallback", False)),
        })

    col.add(ids=ids, documents=docs, metadatas=metas)
    print(f"   ✅ {len(ids)} documents ingested into 'interaction_rules'")


def ingest_domain_guidelines(client, ef) -> None:
    print("\n📥 Ingesting: domain_guidelines")
    col  = _reset_collection(client, "domain_guidelines", ef)
    data = _load_json("domain_guidelines.json")

    ids, docs, metas = [], [], []
    for entry in data:
        ids.append(entry["id"])
        docs.append(_doc_text(entry))
        metas.append({"domain": entry.get("domain", "lifestyle")})

    col.add(ids=ids, documents=docs, metadatas=metas)
    print(f"   ✅ {len(ids)} documents ingested into 'domain_guidelines'")


def ingest_tone_profiles(client, ef) -> None:
    print("\n📥 Ingesting: tone_profiles")
    col  = _reset_collection(client, "tone_profiles", ef)
    data = _load_json("tone_profiles.json")

    ids, docs, metas = [], [], []
    for entry in data:
        ids.append(entry["id"])
        docs.append(_doc_text(entry))
        metas.append({
            "tone_key": entry.get("tone_key", entry["id"]),
            "energy":   entry.get("energy", "medium"),
        })

    col.add(ids=ids, documents=docs, metadatas=metas)
    print(f"   ✅ {len(ids)} documents ingested into 'tone_profiles'")


def ingest_scene_templates(client, ef) -> None:
    print("\n📥 Ingesting: scene_templates")
    col  = _reset_collection(client, "scene_templates", ef)
    data = _load_json("scene_templates.json")

    ids, docs, metas = [], [], []
    for entry in data:
        ids.append(entry["id"])
        docs.append(_doc_text(entry))
        metas.append({
            "scene":          entry.get("scene", "global"),
            "scene_number":   str(entry.get("scene_number", 0)),
            "dialogue_secs":  str(entry.get("dialogue_seconds", 0)),
            "silence_secs":   str(entry.get("silence_seconds", 0)),
        })

    col.add(ids=ids, documents=docs, metadatas=metas)
    print(f"   ✅ {len(ids)} documents ingested into 'scene_templates'")


def ingest_safety_rules(client, ef) -> None:
    print("\n📥 Ingesting: safety_rules")
    col  = _reset_collection(client, "safety_rules", ef)
    data = _load_json("safety_rules.json")

    ids, docs, metas = [], [], []
    for entry in data:
        ids.append(entry["id"])
        docs.append(_doc_text(entry))
        metas.append({
            "safety_tier":     entry.get("safety_tier", "standard"),
            "negative_prompt": entry.get("negative_prompt", ""),
        })

    col.add(ids=ids, documents=docs, metadatas=metas)
    print(f"   ✅ {len(ids)} documents ingested into 'safety_rules'")


def ingest_platform_audience(client, ef) -> None:
    """Merges platform_guidelines + audience_guidelines into one collection."""
    print("\n📥 Ingesting: platform_audience (platform + audience merged)")
    col      = _reset_collection(client, "platform_audience", ef)
    platform = _load_json("platform_guidelines.json")
    audience = _load_json("audience_guidelines.json")

    ids, docs, metas = [], [], []

    for entry in platform:
        ids.append(f"platform-{entry['id']}")
        docs.append(_doc_text(entry))
        metas.append({
            "source":   "platform",
            "platform": entry.get("platform", "instagram"),
        })

    for entry in audience:
        ids.append(f"audience-{entry['id']}")
        docs.append(_doc_text(entry))
        metas.append({
            "source":   "audience",
            "audience": entry.get("audience", "general"),
        })

    col.add(ids=ids, documents=docs, metadatas=metas)
    print(f"   ✅ {len(ids)} documents ingested into 'platform_audience'")


def ingest_prompt_sections(client, ef) -> None:
    """Ingests all prompt structural sections (headers, rules, output formats)
    for the 3 prompt types into a single 'prompt_sections' collection.
    These replace the hardcoded f-string templates in prompt_builder.py.
    """
    print("\n📥 Ingesting: prompt_sections (image / script / veo3 structural templates)")
    col = _reset_collection(client, "prompt_sections", ef)

    files = [
        "image_prompt_sections.json",
        "script_prompt_sections.json",
        "veo3_prompt_sections.json",
    ]

    ids, docs, metas = [], [], []
    for filename in files:
        data = _load_json(filename)
        for entry in data:
            ids.append(entry["id"])
            # Embed tags + section text for semantic retrieval
            tag_str = "tags: " + ", ".join(entry.get("tags", []))
            ids_doc = f"{tag_str}\n{entry.get('text', '')}"
            docs.append(ids_doc)
            metas.append({
                "prompt_type": entry.get("prompt_type", ""),
                "section":     entry.get("section", ""),
                "order":       str(entry.get("order", 0)),
            })

    col.add(ids=ids, documents=docs, metadatas=metas)
    print(f"   ✅ {len(ids)} documents ingested into 'prompt_sections'")


def ingest_single_entry(
    client: chromadb.ClientAPI,
    ef: DefaultEmbeddingFunction,
    collection_name: str,
    entry_id: str,
    doc_text: str,
    metadata: dict,
) -> None:
    """
    Upserts a single document into an existing Chroma collection at runtime.
    Safe to call while the server is running — does NOT wipe the collection.
    Called by ConfidenceGate._store_generated() to persist LLM-generated entries.

    Args:
        client:          Chroma PersistentClient instance.
        ef:              DefaultEmbeddingFunction instance.
        collection_name: One of the 7 collection names (must already exist).
        entry_id:        Unique document ID (e.g. 'gen-interaction_rules-abc123').
        doc_text:        Plain text to embed and store.
        metadata:        Dict of string-valued metadata fields.
    """
    try:
        col = client.get_or_create_collection(name=collection_name, embedding_function=ef)
        safe_meta = {k: (str(v) if v is not None else "") for k, v in metadata.items()}
        col.upsert(ids=[entry_id], documents=[doc_text], metadatas=[safe_meta])
        print(f"   ✅ [ingest_single_entry] '{entry_id}' → '{collection_name}'")
    except Exception as exc:
        print(f"   ⚠️  [ingest_single_entry] Failed for '{entry_id}': {exc}")


def main() -> None:
    print("=" * 60)
    print("  AdAura RAG Knowledge Base Ingestion")
    print(f"  Chroma DB : {_CHROMA_DIR}")
    print(f"  KB path   : {_KB_DIR}")
    print("=" * 60)

    if not os.path.isdir(_KB_DIR):
        sys.exit(f"❌  Knowledge base directory not found: {_KB_DIR}")

    client = chromadb.PersistentClient(path=_CHROMA_DIR)
    ef     = DefaultEmbeddingFunction()

    ingest_interaction_rules(client, ef)
    ingest_domain_guidelines(client, ef)
    ingest_tone_profiles(client, ef)
    ingest_scene_templates(client, ef)
    ingest_safety_rules(client, ef)
    ingest_platform_audience(client, ef)
    ingest_prompt_sections(client, ef)

    # Verification
    print("\n" + "=" * 60)
    print("  Verification — document counts per collection:")
    for name in ["interaction_rules", "domain_guidelines", "tone_profiles",
                 "scene_templates", "safety_rules", "platform_audience",
                 "prompt_sections"]:
        try:
            count = client.get_collection(name=name, embedding_function=ef).count()
            print(f"    {name:<25} {count:>3} docs")
        except Exception as e:
            print(f"    {name:<25} ❌ {e}")

    print("\n✅  Ingestion complete. RAG knowledge base is ready.")
    print("=" * 60)


if __name__ == "__main__":
    main()
