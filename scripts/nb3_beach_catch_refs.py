#!/usr/bin/env python3
"""
Step 2A Reference Art Factory for PlayWall: Beach Catch
Generates 1:1 pure-#FFFFFF studio references locked to the palette of
_nb3_staging/beach-catch/00_master_cove.png, ready for ChatGPT + Meshy Phase 1.

Outputs -> _nb3_staging/beach-catch/meshy_refs/:
  00_companion_master_sheet.png  (design lock — do NOT upload to Meshy)
  ref_companion_head.png
  ref_companion_torso.png
  ref_companion_hand.png
  ref_companion_foot.png
  ref_beach_hut.png
  ref_coastal_rock.png
"""

import base64
import os
from io import BytesIO
from pathlib import Path

from PIL import Image
from google import genai
from google.genai import interactions

MODEL_ID = "gemini-nano-banana-3"
STAGING_DIR = Path("_nb3_staging/beach-catch")
MASTER_COVE = STAGING_DIR / "00_master_cove.png"
REFS_DIR = STAGING_DIR / "meshy_refs"
REFS_DIR.mkdir(parents=True, exist_ok=True)

client = genai.Client(http_options={"api_version": "v1beta"})


def to_b64(path: Path) -> str:
    return base64.b64encode(path.read_bytes()).decode("ascii")


def extract_first_image(interaction) -> bytes:
    for step in getattr(interaction, "steps", None) or []:
        if getattr(step, "type", None) != "model_output":
            continue
        for item in getattr(step, "content", None) or []:
            if getattr(item, "type", None) == "image" and getattr(item, "data", None):
                raw = item.data
                return raw if isinstance(raw, bytes) else base64.b64decode(raw)
    if getattr(interaction, "output_image", None):
        raw = interaction.output_image.data
        return raw if isinstance(raw, bytes) else base64.b64decode(raw)
    raise RuntimeError("No image returned from Nano Banana 3.")


def gen_ref(out_path: Path, ref_paths: list[Path], prompt: str) -> Path:
    if out_path.exists():
        print(f"[skip] {out_path.name}")
        return out_path
    print(f"[gen]  {out_path.name} ...")
    content = [
        interactions.ImageContent(data=to_b64(p), mime_type="image/png")
        for p in ref_paths
    ]
    content.append(interactions.TextContent(text=prompt))
    resp = client.interactions.create(
        model=MODEL_ID,
        input=content,
        response_format=interactions.ImageResponseFormat(
            aspect_ratio="1:1",
            image_size="2K",
            mime_type="image/png",
        ),
        generation_config=interactions.GenerationConfig(
            thinking_level="high",
        ),
    )
    raw = extract_first_image(resp)
    out_path.write_bytes(raw)
    im = Image.open(BytesIO(raw))
    print(f"  [saved] {out_path} ({im.size[0]}x{im.size[1]})")
    return out_path


STUDIO_RULES = (
    "STRICT 3D ASSET REFERENCE RULES: Centered single isolated object on a pure solid #FFFFFF white "
    "background with generous white margin on all four sides. Even diffuse flat studio lighting, "
    "ZERO cast shadows, ZERO floor plane, ZERO reflections, ZERO props, ZERO text. "
    "Chunky, clean, toy-like stylized Pixar/Astro-Bot 3D forms with smooth solid surfaces and "
    "no ultra-thin wires or fuzzy hair."
)

