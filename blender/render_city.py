"""Render the noir-city parallax plates and the car sprites for the portfolio.

Run headless:
  blender -b -P blender/render_city.py -- <out_dir>

Everything is procedural (no external assets), so the scene is fully reproducible
from this file. Each plate is rendered with a transparent film so the page can stack
them as parallax layers over a CSS sky.
"""
import bpy, math, random, sys, os
from mathutils import Vector

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
OUT = os.path.abspath(argv[0] if argv else "assets/render")
os.makedirs(OUT, exist_ok=True)
ONLY = argv[1] if len(argv) > 1 else None


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    engines = [e.identifier for e in bpy.types.RenderSettings.bl_rna.properties["engine"].enum_items]
    sc.render.engine = "BLENDER_EEVEE_NEXT" if "BLENDER_EEVEE_NEXT" in engines else "BLENDER_EEVEE"
    sc.render.film_transparent = True
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.color_mode = "RGBA"
    sc.view_settings.view_transform = "AgX" if "AgX" in [i.identifier for i in sc.view_settings.bl_rna.properties["view_transform"].enum_items] else "Filmic"
    sc.view_settings.look = "None"
    try:
        sc.eevee.taa_render_samples = 32
    except Exception:
        pass
    world = bpy.data.worlds.new("night")
    sc.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes["Background"]
    bg.inputs[0].default_value = (0.012, 0.018, 0.035, 1)
    bg.inputs[1].default_value = 0.12
    return sc


def mat_emit(name, color, strength):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    em = nt.nodes.new("ShaderNodeEmission")
    em.inputs[0].default_value = (*color, 1)
    em.inputs[1].default_value = strength
    nt.links.new(em.outputs[0], out.inputs[0])
    return m


