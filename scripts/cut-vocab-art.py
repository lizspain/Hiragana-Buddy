"""Cut Make a Word's picture sheets into one picture per word.

    .voicegen/venv/Scripts/python.exe scripts/cut-vocab-art.py [stage ...]

Reads the stage sheets in SHEETS (4 x 2 grids, or COLS columns, in worksheet
order, white background; a word with two pictures, たこ, takes two cells) and vocab-hashi.jpg (the chopsticks), and writes
public/vocab/<picture>.webp for every picture in data/vocab-words.json:
the white around each drawing made transparent, trimmed, centred on a square
and scaled to SIZE. White inside a drawing (an eye's shine, the dango) stays
white; large pure-white holes enclosed by outlines (inside the scissor rings,
between the bridge rails) become transparent too.
"""

import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "art-source" / "vocab"
OUT = ROOT / "public" / "vocab"
SIZE = 512
MARGIN = 0.04  # of the square, each side
BG_MIN = 232  # every channel at least this: background-ish
HOLE_MIN = 248  # an enclosed hole must be this white to go …
HOLE_AREA = 0.004  # … and at least this much of the cell
# Stage → sheet. Colours has no sheet: its paint splats are drawn in code
# (scripts/make-colour-pictures.mjs), so the colours are exact.
SHEETS = {
    "1A": "vocab-1A-sheet.jpg",
    "1B": "vocab-1B-sheet.jpg",
    "2A": "vocab-2A-sheet.jpg",
    "2B": "vocab-2B-sheet.jpg",
    "shapes": "vocab-3B-shapes-sheet.jpg",
    "animals": "vocab-3C-animals-sheet.jpg",
    # Newsletter stages (Dec 2026).
    "body": "vocab-body-sheet.jpg",
    "food": "vocab-food-sheet.jpg",
    "sizes": "vocab-sizes-sheet.jpg",
    "fall": "vocab-fall-sheet.jpg",
    "friends": "vocab-friends-sheet.jpg",
}
# Sheets that aren't 4 across (two rows each).
COLS = {"food": 5, "friends": 5}
# Sheets whose drawings cross their cells' edges (the elephant's trunk, the
# monkey's tail): cut with a margin and keep only each cell's own drawing.
# The class sheets are cut as they always were.
PAD = {"shapes": 0.12, "animals": 0.12, "friends": 0.12}


def transparent_background(img: Image.Image) -> Image.Image:
    rgb = np.asarray(img.convert("RGB")).astype(np.int16)
    h, w, _ = rgb.shape
    lo = rgb.min(axis=2)
    spread = rgb.max(axis=2) - lo
    bg = (lo >= BG_MIN) & (spread <= 18)

    # Background connected to the edges: flood-fill a padded mask from a corner.
    mask = Image.fromarray(np.pad(bg, 1, constant_values=True).astype(np.uint8) * 255, "L")
    ImageDraw.floodfill(mask, (0, 0), 128)
    outside = (np.asarray(mask)[1:-1, 1:-1] == 128)

    # Big, pure-white holes enclosed by outlines.
    holes = bg & ~outside & (lo >= HOLE_MIN)
    if holes.any():
        # Seeds only where a hole is solidly white (JPEG specks and thin gaps drop out),
        # then each seed's whole region is filled on the full mask.
        hm = Image.fromarray(holes.astype(np.uint8) * 255, "L")
        cores = np.asarray(hm.filter(ImageFilter.MinFilter(9))) > 0
        work = hm.copy()
        while cores.any():
            y, x = np.unravel_index(np.argmax(cores), cores.shape)
            ImageDraw.floodfill(work, (int(x), int(y)), 77)
            region = np.asarray(work) == 77
            if region.sum() >= HOLE_AREA * h * w:
                outside |= region
            work.paste(0, mask=Image.fromarray(region.astype(np.uint8) * 255, "L"))
            cores &= ~region

    # Soft edge: near the cut, lighter pixels fade (the JPEG's anti-aliased rim).
    ring = np.asarray(Image.fromarray(outside.astype(np.uint8) * 255, "L").filter(ImageFilter.MaxFilter(5))) > 0
    whiteness = np.clip((lo - 150) / (BG_MIN - 150), 0, 1)
    alpha = np.where(outside, 0, np.where(ring, 1 - whiteness, 1))
    rgba = np.dstack([rgb.astype(np.uint8), (alpha * 255).astype(np.uint8)])
    return Image.fromarray(rgba, "RGBA")