if __name__ == "__main__":
    if not os.environ.get("GEMINI_API_KEY"):
        raise SystemExit("ERROR: Set GEMINI_API_KEY first.")
    if not MASTER_COVE.exists():
        raise SystemExit(f"ERROR: Missing {MASTER_COVE} — run Step 1 first.")

    # 1. Lock the cohesive companion character design first
    sheet = gen_ref(
        REFS_DIR / "00_companion_master_sheet.png",
        [MASTER_COVE],
        (
            "Character concept design of an adorable, friendly beach-companion toy robot inspired by "
            "Astro Bot and Pixar, color-matched to the sunlit tropical beach palette of the reference image. "
            "Proportions: big rounded head (45% of height), plump pear-shaped body, two detached hovering "
            "rounded mittens, two stubby rounded beach booties. "
            "Materials: smooth warm ivory-cream satin ceramic shell, cheerful coral-orange beach-vest trim "
            "and ear-caps, bright turquoise-teal accent stripe and tiny rounded coral sun-visor brim on top "
            "of its head. Face is a smooth curved glossy pitch-black obsidian visor screen with cute glowing "
            "turquoise eyes. Symmetrical front-facing standing pose on pure #FFFFFF white background, "
            "flat even studio lighting, no shadows, no text."
        ),
    )

    # 2. Isolated Head — CRITICAL: blank matte-black visor with ZERO eyes painted on it
    gen_ref(
        REFS_DIR / "ref_companion_head.png",
        [sheet],
        (
            "Isolate ONLY the detached HEAD of the beach-companion character from the reference image, "
            "facing dead-straight forward (symmetrical front orthographic view). "
            "Keep the exact ivory-cream rounded ceramic helmet, coral-orange rounded side ear-caps, "
            "tiny turquoise top accent, and cute short coral sun-visor brim above the brow. "
            "CRITICAL VISOR RULE: Make the curved front face screen a completely BLANK, smooth, solid "
            "matte obsidian-black (#0B0F18) recessed screen with ZERO eyes, ZERO pupils, ZERO mouth, "
            "ZERO glowing shapes, and ZERO white specular glare painted on it. "
            "NO neck, NO torso, NO hands, NO feet. " + STUDIO_RULES
        ),
    )

    # 3. Isolated Torso
    gen_ref(
        REFS_DIR / "ref_companion_torso.png",
        [sheet],
        (
            "Isolate ONLY the detached plump TORSO of the beach-companion character from the reference image, "
            "facing dead-straight forward (symmetrical front orthographic view). "
            "Smooth rounded pear-shaped warm ivory-cream ceramic body wearing a sculpted chunky coral-orange "
            "beach life-vest collar and a clean turquoise-teal waist band with a small golden sun-button clasp "
            "in the center. Smooth rounded bottom and top cap with NO holes. "
            "NO head, NO neck, NO arms, NO hands, NO legs, NO feet. " + STUDIO_RULES
        ),
    )

    # 4. Isolated Single Right Hover-Hand / Mitten
    gen_ref(
        REFS_DIR / "ref_companion_hand.png",
        [sheet],
        (
            "Isolate ONLY ONE detached hovering RIGHT HAND (cute chunky rounded toy mitten-hand) matching "
            "the beach-companion character in the reference image, viewed dead-straight from the palm side "
            "(fingers pointing straight UP, chunky rounded thumb cleanly separated on the LEFT side of the "
            "image). Smooth warm ivory-cream ceramic back/cuff with a soft coral-orange circular wrist cuff "
            "and a cheerful turquoise-teal rounded soft palm pad. Clean solid closed wrist cap at the bottom. "
            "ONLY ONE single hand, NO arm, NO body. " + STUDIO_RULES
        ),
    )

    # 5. Isolated Single Symmetrical Foot / Bootie
    gen_ref(
        REFS_DIR / "ref_companion_foot.png",
        [sheet],
        (
            "Isolate ONLY ONE single cute stubby rounded beach-bootie FOOT matching the beach-companion "
            "character in the reference image, strictly symmetrical left-to-right, viewed dead-straight "
            "from the FRONT (toe facing straight toward the camera). "
            "Chunky warm ivory-cream ceramic upper, rounded coral-orange toe bumper, clean flat turquoise-teal "
            "rubber sole, and a smooth closed rounded ankle top. "
            "ONLY ONE single foot, NO leg, NO body. " + STUDIO_RULES
        ),
    )

    # 6. 3D Cozy Beach Hut
    gen_ref(
        REFS_DIR / "ref_beach_hut.png",
        [MASTER_COVE],
        (
            "A single charming stylized 3D miniature tropical beach hut (tiki cabana) matching the exact "
            "Pixar/Ghibli art style and warm golden sunlight palette of the reference cove. "
            "Viewed dead-straight from the FRONT (symmetrical front elevation). "
            "Chunky weathered warm driftwood corner posts, a cozy thick sculpted golden-straw pitched thatch "
            "roof (solid chunky layered thatch geometry, NO thin wispy strands), a wide open welcoming front "
            "archway showing a warm wooden floor deck inside, and cheerful coral-orange and turquoise painted "
            "wooden trim boards along the eaves. Flat level base resting on an invisible ground line. "
            "NO sand mound, NO palm trees, NO umbrellas, NO people, NO string lights, NO signs. " + STUDIO_RULES
        ),
    )

    # 7. 3D Coastal Sandstone Rock + Grass Tuft
    gen_ref(
        REFS_DIR / "ref_coastal_rock.png",
        [MASTER_COVE],
        (
            "A single stylized 3D tropical coastal sandstone boulder matching the exact warm golden-ochre "
            "layered sandstone cliffs and Pixar/Ghibli painterly style of the reference beach cove. "
            "Viewed from a clean front-level eye view. Chunky, smoothly faceted rounded warm sandstone rock "
            "with a flat stable bottom and one compact cluster of thick, solid stylized emerald-green "
            "tropical leaves and coastal grass sprouting cleanly from the upper-right crest (thick opaque "
            "sculpted leaf blades only — NO wispy hairs or thin grass needles). " + STUDIO_RULES
        ),
    )

    print("\nDONE! Inspect _nb3_staging/beach-catch/meshy_refs/ before uploading the 6 ref_*.png files to ChatGPT.")
