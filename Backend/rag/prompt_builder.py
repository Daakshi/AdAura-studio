"""
prompt_builder.py — RAG-driven prompt assembler.

Assembles Gemini prompts entirely from components retrieved from Chroma:
  • Structural sections (headers, rules, output formats) — from 'prompt_sections' collection
  • Content components (interaction rules, safety rules, tones, etc.) — from domain collections

All prompt text lives in the knowledge base JSON files. This module
contains only assembly logic — no hardcoded instruction strings.

Public API:
    build_image_composition_prompt(ctx, components, ratio_note, ratio_px) -> str
    build_script_prompt(ctx, components, user_tone, platform, avatar_gender) -> str
    build_veo3_scene_prompt(ctx, cfg, components, dialogue, image_b64) -> str
    build_veo3_batch_prompt(ctx, cfgs, components, dialogues, image_b64) -> str
"""


def _fill(text: str, **kwargs) -> str:
    """Substitute {variable} placeholders in a retrieved section text."""
    for key, value in kwargs.items():
        text = text.replace("{" + key + "}", str(value))
    return text


# ── 1. IMAGE COMPOSITION PROMPT ─────────────────────────────────────────────

def build_image_composition_prompt(
    ctx: dict,
    components: dict,
    ratio_note: str,
    ratio_px: str,
) -> str:
    """
    Assembles the image generation prompt from RAG-retrieved sections and
    content components. All rule text comes from the KB 'prompt_sections'
    collection (image_composition type).
    """
    sections = components.get("sections", {})

    gender_word   = "female" if ctx.get("avatar_gender", "female") == "female" else "male"
    product_type  = ctx.get("product_type", "product")
    product_desc  = ctx.get("product_description", "")
    target_aud    = ctx.get("target_audience", "general audience")
    platform      = ctx.get("platform", "Instagram")

    # Structural sections from KB
    role_header     = _fill(sections.get("role_header",    ""), product_type=product_type, gender_word=gender_word)
    step1_hdr       = sections.get("step1_header",   "")
    step2_hdr       = sections.get("step2_header",   "")
    safety_hdr      = sections.get("safety_header",  "")
    step3_hdr       = sections.get("step3_header",   "")
    execution_rules = sections.get("execution_rules", "")
    technical_specs = _fill(sections.get("technical_specs", ""), ratio_px=ratio_px, ratio_note=ratio_note)
    writing_rules   = sections.get("writing_rules",  "")

    # Content components from RAG domain collections
    interaction_rules = components.get("interaction_rules", "")
    safety_rules      = components.get("safety_rules", "")
    domain_guidelines = components.get("domain_guidelines", "")

    domain_note = f"\nDomain feel  : {domain_guidelines}" if domain_guidelines else ""

    return (
        f"{role_header}\n\n"
        f"{step1_hdr}\n"
        f"Product     : {product_type} — {product_desc}\n"
        f"Avatar      : {gender_word} model\n"
        f"Type        : {ctx.get('type', 'general')} / interaction: {ctx.get('interaction', 'hold')}\n\n"
        f"{step2_hdr}\n"
        f"{interaction_rules}\n\n"
        f"{safety_hdr}\n"
        f"{safety_rules}\n\n"
        f"{step3_hdr}\n"
        f"Canvas      : {ratio_note}\n"
        f"Audience    : {target_aud}\n"
        f"Brand feel  : {platform} premium lifestyle campaign{domain_note}\n\n"
        f"{execution_rules}\n\n"
        f"{technical_specs}\n\n"
        f"{writing_rules}"
    )


# ── 2. SCRIPT GENERATION PROMPT ─────────────────────────────────────────────

