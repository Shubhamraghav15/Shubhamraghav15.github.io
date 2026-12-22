"""Make the 1200x630 link-preview images (Open Graph / Twitter) for both versions of the site.

  python -I blender/share_cards.py   (run from the repo root; needs Pillow)
assets/share.jpg       orange site: name, role, portrait
noir/assets/share.jpg  night-drive site: the rendered city with the car
"""
from PIL import Image, ImageDraw, ImageFilter, ImageFont

W, H = 1200, 630
F = "C:/Windows/Fonts/"
black, bold, regular = (ImageFont.truetype(F + n, s) for n, s in (("seguibl.ttf", 132), ("segoeuib.ttf", 40), ("segoeui.ttf", 30)))

def text_block(d, x, y, color_main, color_sub, color_note):
    d.text((x, y), "SUBHAM", font=black, fill=color_main)
    d.text((x, y + 128), "RAGHAV", font=black, fill=color_main)
    d.text((x, y + 300), "Senior Full Stack Engineer", font=bold, fill=color_sub)
    d.text((x, y + 352), "Backend, payments and React Native. Bengaluru.", font=regular, fill=color_note)

# ---------- orange site
card = Image.new("RGB", (W, H), "#CF4716")
d = ImageDraw.Draw(card)
glow = Image.new("L", (W, H), 0)
ImageDraw.Draw(glow).ellipse((700, 40, 1260, 640), fill=110)
card.paste(Image.new("RGB", (W, H), "#F07A45"), (0, 0), glow.filter(ImageFilter.GaussianBlur(90)))
p = Image.open("assets/portrait-face.webp").convert("RGBA")
p = p.resize((int(p.width * 600 / p.height), 600), Image.LANCZOS)
fade = Image.linear_gradient("L").resize(p.size).point(lambda v: 255 if v < 180 else max(0, 255 - (v - 180) * 4))
p.putalpha(Image.composite(p.getchannel("A"), Image.new("L", p.size, 0), fade))
card.paste(p, (W - p.width + 60, H - p.height + 30), p)
d = ImageDraw.Draw(card)
text_block(d, 64, 92, "#FFFFFF", "#141413", "#3A1A0C")
card.save("assets/share.jpg", quality=88, optimize=True, progressive=True)

# ---------- noir site: the same layers the page scrolls (sky plates, road, car), framed for a card
bg = Image.new("RGB", (W, H), "#0B1120")
crop_x = 900  # a stretch of street with lit signs
for name in ("plate-far", "plate-mid", "plate-near"):
    layer = Image.open(f"noir/assets/{name}.webp").convert("RGBA")
    layer = layer.resize((int(layer.width * 560 / layer.height), 560), Image.LANCZOS)
    bg.paste(layer.crop((crop_x, 0, crop_x + W, 560)), (0, 0), layer.crop((crop_x, 0, crop_x + W, 560)))
road = Image.open("noir/assets/road.webp").convert("RGB")
road = road.resize((int(road.width * 150 / road.height), 150), Image.LANCZOS).crop((crop_x, 0, crop_x + W, 150))
bg.paste(road, (0, H - 150))
car = Image.open("noir/assets/car-d0.webp").convert("RGBA")
car = car.resize((470, int(car.height * 470 / car.width)), Image.LANCZOS)
shade = Image.linear_gradient("L").rotate(90).resize((W, H)).point(lambda v: min(225, int((255 - v) * 1.15)))  # dark on the left for the type
bg.paste(Image.new("RGB", (W, H), "#0F1626"), (0, 0), shade)
bg.paste(car, (W - car.width - 14, H - car.height - 46), car)
d = ImageDraw.Draw(bg)
text_block(d, 64, 70, "#F5B640", "#FFFFFF", "#B9C2D6")
bg.save("noir/assets/share.jpg", quality=86, optimize=True, progressive=True)
print("share cards written")
