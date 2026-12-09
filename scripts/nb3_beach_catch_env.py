#!/usr/bin/env python3
"""
Step 1 Asset Factory for PlayWall: Beach Catch (src/games/beach-catch/assets/)
Uses Gemini Interactions API + gemini-nano-banana-3:
  1) Master 2K Sunlit Tropical Cove scene (empty center stage, eye-level horizon)
  2) 4-layer decomposition with automatic background inpainting (L0..L3)
  3) Camera-space 3D surface normal maps for L2 (cliffs/palms) & L3 (canopy)
  4) Palette-matched seamless golden beach sand texture + normal map
  5) Quest 3 WebXR WebP optimization (< 350 KB/asset, zero VRAM bloat)

Prereqs:
  pip install --upgrade "google-genai>=2.3.0" pillow numpy
  export GEMINI_API_KEY="your_ai_studio_paid_tier_key"
"""

import base64
import os
from io import BytesIO
from pathlib import Path

import numpy as np
from PIL import Image
from google import genai
from google.genai import interactions

MODEL_ID = "gemini-nano-banana-3"
STAGING_DIR = Path("_nb3_staging/beach-catch")
ASSETS_DIR = Path("src/games/beach-catch/assets")

STAGING_DIR.mkdir(parents=True, exist_ok=True)
ASSETS_DIR.mkdir(parents=True, exist_ok=True)

client = genai.Client(http_options={"api_version": "v1beta"})  # Reads GEMINI_API_KEY from environment


def to_b64(path: Path) -> str:
    return base64.b64encode(path.read_bytes()).decode("ascii")


def extract_images(interaction) -> list[bytes]:
    """Extract all returned image payloads in order from an Interactions API response."""
    found: list[bytes] = []
    steps = getattr(interaction, "steps", None) or []
    for step in steps:
        if getattr(step, "type", None) != "model_output":
            continue
        for item in getattr(step, "content", None) or []:
            if getattr(item, "type", None) == "image" and getattr(item, "data", None):
                raw = item.data
                found.append(raw if isinstance(raw, bytes) else base64.b64decode(raw))
    if not found and getattr(interaction, "output_image", None):
        raw = interaction.output_image.data
        found.append(raw if isinstance(raw, bytes) else base64.b64decode(raw))
    return found


def save_png(data: bytes, path: Path) -> None:
    path.write_bytes(data)
    im = Image.open(BytesIO(data))
    print(f"  [saved] {path} ({im.size[0]}x{im.size[1]}, {im.mode})")


# ---------------------------------------------------------------------------
# 1A. Generate Master 2K Sunlit Tropical Cove Scene
# ---------------------------------------------------------------------------
def step_master_scene() -> Path:
    out = STAGING_DIR / "00_master_cove.png"
    if out.exists():
        print(f"[skip] Master scene exists: {out}")
        return out

    print("[1/5] Generating 2K Sunlit Tropical Cove master scene...")
    prompt = (
        "Stylized Pixar and Studio Ghibli inspired sunlit tropical beach cove painted in rich, "
        "clean, warm golden-afternoon sunlight, designed as a video-game background seen through "
        "a wide open window at standing eye level. "
        "COMPOSITION (STRICT): "
        "Horizon line sits cleanly at exactly 52 percent up from the bottom edge, dead level. "
        "The bottom 28 percent is warm smooth sunlit golden-cream beach sand sloping gently toward "
        "a calm, clear turquoise tropical bay with a soft thin white shoreline foam line. "
        "Warm golden-ochre sandstone cove cliffs and a few graceful stylized coconut palm trees "
        "frame ONLY the far left 22 percent and far right 22 percent of the image, leaving the "
        "entire central 55 percent completely wide open toward the sparkling bay, distant emerald "
        "headland islands, and towering luminous white-and-gold summer cumulus clouds in a bright "
        "cerulean sky. "
        "A few sunlit overhanging tropical palm fronds and green monstera leaves gently frame ONLY "
        "the very top-left and top-right upper corners. "
        "STRICT EXCLUSIONS: No people, no animals, no creatures, no beach hut, no buildings, "
        "no umbrellas, no balls, no boats, no footprints, no text, no borders, no vignette."
    )

    resp = client.interactions.create(
        model=MODEL_ID,
        input=prompt,
        response_format=interactions.ImageResponseFormat(
            aspect_ratio="16:9",
            image_size="2K",
            mime_type="image/png",
        ),
        generation_config=interactions.GenerationConfig(
            thinking_level="high",
        ),
    )
    imgs = extract_images(resp)
    if not imgs:
        raise RuntimeError("No image returned for master scene.")
    save_png(imgs[0], out)
    return out


