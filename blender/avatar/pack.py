"""Pack the rendered head-turn frames into two sprite sheets for the site.

  python -I pack.py <avatar dir> <site assets dir>
avatar-3d.webp       5x5 grid of the waving bust (welcome message)
avatar-3d-face.webp  5x5 grid of the head only (launcher, header, message avatars)
Frames run left to right, top to bottom, from facing his right to facing his left.
"""
import glob
import sys
from PIL import Image

root, assets = sys.argv[1], sys.argv[2]
frames = [Image.open(p).convert("RGBA") for p in sorted(glob.glob(f"{root}/frames/f*.png"))]
n = len(frames); cols = 5; rows = (n + cols - 1) // cols

def union_box(fs, box=None):
    l = t = 10 ** 9; r = b = 0
    for f in fs:
        bb = (f.crop(box) if box else f).getchannel("A").point(lambda v: 255 if v > 24 else 0).getbbox()
        if bb: l, t, r, b = min(l, bb[0]), min(t, bb[1]), max(r, bb[2]), max(b, bb[3])
    if box: l, t, r, b = l + box[0], t + box[1], r + box[0], b + box[1]
    return l, t, r, b

def square(l, t, r, b, pad):
    side = int(max(r - l, b - t) * (1 + pad)); cx, cy = (l + r) / 2, (t + b) / 2
    return (int(cx - side / 2), int(cy - side / 2), int(cx - side / 2) + side, int(cy - side / 2) + side)

def sheet(box, size, name, q):
    out = Image.new("RGBA", (cols * size, rows * size), (0, 0, 0, 0))
    for i, f in enumerate(frames):
        out.paste(f.crop(box).resize((size, size), Image.LANCZOS), ((i % cols) * size, (i // cols) * size))
    out.save(f"{assets}/{name}", "WEBP", quality=q, method=6, alpha_quality=90)
    print(name, out.size)

bust = square(*union_box(frames), 0.04)
sheet(bust, 240, "avatar-3d.webp", 74)

# head: the top of the figure down to just under the beard, centred on the face
W = frames[0].width
l, t, r, b = union_box(frames)
head_region = (int(l + (r - l) * 0.33), t, int(l + (r - l) * 0.80), int(t + (b - t) * 0.50))
face = square(*union_box(frames, head_region), 0.10)
sheet(face, 96, "avatar-3d-face.webp", 78)

# a still of the front-facing frame, for anywhere a single image is needed
frames[n // 2].crop(face).resize((256, 256), Image.LANCZOS).save(f"{assets}/avatar-3d-still.webp", "WEBP", quality=88)