def build_script_prompt(
    ctx: dict,
    components: dict,
    user_tone: str,
    platform: str,
    avatar_gender: str,
) -> str:
    """
    Assembles the video script prompt from RAG-retrieved sections and
    content components. All structural text comes from the KB 'prompt_sections'
    collection (script type).
    """
    sections = components.get("sections", {})

    product_type = ctx.get("product_type", "product")
    product_desc = ctx.get("product_description", "")
    target_aud   = ctx.get("target_audience", "general audience")

    # Structural sections from KB
    role_header     = _fill(sections.get("role_header",     ""), platform=platform)
    clip_structure  = sections.get("clip_structure",  "")
    word_count      = sections.get("word_count_rules", "")
    tone_header     = _fill(sections.get("tone_header",     ""), user_tone=user_tone)
    context_header  = sections.get("context_header",  "")
    task_rules      = _fill(sections.get("task_rules",      ""), user_tone=user_tone)

    # Content components from RAG domain collections
    tone_rules        = components.get("tone_rules", "")
    domain_guidelines = components.get("domain_guidelines", "")
    audience_rules    = components.get("audience_guidelines", "")

    context_block = ""
    if domain_guidelines or audience_rules:
        context_block = (
            f"\n{context_header}\n"
            f"{domain_guidelines}\n"
            f"{audience_rules}"
        )

    return (
        f"{role_header}\n\n"
        f"You are given an advertisement image showing a {avatar_gender} model with the product: {product_type}.\n"
        f"Product description: {product_desc}\n"
        f"Target audience: {target_aud}\n"
        f"Platform: {platform}\n"
        f"Requested Tone: {user_tone}\n\n"
        f"{clip_structure}\n\n"
        f"{word_count}\n\n"
        f"{tone_header}\n"
        f"{tone_rules}"
        f"{context_block}\n\n"
        f"{task_rules}"
    )


# ── 3. VEO3 SCENE PROMPT ────────────────────────────────────────────────────

def build_veo3_scene_prompt(
    ctx: dict,
    cfg: dict,
    components: dict,
    dialogue: str,
    image_b64: str | None = None,
) -> str:
    """
    Assembles the Veo-3 scene direction prompt from RAG-retrieved sections
    and content components. All structural text (headers, rules, output
    format) comes from the KB 'prompt_sections' collection (veo3 type).
    """
    sections = components.get("sections", {})

    avatar_gender  = ctx.get("avatar_gender", "female")
    gender_word    = "female woman" if avatar_gender == "female" else "male man"
    gender_pronoun = "she"      if avatar_gender == "female" else "he"
    gender_article = "a female" if avatar_gender == "female" else "a male"

    gvars = dict(gender_word=gender_word, gender_pronoun=gender_pronoun, gender_article=gender_article)

    # Structural sections from KB
    role_header        = sections.get("role_header",           "")
    safety_hdr         = sections.get("safety_header",         "")
    gender_rules       = _fill(sections.get("gender_rules",    ""), **gvars)
    interaction_hdr    = sections.get("interaction_header",    "")
    clip_context_hdr   = sections.get("clip_context_header",   "")
    timing_hdr         = sections.get("timing_header",         "")
    environment_hdr    = sections.get("environment_header",    "")
    global_hdr         = sections.get("global_aesthetic_header", "")
    strict_rules       = _fill(sections.get("strict_rules",    ""), **gvars)
    output_format      = _fill(sections.get("output_format",   ""), **gvars)

    # Content components from RAG domain collections
    interaction_rules = components.get("interaction_rules", "")
    safety_rules      = components.get("safety_rules", "")
    visual_dna        = components.get("visual_dna", "")

    # Scene direction values from the knowledge base scene config
    environment  = cfg.get("environment",  "")
    lighting     = cfg.get("lighting",     "")
    framing      = cfg.get("framing",      "")
    model_state  = cfg.get("model_state",  "")
    product_role = cfg.get("product_role", "")
    dialogue_secs = cfg.get("dialogue_seconds", 5)
    silence_secs  = cfg.get("silence_seconds",  0)
    scene_num     = cfg.get("scene_number",     1)
    scene_type    = cfg.get("scene_type",       "HOOK")
    clip_total    = cfg.get("clip_total",       "~8 seconds")

    # Conditional reference image block (from KB section)
    ref_image_block = ""
    if image_b64:
        ref_image_block = "\n" + _fill(sections.get("reference_image", ""), **gvars) + "\n"

    # Conditional silence block (from KB section header + cfg silence_action)
    silence_block = ""
    if silence_secs > 0:
        silence_hdr    = _fill(sections.get("silence_block_header", ""), silence_secs=str(silence_secs))
        silence_action = cfg.get("silence_action", "")
        silence_block  = f"\n{silence_hdr}\n  {silence_action}\n"

    # Dynamic dialogue header from KB (has {dialogue_secs} var)
    dialogue_hdr = _fill(sections.get("dialogue_header", ""), dialogue_secs=str(dialogue_secs))

    return (
        f"{role_header}\n"
        f"{ref_image_block}\n"
        f"{safety_hdr}\n{safety_rules}\n\n"
        f"{gender_rules}\n\n"
        f"{interaction_hdr}\n{interaction_rules}\n\n"
        f"{clip_context_hdr}\n"
        f"  Scene        : {scene_num} of 3 — {scene_type}\n"
        f"  Product      : {ctx.get('product_type', 'product')}\n"
        f"  Description  : {ctx.get('product_description', '')}\n"
        f"  Audience     : {ctx.get('target_audience', 'general audience')}\n"
        f"  Platform     : {ctx.get('platform', 'Instagram')}\n"
        f"  Clip total   : {clip_total} (Veo-3 fixed length — you cannot change this)\n\n"
        f"{timing_hdr}\n"
        f"  Dialogue portion : {dialogue_secs} seconds of speaking\n"
        f"  Silent portion   : {silence_secs} seconds of intentional visual\n"
        f"  Total            : {dialogue_secs + silence_secs} seconds used of ~8s clip\n"
        f"{silence_block}\n"
        f"{dialogue_hdr}\n"
        f"  \"{dialogue}\"\n\n"
        f"{environment_hdr}\n"
        f"  Setting      : {environment}\n"
        f"  Lighting     : {lighting}\n"
        f"  Camera       : {framing}\n"
        f"  Model state  : {model_state}\n"
        f"  Product role : {product_role}\n\n"
        f"{global_hdr}\n{visual_dna}\n\n"
        f"{strict_rules}\n\n"
        f"{output_format}"
    )


