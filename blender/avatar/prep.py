"""Cut the avatar out of the reference image and estimate a depth map for it.

Run with the scratchpad venv (rembg + onnxruntime):
  python -I prep.py <source image> <depth model .onnx> <out dir>
Writes color.png (RGBA cutout, square) and depth.png (16-bit, brighter = closer) plus a preview.
"""
import sys
import numpy as np
import onnxruntime as ort
from PIL import Image, ImageFilter
from rembg import remove, new_session

src, model_path, out = sys.argv[1], sys.argv[2], sys.argv[3]
img = Image.open(src).convert("RGB")
W, H = img.size
print("source", W, H)

# 1. person cutout
mask = remove(img, session=new_session("isnet-general-use"), only_mask=True)
m = np.array(mask).astype(np.float32) / 255
# drop the 2D decorations: speech bubble (top right), floating dot, portal ring under the bust
sx, sy = W / 1312, H / 1199
def clear(x0, y0, x1, y1):
    m[int(y0 * sy):int(y1 * sy), int(x0 * sx):int(x1 * sx)] = 0
clear(860, 140, 1312, 450)   # speech bubble
clear(1090, 830, 1312, 960)  # floating dot
clear(0, 1000, 1312, 1199)   # portal ring
m = np.clip((m - 0.55) / 0.3, 0, 1)  # firm up: the white glow behind him reads as half-foreground

# keep only the main figure: label connected regions on a coarse grid, keep the biggest
def largest_component(binary):
    lab = np.zeros(binary.shape, np.int32); n = 0; sizes = {}
    for y0, x0 in zip(*np.nonzero(binary)):
        if lab[y0, x0]: continue
        n += 1; stack = [(y0, x0)]; lab[y0, x0] = n; cnt = 0
        while stack:
            y, x = stack.pop(); cnt += 1
            for yy, xx in ((y+1, x), (y-1, x), (y, x+1), (y, x-1)):
                if 0 <= yy < binary.shape[0] and 0 <= xx < binary.shape[1] and binary[yy, xx] and not lab[yy, xx]:
                    lab[yy, xx] = n; stack.append((yy, xx))
        sizes[n] = cnt
    return lab == max(sizes, key=sizes.get)
small = np.array(Image.fromarray((m > 0.3).astype(np.uint8) * 255).resize((W // 4, H // 4), Image.NEAREST)) > 0
keep = np.array(Image.fromarray(largest_component(small).astype(np.uint8) * 255).resize((W, H), Image.NEAREST).filter(ImageFilter.MaxFilter(9))) > 0
m = m * keep
# bust cut: fade the bottom out softly instead of ending on the glow
ramp = np.clip((np.arange(H) / H - 0.66) / 0.14, 0, 1)[:, None]
m = m * (1 - ramp ** 1.5)
alpha = Image.fromarray((m * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1))

# 2. depth (Depth Anything V2: relative inverse depth, larger = nearer)
sess = ort.InferenceSession(model_path, providers=["CPUExecutionProvider"])
inp = sess.get_inputs()[0]
S = 518
x = np.asarray(img.resize((S, S), Image.BICUBIC), dtype=np.float32) / 255
x = (x - [0.485, 0.456, 0.406]) / [0.229, 0.224, 0.225]
x = x.transpose(2, 0, 1)[None].astype(np.float16 if "float16" in inp.type else np.float32)
d = sess.run(None, {inp.name: x})[0].squeeze().astype(np.float32)
d = np.array(Image.fromarray(d).resize((W, H), Image.BICUBIC))
# normalise over the person only, background pushed to the far plane
a = np.array(alpha).astype(np.float32) / 255
vals = d[a > 0.5]
lo, hi = np.percentile(vals, 1), np.percentile(vals, 99.5)
dn = np.clip((d - lo) / (hi - lo), 0, 1)
# carry the figure's depth a little past its outline, so the edge doesn't stretch to the back plane when it turns
inside = a > 0.5
filled = np.where(inside, dn, 0).astype(np.float32)
for _ in range(24):
    grown = np.array(Image.fromarray(filled).filter(ImageFilter.MaxFilter(5)))
    filled = np.where(inside, dn, grown)
dn = filled

# 3. crop to the subject, square, with a little margin
ys, xs = np.where(a > 0.1)
cx, cy = (xs.min() + xs.max()) / 2, (ys.min() + ys.max()) / 2
side = int(max(xs.max() - xs.min(), ys.max() - ys.min()) * 1.06)
box = (int(cx - side / 2), int(cy - side / 2), int(cx - side / 2) + side, int(cy - side / 2) + side)
rgba = img.convert("RGBA"); rgba.putalpha(alpha)
rgba.crop(box).save(f"{out}/color.png")
Image.fromarray((dn * 65535).astype(np.uint16)).crop(box).save(f"{out}/depth.png")
prev = Image.new("RGB", (side * 2, side), "white")
prev.paste(rgba.crop(box), (0, 0), rgba.crop(box))
prev.paste(Image.fromarray((dn * 255).astype(np.uint8)).crop(box).convert("RGB"), (side, 0))
prev.resize((1000, 500)).save(f"{out}/prep-preview.png")
print("crop", box, "side", side)
