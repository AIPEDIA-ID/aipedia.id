#!/usr/bin/env python3

import os
import json
import argparse
import copy
from PIL import Image

# ==========================================
# PATH CONFIGURATION
# ==========================================
SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
OPS_DIR = os.path.dirname(SCRIPT_DIR)
PROJECT_ROOT = os.path.dirname(OPS_DIR)
AGENTS_DIR = os.path.join(PROJECT_ROOT, "_docs")
PRODUCTS_DIR = os.path.join(OPS_DIR, "products")

# MASTER DATABASE (SSOT)
DATA_JSON_PATH = os.path.join(AGENTS_DIR, "database", "assistants.json")

# TARGET OUTPUTS
WEB_JSON_PATH = os.path.join(PROJECT_ROOT, "src", "data", "characters.json")
WEB_TS_PATH = os.path.join(PROJECT_ROOT, "src", "data", "assistants.ts")
RAW_ICONS_DIR = os.path.join(AGENTS_DIR, "assets", "raw_icons")
VENDOR_ICONS_DIR = os.path.join(AGENTS_DIR, "assets", "vendor_icons")
PUBLIC_ICONS_DIR = os.path.join(PROJECT_ROOT, "public", "character")
PROMPTS_OUTPUT_DIR = os.path.join(PRODUCTS_DIR, "customgpt")
VISUAL_PROMPTS_TXT = os.path.join(SCRIPT_DIR, "character_image_prompts.txt")

# ==========================================
# PROMPT TEMPLATE
# ==========================================
# Style lock (OD-2 D5): the chibi 3D robot look is the kept brand style for ALL
# new artwork (user decision, Dec 2026). The "3D Matte Clay" direction in
# _docs/notes/image-assets.md is retired. Scene illustrations reuse the same
# visual language through ILLUSTRATION_PROMPT.
PROMPT_GENERATOR = """
Create a matte-glossy, chibi 3D robot mascot named "{name}", infer gender expression as "{gender}" and persona from the name; keep it friendly, competent, and trustworthy for an AI Employee Specialist brand used in tools like "{role}".
Primary theme color = {themeColor} (hex); apply as dominant body panels, trims, and accents with neutral complements (charcoal gray, slate, white) for contrast and accessibility.
Design: rounded shapes, soft bevels, face as black matte frosted glass display with cyan glow eyes, welcoming open-arm pose, clean silhouette readable at small sizes (icon usage).
Accessories driven by '{description}': but keep simple, add optional tools/props, UI glyphs, or wearables that communicate the role without text (e.g., analytics icons, dashboards, checklists), but keep minimalist and brand-safe.
Background/output: isolated subject on transparent background, export as PNG RGBA with real alpha channel; no backdrop, no floor, no drop shadow, no watermark, no text, no logo.
Lighting/render: studio softbox reflections, subtle rim light, high dynamic range look, crisp edges, 4k detail; avoid noisy patterns that break alpha edges, matte reflections.
Framing: centered, full-body, slight 3/4 angle, ample padding for cropping into square/round app icons.
If the model cannot output native transparency, generate on solid white or green and prepare clean matting for downstream background removal (keep hard separation from background).
Style constraints: no weapons, no text, no letters, no background scenes; focus on a reusable, modular mascot asset with consistent proportions for a design system.
"""

# Scene illustrations (hero, catalog category art, services band) share the chibi
# robot design system above; see ILLUSTRATION_SLOTS for the fixed set.
ILLUSTRATION_PROMPT = """
Create a matte-glossy, chibi 3D robot mascot scene illustration for the AIPEDIA brand, using the exact visual language of the AI Specialist avatars: rounded shapes, soft bevels, face as a black matte frosted glass display with cyan glow eyes, friendly competent mood.
Scene: {scene}.
Palette: primary accent {themeColor} (hex) on dominant body panels and props, with neutral complements (charcoal gray, slate, white) on a light neutral background (#F5F5F7 family) so overlaid UI stays readable.
Composition: {composition}.
Lighting/render: studio softbox reflections, subtle rim light, high dynamic range look, crisp edges, 4k detail, matte plastic materials.
Style constraints: no text, no letters, no logos, no watermarks, no photorealistic humans; keep proportions and materials consistent with the chibi robot avatar design system.
"""