# ── 4. VEO-3 BATCH PROMPT (all 3 scenes → 1 Gemini call) ────────────────────

def build_veo3_batch_prompt(
    ctx: dict,
    cfgs: dict,
    components: dict,
    dialogues: dict,
    image_b64: str | None = None,
) -> str:
    """
    Assembles a single Veo-3 prompt that asks Gemini to return all 3 scene
    JSONs (hook / body / cta) in one response.

    Args:
        ctx:        Product context dict.
        cfgs:       {"hook": cfg_dict, "body": cfg_dict, "cta": cfg_dict}
        components: RAG-retrieved components (shared across all 3 scenes).
        dialogues:  {"hook": str, "body": str, "cta": str}
        image_b64:  Optional base64 image (toggles reference image block).

    Returns:
        Prompt string. Gemini must return:
        {"hook": {5 fields}, "body": {5 fields}, "cta": {5 fields}}
    """
    sections = components.get("sections", {})

    avatar_gender  = ctx.get("avatar_gender", "female")
    gender_word    = "female woman" if avatar_gender == "female" else "male man"
    gender_pronoun = "she"          if avatar_gender == "female" else "he"
    gender_article = "a female"     if avatar_gender == "female" else "a male"

    gvars = dict(
        gender_word=gender_word,
        gender_pronoun=gender_pronoun,
        gender_article=gender_article,
    )

    # ── Shared structural sections ───────────────────────────────────────────
    role_header      = sections.get("role_header",             "")
    safety_hdr       = sections.get("safety_header",           "")
    gender_rules     = _fill(sections.get("gender_rules",      ""), **gvars)
    interaction_hdr  = sections.get("interaction_header",      "")
    clip_context_hdr = sections.get("clip_context_header",     "")
    timing_hdr       = sections.get("timing_header",           "")
    environment_hdr  = sections.get("environment_header",      "")
    global_hdr       = sections.get("global_aesthetic_header", "")
    strict_rules     = _fill(sections.get("strict_rules",      ""), **gvars)
    output_format    = _fill(sections.get("output_format",     ""), **gvars)

    # ── Shared content components ────────────────────────────────────────────
    interaction_rules = components.get("interaction_rules", "")
    safety_rules      = components.get("safety_rules",      "")
    visual_dna        = components.get("visual_dna",        "")

    # ── Reference image block (once at top — image shared across all 3) ─────
    ref_image_block = ""
    if image_b64:
        ref_image_block = "\n" + _fill(sections.get("reference_image", ""), **gvars) + "\n"

    # ── Per-scene specification blocks ───────────────────────────────────────
    scene_blocks = ""
    for key, label in (
        ("hook", "SCENE 1 — HOOK"),
        ("body", "SCENE 2 — BODY"),
        ("cta",  "SCENE 3 — CTA"),
    ):
        cfg           = cfgs[key]
        dialogue      = dialogues.get(key, "")
        dialogue_secs = cfg.get("dialogue_seconds", 5)
        silence_secs  = cfg.get("silence_seconds",  0)
        environment   = cfg.get("environment",  "")
        lighting      = cfg.get("lighting",     "")
        framing       = cfg.get("framing",      "")
        model_state   = cfg.get("model_state",  "")
        product_role  = cfg.get("product_role", "")
        clip_total    = cfg.get("clip_total",   "~8 seconds")
        scene_num     = cfg.get("scene_number", ("hook", "body", "cta").index(key) + 1)
        scene_type    = cfg.get("scene_type",   key.upper())

        dialogue_hdr = _fill(
            sections.get("dialogue_header", ""), dialogue_secs=str(dialogue_secs)
        )

        silence_block = ""
        if silence_secs > 0:
            silence_hdr    = _fill(
                sections.get("silence_block_header", ""), silence_secs=str(silence_secs)
            )
            silence_action = cfg.get("silence_action", "")
            silence_block  = f"\n{silence_hdr}\n  {silence_action}\n"

        scene_blocks += (
            f"\n{'─' * 60}\n"
            f"▶ {label}  (output key = \"{key}\")\n"
            f"{'─' * 60}\n"
            f"{clip_context_hdr}\n"
            f"  Scene        : {scene_num} of 3 — {scene_type}\n"
            f"  Product      : {ctx.get('product_type', 'product')}\n"
            f"  Description  : {ctx.get('product_description', '')}\n"
            f"  Audience     : {ctx.get('target_audience', 'general audience')}\n"
            f"  Platform     : {ctx.get('platform', 'Instagram')}\n"
            f"  Clip total   : {clip_total} (Veo-3 fixed length — you cannot change this)\n\n"
            f"{timing_hdr}\n"
            f"  Dialogue portion : {dialogue_secs} seconds of speaking\n"
            f"  Silent portion   : {silence_secs} seconds of intentional visual\n"
            f"  Total            : {dialogue_secs + silence_secs} seconds used of ~8s clip\n"
            f"{silence_block}\n"
            f"{dialogue_hdr}\n"
            f"  \"{dialogue}\"\n\n"
            f"{environment_hdr}\n"
            f"  Setting      : {environment}\n"
            f"  Lighting     : {lighting}\n"
            f"  Camera       : {framing}\n"
            f"  Model state  : {model_state}\n"
            f"  Product role : {product_role}\n"
        )

    # ── Batch output format instruction ──────────────────────────────────────
    batch_output_format = (
        "OUTPUT FORMAT — BATCH (3 scenes)\n"
        "Return a single valid JSON object with exactly 3 top-level keys: "
        "\"hook\", \"body\", \"cta\".\n"
        "Each key maps to one scene object using the exact 5 fields defined below.\n"
        "No markdown fences. No extra keys. No text outside the JSON.\n\n"
        "Expected structure:\n"
        "{\n"
        "  \"hook\": { <5 scene fields> },\n"
        "  \"body\": { <5 scene fields> },\n"
        "  \"cta\":  { <5 scene fields> }\n"
        "}\n\n"
        f"Per-scene field definitions (apply to each of the 3 objects):\n{output_format}"
    )

    return (
        f"{role_header}\n"
        f"{ref_image_block}\n"
        f"You will generate Veo-3 scene prompts for ALL 3 SCENES in a single response.\n"
        f"The shared rules below apply to every scene. "
        f"Scene-specific details follow in the SCENE SPECIFICATIONS section.\n\n"
        f"{safety_hdr}\n{safety_rules}\n\n"
        f"{gender_rules}\n\n"
        f"{interaction_hdr}\n{interaction_rules}\n\n"
        f"{global_hdr}\n{visual_dna}\n\n"
        f"{strict_rules}\n\n"
        f"{'═' * 60}\n"
        f"SCENE SPECIFICATIONS\n"
        f"{'═' * 60}\n"
        f"{scene_blocks}\n"
        f"{'═' * 60}\n"
        f"{batch_output_format}"
    )