def mat_facade(name, wall, lit, dark, bias, win_scale, emit_strength, seed):
    """Wall with a grid of windows: Brick texture mixes lit/dark per cell at random."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    tc = nt.nodes.new("ShaderNodeTexCoord")
    mp = nt.nodes.new("ShaderNodeMapping")
    mp.inputs["Rotation"].default_value = (math.radians(90), 0, 0)
    mp.inputs["Location"].default_value = (seed * 3.1, seed * 1.7, 0)
    br = nt.nodes.new("ShaderNodeTexBrick")
    br.offset = 0.0
    br.squash = 1.0
    br.inputs["Color1"].default_value = (*lit, 1)
    br.inputs["Color2"].default_value = (*dark, 1)
    br.inputs["Mortar"].default_value = (*wall, 1)
    br.inputs["Scale"].default_value = win_scale
    br.inputs["Mortar Size"].default_value = 0.07
    br.inputs["Bias"].default_value = bias
    br.inputs["Brick Width"].default_value = 0.55
    br.inputs["Row Height"].default_value = 0.32
    nt.links.new(tc.outputs["Object"], mp.inputs[0])
    nt.links.new(mp.outputs[0], br.inputs[0])
    # Base diffuse for the wall, emission for windows.
    diff = nt.nodes.new("ShaderNodeBsdfDiffuse")
    diff.inputs[0].default_value = (*wall, 1)
    em = nt.nodes.new("ShaderNodeEmission")
    em.inputs[1].default_value = emit_strength
    nt.links.new(br.outputs["Color"], em.inputs[0])
    add = nt.nodes.new("ShaderNodeAddShader")
    nt.links.new(diff.outputs[0], add.inputs[0])
    nt.links.new(em.outputs[0], add.inputs[1])
    nt.links.new(add.outputs[0], out.inputs[0])
    return m


def box(name, x, w, d, h, mat, y=0.0, z0=0.0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(x, y, z0 + h / 2))
    o = bpy.context.active_object
    o.name = name
    o.scale = (w, d, h)
    bpy.ops.object.transform_apply(scale=True)
    o.data.materials.append(mat)
    return o


def spire(x, y, z, w, h, mat):
    bpy.ops.mesh.primitive_cone_add(vertices=4, radius1=w * 0.72, depth=h, location=(x, y, z + h / 2))
    o = bpy.context.active_object
    o.rotation_euler[2] = math.radians(45)
    o.data.materials.append(mat)
    return o


def ortho_cam(center_x, width, height_px, width_px, z_center):
    cam_data = bpy.data.cameras.new("cam")
    cam_data.type = "ORTHO"
    cam_data.ortho_scale = width
    cam = bpy.data.objects.new("cam", cam_data)
    bpy.context.scene.collection.objects.link(cam)
    cam.location = (center_x, -200, z_center)
    cam.rotation_euler = (math.radians(90), 0, 0)
    bpy.context.scene.camera = cam
    sc = bpy.context.scene
    sc.render.resolution_x = width_px
    sc.render.resolution_y = height_px
    sc.render.resolution_percentage = 100
    return cam


def render(path):
    bpy.context.scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
    print("WROTE", path)


# ---------------------------------------------------------------------------
# Skyline plates. Units: 1 BU = 10 px at the chosen ortho scale.
# Plate height covers z 0..108 (1080 px). Width varies per layer.

PLATES = {
    # name: (width_px, rng seed, building count params, palette)
    "far":  dict(width_px=4200, seed=11, hmin=28, hmax=78, wmin=5, wmax=12, gap=(0.0, 1.2),
                 wall=(0.016, 0.022, 0.04), lit=(0.45, 0.52, 0.72), dark=(0.02, 0.028, 0.048),
                 bias=0.72, scale=0.62, emit=0.9, spires=0.35),
    "mid":  dict(width_px=5600, seed=23, hmin=22, hmax=62, wmin=8, wmax=16, gap=(0.5, 3.0),
                 wall=(0.009, 0.011, 0.02), lit=(1.0, 0.62, 0.22), dark=(0.012, 0.015, 0.026),
                 bias=0.7, scale=0.46, emit=1.8, spires=0.45),
    "near": dict(width_px=7200, seed=37, hmin=12, hmax=30, wmin=12, wmax=24, gap=(1.0, 6.0),
                 wall=(0.005, 0.006, 0.01), lit=(1.0, 0.7, 0.32), dark=(0.007, 0.008, 0.013),
                 bias=0.68, scale=0.34, emit=2.2, spires=0.1),
}


def build_plate(name, p):
    reset()
    rnd = random.Random(p["seed"])
    width_bu = p["width_px"] / 10.0
    mats = [mat_facade(f"{name}_{i}", p["wall"], p["lit"], p["dark"], p["bias"] + rnd.uniform(-0.06, 0.06),
                       p["scale"] * rnd.uniform(0.85, 1.2), p["emit"], i) for i in range(5)]
    roof = mat_emit(f"{name}_roof", p["wall"], 1.0)
    x = -4.0
    while x < width_bu + 4:
        w = rnd.uniform(p["wmin"], p["wmax"])
        h = rnd.uniform(p["hmin"], p["hmax"])
        if rnd.random() < 0.12:
            h *= 1.35  # occasional tower
        m = rnd.choice(mats)
        b = box(f"b{x:.0f}", x + w / 2, w, 6, h, m, y=rnd.uniform(-2, 2))
        # setback crown
        if rnd.random() < 0.55:
            cw = w * rnd.uniform(0.45, 0.75)
            ch = h * rnd.uniform(0.08, 0.18)
            box(f"c{x:.0f}", x + w / 2, cw, 5, ch, m, y=b.location.y, z0=h)
            top = h + ch
        else:
            top = h
            cw = w
        if rnd.random() < p["spires"]:
            spire(x + w / 2, b.location.y, top, cw * 0.5, rnd.uniform(5, 14), roof)
        x += w + rnd.uniform(*p["gap"])
    # near layer: street lamps with sodium heads along the kerb
    if name == "near":
        pole = mat_emit("pole", (0.01, 0.012, 0.02), 1.0)
        lamp = mat_emit("lamp", (1.0, 0.68, 0.28), 18.0)
        lx = 20.0
        while lx < width_bu:
            box(f"pole{lx:.0f}", lx, 0.35, 0.35, 16, pole, y=-8)
            box(f"arm{lx:.0f}", lx + 1.2, 2.6, 0.3, 0.3, pole, y=-8, z0=15.8)
            box(f"lamp{lx:.0f}", lx + 2.3, 1.1, 0.6, 0.45, lamp, y=-8, z0=15.4)
            lx += 60.0
    ortho_cam(width_bu / 2, width_bu, 1080, p["width_px"], 54)
    render(os.path.join(OUT, f"plate-{name}.png"))


# ---------------------------------------------------------------------------
# The car: an original armoured coupe (not modelled on any film vehicle).

def bevel(o, w=0.08, seg=3):
    m = o.modifiers.new("bevel", "BEVEL")
    m.width = w
    m.segments = seg
    m.limit_method = "ANGLE"


def principled(name, color, metallic=0.6, rough=0.35, emit=None, strength=0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes.get("Principled BSDF")
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Metallic"].default_value = metallic
    b.inputs["Roughness"].default_value = rough
    if emit:
        key = "Emission Color" if "Emission Color" in b.inputs else "Emission"
        b.inputs[key].default_value = (*emit, 1)
        b.inputs["Emission Strength"].default_value = strength
    return m


def build_car():
    reset()
    sc = bpy.context.scene
    body_m = principled("body", (0.02, 0.022, 0.028), metallic=0.85, rough=0.28)
    trim_m = principled("trim", (0.006, 0.006, 0.008), metallic=0.2, rough=0.7)
    glass_m = principled("glass", (0.02, 0.03, 0.05), metallic=0.1, rough=0.05)
    head_m = principled("head", (1, 1, 1), emit=(1.0, 0.86, 0.6), strength=40)
    tail_m = principled("tail", (0.4, 0, 0), emit=(1.0, 0.08, 0.06), strength=30)
    tyre_m = principled("tyre", (0.01, 0.01, 0.01), metallic=0.0, rough=0.9)
    rim_m = principled("rim", (0.25, 0.26, 0.28), metallic=1.0, rough=0.3)

    parts = []

    def poly(name, verts, faces, mat, bev=0.05):
        me = bpy.data.meshes.new(name)
        me.from_pydata(verts, [], faces)
        me.update()
        o = bpy.data.objects.new(name, me)
        sc.collection.objects.link(o)
        if bev:
            bevel(o, bev, 3)
        o.data.materials.append(mat)
        parts.append(o)
        return o

    def prism(name, profile, half_w, mat, bev=0.05, taper=None):
        """Extrude a side profile [(x, z), ...] across the car's width (y)."""
        n = len(profile)
        hw_front = half_w if taper is None else taper
        verts = []
        for side in (-1, 1):
            for (x, z) in profile:
                w = half_w + (hw_front - half_w) * max(0.0, x) / 2.6
                verts.append((x, side * w, z))
        faces = [list(range(n))[::-1], [i + n for i in range(n)]]
        for i in range(n):
            j = (i + 1) % n
            faces.append([i, j, j + n, i + n])
        return poly(name, verts, faces, mat, bev)

    # Hull: a long armoured wedge (side profile, front at +X), wheels tucked under the arches.
    hull_profile = [(-2.45, 0.34), (2.55, 0.30), (2.62, 0.52), (1.2, 0.98), (-1.0, 1.08),
                    (-2.35, 1.16), (-2.55, 0.92)]
    prism("hull", hull_profile, 1.08, body_m, 0.07, taper=0.92)
    # Fastback canopy, low and set back.
    cab_profile = [(0.85, 0.98), (-0.2, 1.52), (-1.25, 1.56), (-2.1, 1.14), (-1.0, 1.06)]
    prism("canopy", cab_profile, 0.74, glass_m, 0.06)
    # Raised armour ridges along the hood and a dark front intake.
    for side in (-0.55, 0.55):
        prism(f"ridge{side}", [(2.3, 0.55), (0.9, 1.0), (0.9, 1.08), (2.3, 0.63)], 0.06, trim_m, 0.0) \
            .location.y = side
    bpy.ops.mesh.primitive_cube_add(size=1, location=(2.58, 0, 0.36))
    intake = bpy.context.active_object
    intake.scale = (0.06, 0.6, 0.07)
    bpy.ops.object.transform_apply(scale=True)
    intake.data.materials.append(trim_m)
    parts.append(intake)
    # Rear spoiler on two stands
    for (loc, scl) in [((-2.3, 0, 1.36), (0.34, 2.0, 0.07)), ((-2.28, -0.7, 1.24), (0.09, 0.09, 0.2)),
                       ((-2.28, 0.7, 1.24), (0.09, 0.09, 0.2))]:
        bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
        o = bpy.context.active_object
        o.scale = scl
        bpy.ops.object.transform_apply(scale=True)
        o.data.materials.append(trim_m)
        parts.append(o)
    # Lights: slit headlights in the nose, full-width tail bar
    for side in (-0.6, 0.6):
        bpy.ops.mesh.primitive_cube_add(size=1, location=(2.6, side, 0.47))
        hl = bpy.context.active_object
        hl.scale = (0.06, 0.36, 0.05)
        bpy.ops.object.transform_apply(scale=True)
        hl.data.materials.append(head_m)
        parts.append(hl)
    bpy.ops.mesh.primitive_cube_add(size=1, location=(-2.53, 0, 0.98))
    tl = bpy.context.active_object
    tl.scale = (0.05, 1.7, 0.06)
    bpy.ops.object.transform_apply(scale=True)
    tl.data.materials.append(tail_m)
    parts.append(tl)
    # Wheels: wide tyres with recessed rims, half hidden under the hull
    for wx in (1.55, -1.55):
        for side in (-1, 1):
            bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=0.56, depth=0.44,
                                                location=(wx, side * 0.99, 0.56),
                                                rotation=(math.radians(90), 0, 0))
            t = bpy.context.active_object
            bevel(t, 0.07)
            t.data.materials.append(tyre_m)
            parts.append(t)
            bpy.ops.mesh.primitive_cylinder_add(vertices=6, radius=0.3, depth=0.46,
                                                location=(wx, side * 0.99, 0.56),
                                                rotation=(math.radians(90), 0, 0))
            r = bpy.context.active_object
            r.data.materials.append(rim_m)
            parts.append(r)

    # Parent all to an empty so we can rotate the whole car
    root = bpy.data.objects.new("car", None)
    sc.collection.objects.link(root)
    for p in parts:
        p.parent = root
        bpy.context.view_layer.objects.active = p
        bpy.ops.object.shade_smooth() if hasattr(bpy.ops.object, "shade_smooth") else None

    # Lighting: cool key from above, amber rim from behind like a street lamp
    def light(kind, loc, energy, color, size=4):
        ld = bpy.data.lights.new(kind + str(loc), kind)
        ld.energy = energy
        ld.color = color
        if kind == "AREA":
            ld.size = size
        lo = bpy.data.objects.new(ld.name, ld)
        sc.collection.objects.link(lo)
        lo.location = loc
        direction = Vector((0, 0, 0.6)) - Vector(loc)
        lo.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
        return lo

    light("AREA", (2, -6, 7), 450, (0.62, 0.72, 1.0), 6)
    light("AREA", (-6, 4, 5), 1400, (1.0, 0.66, 0.3), 5)
    light("AREA", (6, 5, 3), 500, (0.7, 0.8, 1.0), 4)
    light("AREA", (-3, 7, 4), 700, (0.55, 0.65, 1.0), 6)

    cam_d = bpy.data.cameras.new("carcam")
    cam_d.lens = 70
    cam = bpy.data.objects.new("carcam", cam_d)
    sc.collection.objects.link(cam)
    cam.location = (0, -17.5, 3.0)
    cam.rotation_euler = (math.radians(83), 0, 0)
    sc.camera = cam
    sc.render.resolution_x = 960
    sc.render.resolution_y = 420
    sc.render.resolution_percentage = 100

    # Side view facing right, then the turn sequence (0..90 deg toward the viewer)
    for i, deg in enumerate([0, 15, 30, 45, 60, 75, 90]):
        root.rotation_euler[2] = math.radians(-deg)
        render(os.path.join(OUT, f"car-{i}.png"))


if ONLY in (None, "plates"):
    for n, p in PLATES.items():
        build_plate(n, p)
if ONLY in (None, "car"):
    build_car()
print("DONE")