# Slot, scene, composition. The palette uses AIPEDIA blue (#0164e0, Mita's
# themeColor) as the brand anchor; individual slots may override it.
ILLUSTRATION_SLOTS = [
    (
        "Homepage hero",
        "a chibi robot assistant presenting a floating product dashboard with prompt cards, analytics chart and a chat bubble",
        "wide 16:9 banner, mascot on the right third, generous open space on the left for headline overlay",
    ),
    (
        "Services band",
        "a small team of chibi robots collaborating on digital services: one at a code editor, one testing on a browser window, one sketching a workflow diagram, one holding a magnifying glass over a search results page",
        "wide 16:9 horizontal band, even rhythm across the width, mascot heads aligned near the upper half",
    ),
    (
        "Category art: text prompts",
        "a chibi robot holding a large chat-bubble card filled with abstract lines of text",
        "16:9 card thumbnail, single mascot centered with the prop dominating the foreground",
    ),
    (
        "Category art: visual prompts",
        "a chibi robot painting a small canvas on an easel, abstract colorful brush strokes floating around",
        "16:9 card thumbnail, single mascot centered with the prop dominating the foreground",
    ),
    (
        "Category art: AI skills & agents",
        "a chibi robot assembling glowing gear and puzzle pieces into an automation flow",
        "16:9 card thumbnail, single mascot centered with the prop dominating the foreground",
    ),
    (
        "Category art: tutorials & courses",
        "a chibi robot reading an open book with floating graduation cap and play-button icons",
        "16:9 card thumbnail, single mascot centered with the prop dominating the foreground",
    ),
    (
        "Category art: content & social",
        "a chibi robot arranging content cards on a floating social media calendar",
        "16:9 card thumbnail, single mascot centered with the prop dominating the foreground",
    ),
    (
        "Category art: presets & templates",
        "a chibi robot turning large slider knobs on a floating settings panel",
        "16:9 card thumbnail, single mascot centered with the prop dominating the foreground",
    ),
]

# Brand anchor for scene illustrations (AIPEDIA blue); per-slot overrides by name.
ILLUSTRATION_THEME_COLORS = {
    "Homepage hero": "#0164e0",
    "Services band": "#0164e0",
    "Category art: text prompts": "#0164e0",
    "Category art: visual prompts": "#e91e63",
    "Category art: AI skills & agents": "#00c875",
    "Category art: tutorials & courses": "#f59e0b",
    "Category art: content & social": "#8a6ef0",
    "Category art: presets & templates": "#00acc1",
}

def load_database():
    if not os.path.exists(DATA_JSON_PATH):
        print(f"Error: Master Database (SSOT) not found at {DATA_JSON_PATH}")
        return {}
    with open(DATA_JSON_PATH, 'r', encoding='utf-8') as f:
        data = json.load(f)
    return data

def load_characters():
    data = load_database()
    return data.get('characters', [])

def _has_transparency(img):
    return img.mode in ('RGBA', 'LA') or (img.mode == 'P' and 'transparency' in img.info)

def generate_visual_prompts():
    characters = load_characters()
    os.makedirs(os.path.dirname(VISUAL_PROMPTS_TXT), exist_ok=True)
    
    with open(VISUAL_PROMPTS_TXT, mode='w', encoding='utf-8') as outfile:
        for char in characters:
            prompt = PROMPT_GENERATOR.format(
                name=char.get('name', ''),
                role=char.get('role', ''),
                description=char.get('description', ''),
                themeColor=char.get('themeColor', ''),
                gender=char.get('gender', '')
            ).strip()
            outfile.write(f"--- Prompt for {char.get('name', '')} ---\n")
            outfile.write(prompt)
            outfile.write('\n\n\n')

        # Scene illustrations share the locked chibi robot style (OD-2 D5).
        for slot_name, scene, composition in ILLUSTRATION_SLOTS:
            prompt = ILLUSTRATION_PROMPT.format(
                scene=scene,
                composition=composition,
                themeColor=ILLUSTRATION_THEME_COLORS.get(slot_name, '#0164e0'),
            ).strip()
            outfile.write(f"--- Prompt for illustration: {slot_name} ---\n")
            outfile.write(prompt)
            outfile.write('\n\n\n')

    print(f"✓ Visual prompts generated successfully in {VISUAL_PROMPTS_TXT}")

