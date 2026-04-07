"""
retriever.py — Chroma-based RAG retrieval engine.

Queries the 6 Chroma collections to retrieve behaviorally relevant
prompt components based on a ProductContext + optional scene/tone.

Uses chromadb's built-in DefaultEmbeddingFunction (local ONNX MiniLM
model, 384-dim) — no external API calls needed for embeddings.
"""

import chromadb
from chromadb.utils.embedding_functions import DefaultEmbeddingFunction

# Collection names — must match ingest.py
_COLLECTIONS = [
    "interaction_rules",
    "domain_guidelines",
    "tone_profiles",
    "scene_templates",
    "safety_rules",
    "platform_audience",
    "prompt_sections",
]


class PromptRetriever:
    """
    Retrieves prompt components from Chroma based on ProductContext.

    Initialize once at server startup by passing the chroma_db path.
    The retriever is stateless after initialization — safe to share.
    """

    def __init__(self, db_path: str):
        self._client = chromadb.PersistentClient(path=db_path)
        self._ef     = DefaultEmbeddingFunction()
        self._cols: dict[str, chromadb.Collection | None] = {}
        self._loaded = False
        self._db_path = db_path

    def _ensure_loaded(self) -> None:
        if self._loaded:
            return
        for name in _COLLECTIONS:
            try:
                self._cols[name] = self._client.get_collection(
                    name=name,
                    embedding_function=self._ef,
                )
            except Exception:
                self._cols[name] = None
                print(f"⚠️  [Retriever] Collection '{name}' not found — run ingest.py first")
        self._loaded = True

    # ── Internal query helper ────────────────────────────────────────────────

    def _query(self, collection: str, query: str, n: int = 2,
               where: dict | None = None) -> list[str]:
        self._ensure_loaded()
        col = self._cols.get(collection)
        if col is None:
            return []
        try:
            count = col.count()
            if count == 0:
                return []
            kwargs: dict = {
                "query_texts": [query],
                "n_results":   min(n, count),
            }
            if where:
                kwargs["where"] = where
            results = col.query(**kwargs)
            return results.get("documents", [[]])[0]
        except Exception as exc:
            print(f"⚠️  [Retriever] query error on '{collection}': {exc}")
            return []

    def _query_with_distances(self, collection: str, query: str, n: int = 2,
                              where: dict | None = None) -> tuple[list[str], list[float]]:
        """Like _query but also returns L2 distances for confidence gating.
        Lower distance = higher confidence match. Returns ([], []) on any error."""
        self._ensure_loaded()
        col = self._cols.get(collection)
        if col is None:
            return [], []
        try:
            count = col.count()
            if count == 0:
                return [], []
            kwargs: dict = {
                "query_texts": [query],
                "n_results":   min(n, count),
                "include":     ["documents", "distances"],
            }
            if where:
                kwargs["where"] = where
            results = col.query(**kwargs)
            docs      = results.get("documents", [[]])[0]
            distances = results.get("distances", [[]])[0]
            return docs, distances
        except Exception as exc:
            print(f"⚠️  [Retriever] _query_with_distances error on '{collection}': {exc}")
            return [], []

    def _query_meta(self, collection: str, query: str, n: int = 1,
                    where: dict | None = None) -> list[dict]:
        """Like _query but also returns metadata alongside each document."""
        self._ensure_loaded()
        col = self._cols.get(collection)
        if col is None:
            return []
        try:
            count = col.count()
            if count == 0:
                return []
            kwargs: dict = {
                "query_texts": [query],
                "n_results":   min(n, count),
                "include":     ["documents", "metadatas"],
            }
            if where:
                kwargs["where"] = where
            results = col.query(**kwargs)
            docs  = results.get("documents",  [[]])[0]
            metas = results.get("metadatas",  [[]])[0]
            return [{"doc": d, "meta": m} for d, m in zip(docs, metas)]
        except Exception as exc:
            print(f"⚠️  [Retriever] _query_meta error on '{collection}': {exc}")
            return []

    def _get_prompt_sections(self, prompt_type: str) -> dict[str, str]:
        """
        Retrieves all structural prompt sections for a given prompt type
        from the 'prompt_sections' Chroma collection.
        Returns a dict keyed by section name → raw text (with {vars} intact).
        """
        self._ensure_loaded()
        col = self._cols.get("prompt_sections")
        if col is None:
            return {}
        try:
            result = col.get(
                where={"prompt_type": {"$eq": prompt_type}},
                include=["documents", "metadatas"],
            )
            sections: dict[str, str] = {}
            docs   = result.get("documents") or []
            metas  = result.get("metadatas") or []
            for doc, meta in zip(docs, metas):
                section_key = meta.get("section", "")
                if section_key:
                    # Strip the embedded tags line — keep only the original text
                    lines = doc.split("\n", 1)
                    text  = lines[1] if len(lines) > 1 and lines[0].startswith("tags:") else doc
                    sections[section_key] = text
            return sections
        except Exception as exc:
            print(f"⚠️  [Retriever] _get_prompt_sections error for '{prompt_type}': {exc}")
            return {}
    # ── Public retrieval methods ─────────────────────────────────────────────

    def retrieve_for_image_composition(self, ctx: dict) -> dict:
        """
        Returns components needed by prompt_builder.build_image_composition_prompt().
        """
        interaction    = ctx.get("interaction", "hold")
        body_placement = ctx.get("body_placement") or "hand"
        domain         = ctx.get("domain", "lifestyle")
        safety_tier    = ctx.get("safety_tier", "standard")

        query = (
            f"{interaction} {body_placement} {domain} "
            f"product interaction pose rules advertisement"
        )

        interaction_docs = self._query("interaction_rules", query, n=2)
        safety_docs      = self._query(
            "safety_rules",
            f"{safety_tier} {domain} commercial safety rules",
            n=1,
        )
        domain_docs = self._query(
            "domain_guidelines",
            f"{domain} visual aesthetic brand feel",
            n=1,
        )

        return {
            "interaction_rules": "\n\n".join(interaction_docs),
            "safety_rules":      "\n\n".join(safety_docs),
            "domain_guidelines": "\n\n".join(domain_docs),
            "sections":          self._get_prompt_sections("image_composition"),
        }

    def retrieve_for_script(self, ctx: dict, tone: str) -> dict:
        """
        Returns components needed by prompt_builder.build_script_prompt().
        """
        domain   = ctx.get("domain", "lifestyle")
        audience = ctx.get("target_audience", "general audience")
        platform = ctx.get("platform", "Instagram")

        tone_docs = self._query(
            "tone_profiles",
            f"{tone} tone messaging style script voice",
            n=1,
        )
        domain_docs = self._query(
            "domain_guidelines",
            f"{domain} messaging brand feel audience language",
            n=1,
        )
        audience_docs = self._query(
            "platform_audience",
            f"{audience} {platform} hook strategy pain points messaging",
            n=2,
        )

        return {
            "tone_rules":         "\n\n".join(tone_docs),
            "domain_guidelines":  "\n\n".join(domain_docs),
            "audience_guidelines": "\n\n".join(audience_docs),
            "sections":           self._get_prompt_sections("script"),
        }

    def retrieve_for_veo3(self, ctx: dict, scene: str) -> dict:
        """
        Returns components needed by prompt_builder.build_veo3_scene_prompt().
        """
        interaction = ctx.get("interaction", "hold")
        domain      = ctx.get("domain", "lifestyle")
        safety_tier = ctx.get("safety_tier", "standard")

        # Scene config — try exact match first, fall back to semantic
        scene_docs = self._query(
            "scene_templates",
            f"{scene} scene direction environment lighting camera",
            n=1,
            where={"scene": {"$eq": scene}},
        )
        if not scene_docs:
            scene_docs = self._query(
                "scene_templates",
                f"{scene} scene direction camera lighting model",
                n=1,
            )

        # Global visual DNA
        dna_docs = self._query(
            "scene_templates",
            "global visual dna palette lighting aesthetic consistency",
            n=1,
            where={"scene": {"$eq": "global"}},
        )
        if not dna_docs:
            dna_docs = self._query(
                "scene_templates",
                "global palette lighting aesthetic forbidden",
                n=1,
            )

        interaction_docs = self._query(
            "interaction_rules",
            f"{interaction} {domain} product veo3 action guidance safe commercial",
            n=2,
        )
        safety_results = self._query_meta(
            "safety_rules",
            f"{safety_tier} {domain} veo3 safety rules presenter",
            n=1,
        )
        safety_docs = [r["doc"] for r in safety_results]
        negative_prompt = safety_results[0]["meta"].get("negative_prompt", "") if safety_results else ""

        return {
            "scene_config":      "\n\n".join(scene_docs),
            "visual_dna":        "\n\n".join(dna_docs),
            "interaction_rules": "\n\n".join(interaction_docs),
            "safety_rules":      "\n\n".join(safety_docs),
            "negative_prompt":   negative_prompt,
            "sections":          self._get_prompt_sections("veo3"),
        }

    def get_scene_config(self, scene_key: str) -> dict:
        """
        Returns the full directorial config dict for a scene (hook / body / cta / global).
        Reads from scene_templates.json in the RAG knowledge base.
        Returns an empty dict if the scene_key is not found.
        """
        import json
        import os

        kb_path = os.path.join(
            os.path.dirname(self._db_path),
            "knowledge_base", "prompt_templates", "scene_templates.json",
        )
        try:
            with open(kb_path, "r", encoding="utf-8") as f:
                scenes = json.load(f)
            for entry in scenes:
                if entry.get("scene") == scene_key:
                    return entry
        except Exception as exc:
            print(f"⚠️  [Retriever] get_scene_config error: {exc}")
        return {}