# ---------------------------------------------------------------------------
# 1B. Decompose Master Scene into 4 Registered Layers (L0..L3)
# ---------------------------------------------------------------------------
def step_decompose_layers(master_path: Path) -> list[Path]:
    layer_paths = [
        STAGING_DIR / "01_l0_sky.png",
        STAGING_DIR / "02_l1_bay.png",
        STAGING_DIR / "03_l2_cliffs_palms.png",
        STAGING_DIR / "04_l3_canopy.png",
    ]
    if all(p.exists() for p in layer_paths):
        print("[skip] All 4 decomposed layers already exist.")
        return layer_paths

    print("[2/5] Decomposing master cove into 4 aligned layers (thinking_level=high)...")
    prompt = (
        "Decompose this scene into exactly 4 full-canvas registered layers from back to front. "
        "Preserve the exact pixel coordinates, scale, lighting, and 16:9 aspect ratio of every "
        "element. Do NOT crop, shift, or re-center any layer.\n"
        "- Layer 0 (solid opaque background, cleanly inpaint behind all removed objects): "
        "ONLY the bright cerulean sky, towering sunlit summer clouds, and the far distant ocean horizon.\n"
        "- Layer 1 (transparent RGBA): ONLY the mid-far calm turquoise tropical bay water, "
        "soft shoreline foam, distant emerald headland islands, and lower distant beach edge.\n"
        "- Layer 2 (transparent RGBA): ONLY the left and right golden-ochre sandstone cove cliffs, "
        "coastal rocks, and mid-ground palm trunks and crowns framing the sides.\n"
        "- Layer 3 (transparent RGBA): ONLY the closest foreground overhanging palm fronds and "
        "tropical foliage framing the top-left and top-right corners."
    )

    # IMPORTANT: Do NOT set background="transparent" here or Layer 0 loses its solid sky.
    resp = client.interactions.create(
        model=MODEL_ID,
        input=[
            interactions.ImageContent(data=to_b64(master_path), mime_type="image/png"),
            interactions.TextContent(text=prompt),
        ],
        response_format=interactions.ImageResponseFormat(
            aspect_ratio="16:9",
            image_size="2K",
            mime_type="image/png",
        ),
        generation_config=interactions.GenerationConfig(
            thinking_level="high",
        ),
    )
    imgs = extract_images(resp)
    print(f"  Returned {len(imgs)} layer image(s).")
    if len(imgs) != 4:
        for i, data in enumerate(imgs):
            save_png(data, STAGING_DIR / f"debug_layer_{i}.png")
        raise RuntimeError(
            f"Expected 4 layers, got {len(imgs)}. Saved debug_layer_*.png — inspect and re-run."
        )

    for data, p in zip(imgs, layer_paths):
        save_png(data, p)

    # Save a quick stacked preview so you can inspect alignment in 2 seconds
    comp = Image.open(layer_paths[0]).convert("RGBA")
    for p in layer_paths[1:]:
        lay = Image.open(p).convert("RGBA").resize(comp.size, Image.Resampling.LANCZOS)
        comp = Image.alpha_composite(comp, lay)
    comp.save(STAGING_DIR / "_preview_composite.png")
    print(f"  [qa] Saved stacked preview: {STAGING_DIR / '_preview_composite.png'}")
    return layer_paths