def compress_icons(max_width=800, max_height=800, quality=85, target_size_kb=100):
    characters = load_characters()
    os.makedirs(PUBLIC_ICONS_DIR, exist_ok=True)
    
    # We only compress characters that are in the SSOT
    processed = 0
    for char in characters:
        char_id = char.get('id')
        filename = f"{char_id}.png"
        dest_path = os.path.join(PUBLIC_ICONS_DIR, filename)
        
        # Check multiple source directories in order of priority
        source_dirs = [VENDOR_ICONS_DIR, RAW_ICONS_DIR]
        source_path = None
        for s_dir in source_dirs:
            p = os.path.join(s_dir, filename)
            if os.path.exists(p):
                source_path = p
                break
                
        if not source_path:
            continue
            
        try:
            with Image.open(source_path) as img:
                original_size = os.path.getsize(source_path)
                # Square-pad non-square masters (OD-2 D5): letterbox on transparent
                # so downscaling never yields off-center non-square crops.
                side = max(img.width, img.height)
                if img.width != side or img.height != side:
                    canvas = Image.new('RGBA', (side, side), (0, 0, 0, 0))
                    canvas.paste(
                        img.convert('RGBA'),
                        ((side - img.width) // 2, (side - img.height) // 2),
                    )
                    img = canvas
                if img.width > max_width or img.height > max_height:
                    img.thumbnail((max_width, max_height), Image.Resampling.LANCZOS)
                
                best_img, best_size, best_format = None, float('inf'), None
                
                if img.mode in ('RGBA', 'LA', 'P'):
                    png_img = img.convert('RGBA')
                else:
                    png_img = img.convert('RGB')
                
                temp_png = dest_path.replace('.png', '_temp.png')
                png_img.save(temp_png, 'PNG', optimize=True, compress_level=9)
                png_size = os.path.getsize(temp_png)
                
                if png_size < best_size:
                    best_size = png_size
                    best_img = temp_png
                    best_format = 'PNG'
                
                if img.mode != 'RGBA' or not _has_transparency(img):
                    rgb_img = img.convert('RGB')
                    temp_jpg = dest_path.replace('.png', '_temp.jpg')
                    rgb_img.save(temp_jpg, 'JPEG', quality=quality, optimize=True)
                    jpg_size = os.path.getsize(temp_jpg)
                    if jpg_size < best_size:
                        if best_img and best_img != temp_jpg: os.remove(best_img)
                        best_size = jpg_size
                        best_img = temp_jpg
                        best_format = 'JPEG'
                    else:
                        os.remove(temp_jpg)
                
                if best_img:
                    final_dest = dest_path.replace('.png', '.jpg') if best_format.startswith('JPEG') else dest_path
                    os.rename(best_img, final_dest)
                    for temp_file in [temp_png]:
                        if os.path.exists(temp_file) and temp_file != final_dest:
                            os.remove(temp_file)
                    
                    final_size = os.path.getsize(final_dest)
                    reduction = (1 - final_size / original_size) * 100
                    print(f"✓ {filename} → {original_size:,}b to {final_size:,}b ({reduction:.1f}% reduction) [{best_format}]")
                    processed += 1
                else:
                    print(f"✗ Failed to compress {filename}")
        except Exception as e:
            print(f"✗ Error processing {filename}: {str(e)}")
            
    print(f"✓ Compressed {processed} icons successfully.")

def status():
    characters = load_characters()
    print("===============================================")
    print("🤖 AIPEDIA ASSISTANTS - STATUS (SSOT SYNC)")
    print("===============================================\n")
    
    all_good = True
    for char in characters:
        char_id = char.get('id')
        name = char.get('name')
        print(f"[{name}]")
        
        # Check source icon (from vendor or raw)
        source_dirs = [VENDOR_ICONS_DIR, RAW_ICONS_DIR]
        source_icon_found = False
        for s_dir in source_dirs:
            if os.path.exists(os.path.join(s_dir, f"{char_id}.png")):
                source_icon_found = True
                break
                
        if source_icon_found:
            print("  ✓ Source Icon found")
        else:
            print("  ✗ Source Icon MISSING")
            all_good = False
            
        # Check public compressed icon
        public_icon = os.path.join(PUBLIC_ICONS_DIR, f"{char_id}.png")
        if os.path.exists(public_icon):
            print("  ✓ Compressed Icon found in web public")
        else:
            print("  ✗ Compressed Icon MISSING in web public")
            all_good = False
            
        # Check system prompt
        # We'll skip individual txt check for now since we use custom_gpt_settings.md
            
        print("")
        
    if all_good:
        print("✅ ALL SYNCED: All characters in database have full assets!")
    else:
        print("⚠️ ACTION REQUIRED: Some assets are missing.")

def generate_web():
    """Query A: Generates compiled JSON for Astro Website (public data only)"""
    db_data = load_database()
    if not db_data: return
    
    web_data = copy.deepcopy(db_data)
    web_chars = []
    
    for char in web_data.get('characters', []):
        web_char = copy.deepcopy(char)
        # EXCLUDING link and conversationStarters for privacy
        web_char.pop('link', None)
        web_char.pop('conversationStarters', None)
        web_chars.append(web_char)
        
    web_data['characters'] = web_chars
    
    os.makedirs(os.path.dirname(WEB_JSON_PATH), exist_ok=True)
    with open(WEB_JSON_PATH, 'w', encoding='utf-8') as f:
        json.dump(web_data, f, indent=2)
        
    print(f"✓ Generated Web Compiled Output (Filtered): {WEB_JSON_PATH}")

def _ts_string(value):
    """Escape a Python string as a TypeScript single-quoted string literal."""
    return json.dumps(value, ensure_ascii=False).replace("'", "\\'")

def generate_assistants_ts():
    """Generates src/data/assistants.ts from the SSOT so the web TS module
    can never drift from _docs/database/assistants.json (link and
    conversationStarters included: checkout and payment pages need them)."""
    db_data = load_database()
    if not db_data: return

    chars = db_data.get('characters', [])
    categories = db_data.get('categories', {})

    lines = []
    lines.append("// GENERATED FILE - do not edit by hand.")
    lines.append("// Source of truth: _docs/database/assistants.json")
    lines.append("// Regenerate with: python3 ops/scripts/manager.py generate-assistants-ts")
    lines.append("")
    lines.append("export interface Assistant {")
    lines.append("  id: string;")
    lines.append("  name: string;")
    lines.append("  role: string;")
    lines.append("  themeColor: string;")
    lines.append("  gender: \"Male\" | \"Female\";")
    lines.append("  image: string;")
    lines.append("  description: string;")
    lines.append("  examplePrompt: string;")
    lines.append("  category: \"marketing\" | \"business\";")
    lines.append("  price: string;")
    lines.append("  link?: string;")
    lines.append("  conversationStarters: string[];")
    lines.append("}")
    lines.append("")
    lines.append("export interface AssistantCategory {")
    lines.append("  name: string;")
    lines.append("  color: string;")
    lines.append("  description: string;")
    lines.append("}")
    lines.append("")
    lines.append("export const assistantCategories: Record<\"marketing\" | \"business\", AssistantCategory> = {")
    lines.append("  marketing: {")
    lines.append(f"    name: {_ts_string(categories.get('marketing', {}).get('name', 'Marketing'))},")
    lines.append(f"    color: {_ts_string(categories.get('marketing', {}).get('color', '#0071e3'))},")
    lines.append("    description: \"Ads, copywriting, konten sosial media, SEO, dan konversi penjualan.\",")
    lines.append("  },")
    lines.append("  business: {")
    lines.append(f"    name: {_ts_string(categories.get('business', {}).get('name', 'Business & Operations'))},")
    lines.append(f"    color: {_ts_string(categories.get('business', {}).get('color', '#F97300'))},")
    lines.append("    description: \"Pajak, cashflow, SOP operasional, strategi bisnis, dan CS.\",")
    lines.append("  },")
    lines.append("};")
    lines.append("")
    lines.append("export const assistants: Assistant[] = [")
    for char in chars:
        lines.append("  {")
        lines.append(f"    id: {_ts_string(char.get('id', ''))},")
        lines.append(f"    name: {_ts_string(char.get('name', ''))},")
        lines.append(f"    role: {_ts_string(char.get('role', ''))},")
        lines.append(f"    themeColor: {_ts_string(char.get('themeColor', ''))},")
        lines.append(f"    gender: {_ts_string(char.get('gender', 'Female'))},")
        lines.append(f"    image: {_ts_string(char.get('image', ''))},")
        lines.append(f"    description: {_ts_string(char.get('description', ''))},")
        lines.append(f"    examplePrompt: {_ts_string(char.get('examplePrompt', ''))},")
        lines.append(f"    category: {_ts_string(char.get('category', 'marketing'))},")
        lines.append(f"    price: {_ts_string(char.get('price', ''))},")
        if 'link' in char:
            lines.append(f"    link: {_ts_string(char['link'])},")
        lines.append("    conversationStarters: [")
        for starter in char.get('conversationStarters', []):
            lines.append(f"      {_ts_string(starter)},")
        lines.append("    ],")
        lines.append("  },")
    lines.append("];")
    lines.append("")
    lines.append("export function getAssistant(id: string): Assistant | undefined {")
    lines.append("  return assistants.find((a) => a.id === id);")
    lines.append("}")
    lines.append("")
    lines.append("export function getAssistantsByCategory(category: \"marketing\" | \"business\"): Assistant[] {")
    lines.append("  return assistants.filter((a) => a.category === category);")
    lines.append("}")

    os.makedirs(os.path.dirname(WEB_TS_PATH), exist_ok=True)
    with open(WEB_TS_PATH, 'w', encoding='utf-8') as f:
        f.write("\n".join(lines) + "\n")

    print(f"✓ Generated TypeScript module from SSOT: {WEB_TS_PATH}")

def generate_docs(only_ids=None):
    """Query B & C: Generates ASISTANT.md and products/prompts/custom_gpt_settings.md"""
    characters = load_characters()
    if only_ids:
        ids_list = [i.strip().lower() for i in only_ids.split(',')]
        characters = [c for c in characters if c.get('id', '').lower() in ids_list]
        
    os.makedirs(AGENTS_DIR, exist_ok=True)
    os.makedirs(PROMPTS_OUTPUT_DIR, exist_ok=True)
    
    # Query B: Generate ASISTANT.md
    print("Generating ASISTANT.md...")
    assistant_md_path = os.path.join(PRODUCTS_DIR, "guide", "ASISTANT.md")
    with open(assistant_md_path, 'w', encoding='utf-8') as f:
        f.write("# List of Specialist\n\n")
        f.write("Pilih asisten AI spesialis yang sesuai dengan kebutuhan bisnis dan marketing kamu.\n\n")
        for char in characters:
            name = char.get("name", "")
            role = char.get("role", "")
            desc = char.get("description", "")
            link = char.get("link", "#")
            char_id = char.get("id", "")
            
            f.write("---\n\n")
            f.write(f"### {name} - {role}\n\n")
            f.write("| | Informasi Asisten |\n")
            f.write("|:---:|:---|\n")
            f.write(f'| <img src="../../../public/character/{char_id}.png" width="100"> | {desc}<br><br>**[🔗 Akses Asisten]({link})** |\n\n')
            
    print(f"✓ Generated Product Markdown: {assistant_md_path}")
    
    # Query C: Generate products/prompts/custom_gpt_settings.md
    prompts_index_path = os.path.join(PROMPTS_OUTPUT_DIR, "custom_gpt_settings.md")
    with open(prompts_index_path, 'w', encoding='utf-8') as f:
        f.write("# Conversation Starter in Custom GPT\n\n")
        f.write("Usually, there are 3 conversation related with Custom GPT:\n")
        f.write("1. Use Bahasa Indonesia\n")
        f.write("2. Must be related with assistant domain\n\n")
        
        for char in characters:
            name = char.get("name", "")
            role = char.get("role", "")
            desc = char.get("description", "")
            
            f.write("---\n\n")
            f.write(f"# {name} - {role}\n")
            f.write(f"{desc}\n")
            
            starters = char.get("conversationStarters", [])
            for i, starter in enumerate(starters, start=1):
                f.write(f"{i}. {starter}\n")
            f.write("\n")
            
        f.write("---\n\n")
        f.write("Setup CustomGPT\n")
        for char in characters:
            f.write(f"[x] {char.get('id', '')}\n")
            
    print(f"✓ Generated Custom GPT Settings: {prompts_index_path}")

def generate_all():
    generate_web()
    generate_assistants_ts()
    generate_docs()
    generate_visual_prompts()
    print("✅ All artifacts generated successfully from SSOT!")

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Aipedia Specialist Manager")
    subparsers = parser.add_subparsers(dest='command', help='Available commands')
    
    subparsers.add_parser('status', help='Check sync status between SSOT and files')
    subparsers.add_parser('generate-visual-prompts', help='Generate visual prompts based on SSOT')
    subparsers.add_parser('compress-icons', help='Compress raw icons to web public folder')
    gen_docs_parser = subparsers.add_parser('generate-docs', help='Generate ASISTANT.md and custom_gpt_settings.md from SSOT')
    gen_docs_parser.add_argument('--only', type=str, help='Comma-separated list of character IDs to include', default=None)
    subparsers.add_parser('generate-web', help='Generate characters.json for Astro Website')
    subparsers.add_parser('generate-assistants-ts', help='Generate src/data/assistants.ts from SSOT')
    subparsers.add_parser('generate-all', help='Generate ALL outputs (web, docs, prompts)')
    
    args = parser.parse_args()
    
    if args.command == 'status':
        status()
    elif args.command == 'generate-visual-prompts':
        generate_visual_prompts()
    elif args.command == 'compress-icons':
        compress_icons()
    elif args.command == 'generate-docs':
        generate_docs(args.only)
    elif args.command == 'generate-web':
        generate_web()
    elif args.command == 'generate-assistants-ts':
        generate_assistants_ts()
    elif args.command == 'generate-all':
        generate_all()
    else:
        parser.print_help()