def keep_drawing(img: Image.Image) -> Image.Image:
    """Drop scraps of the neighbouring drawings. Cells are cut with a margin
    (PAD) so a drawing that crosses its cell's edge stays whole; what is kept
    is the biggest connected part, plus any part that doesn't reach the crop's
    edge (whiskers, a leaf). A neighbour's scrap always runs off the edge."""
    rgba = np.asarray(img).copy()
    solid = rgba[:, :, 3] > 24
    h, w = solid.shape
    work = Image.fromarray(solid.astype(np.uint8) * 255, "L")
    parts = []
    left = solid.copy()
    while left.any():
        y, x = np.unravel_index(np.argmax(left), left.shape)
        ImageDraw.floodfill(work, (int(x), int(y)), 77, thresh=0)
        region = np.asarray(work) == 77
        work.paste(0, mask=Image.fromarray(region.astype(np.uint8) * 255, "L"))
        left &= ~region
        edge = region[0].any() or region[-1].any() or region[:, 0].any() or region[:, -1].any()
        parts.append((region.sum(), edge, region))
    biggest = max(parts, key=lambda p: p[0])[2]
    keep = np.zeros_like(solid)
    for size, edge, region in parts:
        if region is biggest or not edge:
            keep |= region
    # Keep the soft rim around what stays: grow the kept mask a little.
    grown = np.asarray(Image.fromarray(keep.astype(np.uint8) * 255, "L").filter(ImageFilter.MaxFilter(5))) > 0
    rgba[:, :, 3] = np.where(grown, rgba[:, :, 3], 0)
    return Image.fromarray(rgba, "RGBA")


def square(img: Image.Image) -> Image.Image:
    a = np.asarray(img)[:, :, 3]
    ys, xs = np.nonzero(a > 24)
    box = img.crop((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1))
    side = int(max(box.size) / (1 - 2 * MARGIN))
    canvas = Image.new("RGBA", (side, side), (0, 0, 0, 0))
    canvas.paste(box, ((side - box.width) // 2, (side - box.height) // 2), box)
    return canvas.resize((SIZE, SIZE), Image.LANCZOS)


def cells(sheet: Image.Image, pad: float = 0, cols: int = 4):
    """The cells, row by row, each widened by `pad` of a cell on every side (clamped to the sheet)."""
    w, h = sheet.size
    cw, ch = w // cols, h // 2
    px, py = int(cw * pad), int(ch * pad)
    for row in range(2):
        for col in range(cols):
            yield sheet.crop((max(0, col * cw - px), max(0, row * ch - py), min(w, (col + 1) * cw + px), min(h, (row + 1) * ch + py)))


def main():
    words = json.loads((ROOT / "data" / "vocab-words.json").read_text(encoding="utf8"))["words"]
    OUT.mkdir(parents=True, exist_ok=True)
    made = []
    only = set(sys.argv[1:])
    for stage, file in SHEETS.items():
        if only and stage not in only:
            continue
        ws = sorted((w for w in words if w["stage"] == stage), key=lambda w: w["order"])
        sheet = Image.open(SRC / file)
        # One cell per picture; はし's chopsticks have their own file, not a cell.
        pictures = [s["picture"] for w in ws for s in w["senses"] if s["picture"] != "hashi-chopsticks.webp"]
        for picture, cell in zip(pictures, cells(sheet, PAD.get(stage, 0), COLS.get(stage, 4))):
            name = Path(picture).stem
            cut = transparent_background(cell)
            if stage in PAD:
                cut = keep_drawing(cut)
            square(cut).save(OUT / f"{name}.webp", quality=82, method=6)
            made.append(name)
    if not only or "2B" in only:
        chop = Image.open(SRC / "vocab-hashi.jpg")
        square(transparent_background(chop)).save(OUT / "hashi-chopsticks.webp", quality=82, method=6)
        made.append("hashi-chopsticks")
    total = sum((OUT / f"{n}.webp").stat().st_size for n in made)
    print(f"{len(made)} pictures, {total / 1024:.0f} KB in all, in {OUT}")


if __name__ == "__main__":
    main()