# ---------------------------------------------------------------------------
# 1C. Extract Camera-Space 3D Surface Normals for L2 & L3
# ---------------------------------------------------------------------------
def generate_normal_map(source_png: Path, out_png: Path, subject_hint: str) -> Path:
    if out_png.exists():
        print(f"[skip] Normal map exists: {out_png}")
        return out_png

    print(f"  Generating 3D surface normal map for {source_png.name}...")
    # Composite RGBA onto flat neutral normal-blue (#8080FF) before feeding NB3
    # so NB3 gets clean silhouettes without dark alpha fringes.
    src_rgba = Image.open(source_png).convert("RGBA")
    bg = Image.new("RGBA", src_rgba.size, (128, 128, 255, 255))
    flat_rgb = Image.alpha_composite(bg, src_rgba).convert("RGB")
    buf = BytesIO()
    flat_rgb.save(buf, format="PNG")
    flat_b64 = base64.b64encode(buf.getvalue()).decode("ascii")

    prompt = (
        f"Generate a camera-space 3D surface normal map aligned 1:1 with every pixel of the "
        f"{subject_hint} in this image, stripping away all lighting, shadows, and surface albedo "
        f"colors. Encode unit normal vectors (nx, ny, nz) cleanly in RGB (R=X right, G=Y up, "
        f"B=Z toward camera, with flat forward-facing background strictly RGB 128,128,255). "
        f"Keep the exact pixel silhouette and position untouched."
    )

    resp = client.interactions.create(
        model=MODEL_ID,
        input=[
            interactions.ImageContent(data=flat_b64, mime_type="image/png"),
            interactions.TextContent(text=prompt),
        ],
        response_format=interactions.ImageResponseFormat(
            aspect_ratio="16:9",
            image_size="2K",
            mime_type="image/png",
        ),
        generation_config=interactions.GenerationConfig(
            thinking_level="high",
        ),
    )
    imgs = extract_images(resp)
    if not imgs:
        raise RuntimeError(f"No normal map returned for {source_png.name}")

    # Cleanly lock transparent background pixels to exact neutral normal (128, 128, 255)
    norm_im = Image.open(BytesIO(imgs[0])).convert("RGB").resize(src_rgba.size, Image.Resampling.LANCZOS)
    norm_arr = np.array(norm_im, dtype=np.uint8)
    alpha = np.array(src_rgba.split()[-1], dtype=np.uint8)
    mask = alpha < 8
    norm_arr[mask] = np.array([128, 128, 255], dtype=np.uint8)

    cleaned = Image.fromarray(norm_arr, mode="RGB")
    cleaned.save(out_png)
    print(f"  [saved] {out_png} ({cleaned.size[0]}x{cleaned.size[1]}, RGB cleaned)")
    return out_png


def step_layer_normals(l2_path: Path, l3_path: Path) -> tuple[Path, Path]:
    print("[3/5] Extracting camera-space 3D surface normals for dynamic relighting...")
    n2 = generate_normal_map(
        l2_path, STAGING_DIR / "03_l2_cliffs_palms_normal.png", "sandstone cliffs, rocks, and palm trees"
    )
    n3 = generate_normal_map(
        l3_path, STAGING_DIR / "04_l3_canopy_normal.png", "overhanging palm fronds and tropical leaves"
    )
    return n2, n3


# ---------------------------------------------------------------------------
# 1D. Seamless Playable 3D Beach Sand Albedo + Normal Map
# ---------------------------------------------------------------------------
def step_sand_textures(master_path: Path) -> tuple[Path, Path]:
    albedo_out = STAGING_DIR / "05_sand_albedo.png"
    normal_out = STAGING_DIR / "05_sand_normal.png"

    print("[4/5] Generating palette-matched seamless golden beach sand + normal map...")
    if not albedo_out.exists():
        prompt = (
            "Generate a strictly top-down orthographic, seamlessly tileable 1:1 ground texture "
            "of soft, warm golden-cream tropical beach sand matching the exact sand color and "
            "Pixar/Ghibli stylized art direction of the reference beach cove. "
            "Include gentle soft wind-swept sand ripples and subtle fine grain. "
            "Even diffuse flat lighting, ZERO harsh shadows, ZERO shells, ZERO rocks, ZERO footprints, "
            "no perspective distortion, edges must wrap seamlessly horizontally and vertically."
        )
        resp = client.interactions.create(
            model=MODEL_ID,
            input=[
                interactions.ImageContent(data=to_b64(master_path), mime_type="image/png"),
                interactions.TextContent(text=prompt),
            ],
            response_format=interactions.ImageResponseFormat(
                aspect_ratio="1:1",
                image_size="2K",
                mime_type="image/png",
            ),
            generation_config=interactions.GenerationConfig(
                thinking_level="high",
            ),
        )
        imgs = extract_images(resp)
        if not imgs:
            raise RuntimeError("No sand albedo returned.")
        save_png(imgs[0], albedo_out)
    else:
        print(f"[skip] Sand albedo exists: {albedo_out}")

    if not normal_out.exists():
        prompt = (
            "Generate a tangent-space 3D surface normal map aligned 1:1 with every ripple of "
            "this top-down beach sand texture, stripping away all color and lighting. "
            "Standard purple-blue tangent normal map encoding (flat surface RGB 128,128,255, "
            "gentle smooth sand ripples, seamlessly tileable across all edges)."
        )
        resp = client.interactions.create(
            model=MODEL_ID,
            input=[
                interactions.ImageContent(data=to_b64(albedo_out), mime_type="image/png"),
                interactions.TextContent(text=prompt),
            ],
            response_format=interactions.ImageResponseFormat(
                aspect_ratio="1:1",
                image_size="2K",
                mime_type="image/png",
            ),
            generation_config=interactions.GenerationConfig(
                thinking_level="high",
            ),
        )
        imgs = extract_images(resp)
        if not imgs:
            raise RuntimeError("No sand normal map returned.")
        save_png(imgs[0], normal_out)
    else:
        print(f"[skip] Sand normal exists: {normal_out}")

    return albedo_out, normal_out


# ---------------------------------------------------------------------------
# 1E. Optimize to Quest 3 WebXR-Safe WebP Assets
# ---------------------------------------------------------------------------
def export_webp(src: Path, dst: Path, size: tuple[int, int], quality: int, keep_alpha: bool) -> None:
    im = Image.open(src).convert("RGBA" if keep_alpha else "RGB")
    im = im.resize(size, Image.Resampling.LANCZOS)
    im.save(dst, format="WEBP", quality=quality, method=6)
    kb = dst.stat().st_size / 1024
    print(f"  [webp] {dst.name:28s} {size[0]}x{size[1]}  {kb:6.1f} KB")


def step_optimize_all(
    layers: list[Path], n2: Path, n3: Path, sand_albedo: Path, sand_normal: Path
) -> None:
    print("[5/5] Exporting Quest 3 WebXR WebP bundle to src/games/beach-catch/assets/ ...")
    # Sky gets 2048x1152 for crisp horizon; midground layers + normals stay lean at 1024x576
    export_webp(layers[0], ASSETS_DIR / "cove_l0_sky.webp", (2048, 1152), quality=85, keep_alpha=False)
    export_webp(layers[1], ASSETS_DIR / "cove_l1_bay.webp", (1024, 576), quality=85, keep_alpha=True)
    export_webp(layers[2], ASSETS_DIR / "cove_l2_cliffs.webp", (1024, 576), quality=85, keep_alpha=True)
    export_webp(n2, ASSETS_DIR / "cove_l2_cliffs_normal.webp", (1024, 576), quality=92, keep_alpha=False)
    export_webp(layers[3], ASSETS_DIR / "cove_l3_canopy.webp", (1024, 576), quality=85, keep_alpha=True)
    export_webp(n3, ASSETS_DIR / "cove_l3_canopy_normal.webp", (1024, 576), quality=92, keep_alpha=False)
    export_webp(sand_albedo, ASSETS_DIR / "sand_albedo.webp", (1024, 1024), quality=85, keep_alpha=False)
    export_webp(sand_normal, ASSETS_DIR / "sand_normal.webp", (1024, 1024), quality=92, keep_alpha=False)


if __name__ == "__main__":
    if not os.environ.get("GEMINI_API_KEY"):
        raise SystemExit("ERROR: Set GEMINI_API_KEY first (Paid Tier Google AI Studio key).")
    master = step_master_scene()
    layers = step_decompose_layers(master)
    n2, n3 = step_layer_normals(layers[2], layers[3])
    s_alb, s_nrm = step_sand_textures(master)
    step_optimize_all(layers, n2, n3, s_alb, s_nrm)
    print("\nDONE. Inspect _nb3_staging/beach-catch/_preview_composite.png before committing assets.")
