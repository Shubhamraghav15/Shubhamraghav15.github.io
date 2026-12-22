"""Realistic renders for the portfolio (v2): city plates, wet road and the car.

Run headless (Blender 5.x), one part at a time:
  blender -b --factory-startup -P blender/render_city_v2.py -- <out_dir> plates [far|mid|near]
  blender -b --factory-startup -P blender/render_city_v2.py -- <out_dir> road
  blender -b --factory-startup -P blender/render_city_v2.py -- <out_dir> car
  blender -b --factory-startup -P blender/render_city_v2.py -- <out_dir> post

Everything is procedural: no downloaded models, textures or HDRIs. Cycles renders on the
GPU when one is available. Plates and the road tile seamlessly left to right, because every
pattern that crosses the image edge is wrapped (buildings are duplicated one period over,
road noise is sampled on a circle).
"""
import bpy, math, random, sys, os
from mathutils import Vector

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
OUT = os.path.abspath(argv[0] if argv else "blender/out")
os.makedirs(OUT, exist_ok=True)
PART = argv[1] if len(argv) > 1 else "all"
WHICH = argv[2] if len(argv) > 2 else None
TAU = math.tau


# ---------------------------------------------------------------------------
# scene setup

def reset(samples=32, bounces=4):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    sc.render.threads_mode = "AUTO"  # every CPU core
    if os.environ.get("CYCLES_GPU") != "1":
        sc.cycles.device = "CPU"
    else:
      try:
        prefs = bpy.context.preferences.addons["cycles"].preferences
        prefs.compute_device_type = "ONEAPI"
        prefs.get_devices()
        gpu = False
        for d in prefs.devices:
            d.use = d.type != "CPU"
            gpu = gpu or d.use
        sc.cycles.device = "GPU" if gpu else "CPU"
      except Exception as e:
        print("GPU setup failed, using CPU:", e)
    sc.cycles.samples = samples
    sc.cycles.use_denoising = True
    sc.cycles.max_bounces = bounces
    sc.cycles.transparent_max_bounces = 4
    sc.render.film_transparent = True
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.color_mode = "RGBA"
    sc.render.image_settings.color_depth = "8"
    vt = [i.identifier for i in sc.view_settings.bl_rna.properties["view_transform"].enum_items]
    sc.view_settings.view_transform = "AgX" if "AgX" in vt else "Filmic"
    for look in ("AgX - Medium High Contrast", "Medium High Contrast", "None"):
        try:
            sc.view_settings.look = look
            break
        except Exception:
            pass
    world = bpy.data.worlds.new("night")
    sc.world = world
    try:
        world.use_nodes = True
    except Exception:
        pass
    bg = world.node_tree.nodes.get("Background") or world.node_tree.nodes.new("ShaderNodeBackground")
    bg.inputs[0].default_value = (0.010, 0.014, 0.028, 1)
    bg.inputs[1].default_value = 0.35
    return sc


class G:
    """Small helper for building shader node graphs."""

    def __init__(self, name):
        self.mat = bpy.data.materials.new(name)
        try:
            self.mat.use_nodes = True
        except Exception:
            pass
        self.nt = self.mat.node_tree
        self.nt.nodes.clear()
        self.out = self.nt.nodes.new("ShaderNodeOutputMaterial")

    def n(self, kind, **kw):
        node = self.nt.nodes.new(kind)
        for k, v in kw.items():
            setattr(node, k, v)
        return node

    def put(self, sock, v):
        if isinstance(v, (int, float)):
            sock.default_value = v
        elif isinstance(v, tuple):
            sock.default_value = v if len(v) == len(sock.default_value) else (*v, 1.0)
        else:
            self.nt.links.new(v, sock)

    def m(self, op, a, b=None, clamp=False):
        node = self.n("ShaderNodeMath", operation=op, use_clamp=clamp)
        self.put(node.inputs[0], a)
        if b is not None:
            self.put(node.inputs[1], b)
        return node.outputs[0]

    def v(self, op, a, b=None, scale=None):
        node = self.n("ShaderNodeVectorMath", operation=op)
        self.put(node.inputs[0], a)
        if b is not None:
            self.put(node.inputs[1], b)
        if scale is not None:
            self.put(node.inputs["Scale"], scale)
        return node.outputs[0]

    def lerp(self, a, b, f):
        """a + (b - a) * f for colours/vectors."""
        return self.v("ADD", a, self.v("SCALE", self.v("SUBTRACT", b, a), scale=f))

    def sep(self, vec):
        s = self.n("ShaderNodeSeparateXYZ")
        self.put(s.inputs[0], vec)
        return s.outputs[0], s.outputs[1], s.outputs[2]

    def comb(self, x, y, z):
        c = self.n("ShaderNodeCombineXYZ")
        self.put(c.inputs[0], x)
        self.put(c.inputs[1], y)
        self.put(c.inputs[2], z)
        return c.outputs[0]

    def attr(self, name):
        a = self.n("ShaderNodeAttribute", attribute_type="OBJECT", attribute_name=name)
        return a.outputs["Fac"]

    def noise(self, vec, scale, detail=2.0, rough=0.5):
        t = self.n("ShaderNodeTexNoise")
        self.put(t.inputs["Vector"], vec)
        t.inputs["Scale"].default_value = scale
        t.inputs["Detail"].default_value = detail
        t.inputs["Roughness"].default_value = rough
        return t.outputs["Fac"]

    def white(self, vec):
        t = self.n("ShaderNodeTexWhiteNoise", noise_dimensions="3D")
        self.put(t.inputs["Vector"], vec)
        return t.outputs["Value"], t.outputs["Color"]

    def emit(self, color, strength=1.0):
        e = self.n("ShaderNodeEmission")
        self.put(e.inputs["Color"], color)
        self.put(e.inputs["Strength"], strength)
        return e.outputs[0]

    def bsdf(self, color, rough=0.5, metal=0.0, coat=0.0, normal=None):
        b = self.n("ShaderNodeBsdfPrincipled")
        self.put(b.inputs["Base Color"], color)
        self.put(b.inputs["Roughness"], rough)
        self.put(b.inputs["Metallic"], metal)
        if coat:
            b.inputs["Coat Weight"].default_value = coat
            b.inputs["Coat Roughness"].default_value = 0.03
        if normal is not None:
            self.put(b.inputs["Normal"], normal)
        return b.outputs[0]

    def mix(self, a, b, f):
        s = self.n("ShaderNodeMixShader")
        self.put(s.inputs[0], f)
        self.nt.links.new(a, s.inputs[1])
        self.nt.links.new(b, s.inputs[2])
        return s.outputs[0]

    def done(self, shader):
        self.nt.links.new(shader, self.out.inputs[0])
        return self.mat


def world_z(g):
    geo = g.n("ShaderNodeNewGeometry")
    return g.sep(geo.outputs["Position"])


def obj_xyz(g):
    tc = g.n("ShaderNodeTexCoord")
    return g.sep(tc.outputs["Object"])


def hazed(g, shader, fog):
    """Atmospheric perspective: blend toward a fog colour, stronger near the ground."""
    _, _, zw = world_z(g)
    ground = g.m("SUBTRACT", 1.0, g.m("DIVIDE", zw, fog["zh"]), clamp=True)
    f = g.m("ADD", fog["base"], g.m("MULTIPLY", ground, fog["ground"]), clamp=True)
    return g.mix(shader, g.emit(fog["color"], 1.0), f)


def mat_facade(name, p):
    """Facade with a real per-window pattern: each window cell gets its own random
    on/off state, brightness and colour temperature; a storefront band at street level."""
    g = G(name)
    xo, _, _ = obj_xyz(g)
    _, _, zw = world_z(g)
    bw, top, gf = g.attr("bw"), g.attr("top"), g.attr("gf")
    seed = g.n("ShaderNodeObjectInfo").outputs["Random"]
    cw, ch = p["cw"], p["ch"]

    ux = g.m("ADD", g.m("DIVIDE", xo, cw), 0.5)
    fu, cx = g.m("FRACT", ux), g.m("FLOOR", ux)
    vz = g.m("DIVIDE", g.m("SUBTRACT", zw, gf), ch)
    fv, cz = g.m("FRACT", vz), g.m("FLOOR", vz)
    inx = g.m("MULTIPLY", g.m("GREATER_THAN", fu, p["mx"]), g.m("LESS_THAN", fu, 1 - p["mx"]))
    inz = g.m("MULTIPLY", g.m("GREATER_THAN", fv, p["mb"]), g.m("LESS_THAN", fv, 0.88))
    halfw = g.m("SUBTRACT", g.m("MULTIPLY", bw, 0.5), cw * 0.55)
    edge = g.m("LESS_THAN", g.m("ABSOLUTE", xo), halfw)
    above = g.m("GREATER_THAN", zw, gf)
    below = g.m("LESS_THAN", zw, g.m("SUBTRACT", top, ch * 0.7))
    mask = g.m("MULTIPLY", g.m("MULTIPLY", inx, inz), g.m("MULTIPLY", g.m("MULTIPLY", edge, above), below))

    r1, rc = g.white(g.comb(cx, cz, g.m("MULTIPLY", seed, 97.0)))
    r2, r3, r4 = g.sep(rc)
    lit = g.m("LESS_THAN", r1, p["lit"])
    bright = g.m("ADD", 0.25, g.m("MULTIPLY", r2, 1.1))
    grad = g.m("ADD", 0.6, g.m("MULTIPLY", fv, 0.7))       # ceiling light: brighter near the top
    blinds = g.m("ADD", 0.35, g.m("MULTIPLY", g.m("GREATER_THAN", r4, 0.7), g.m("GREATER_THAN", fv, 0.55)))
    cool = g.m("LESS_THAN", r3, p["cool"])
    tint = g.lerp(p["warm_c"], p["cool_c"], cool)
    strength = g.m("MULTIPLY", g.m("MULTIPLY", lit, bright), g.m("MULTIPLY", grad, p["emit"]))
    strength = g.m("MULTIPLY", strength, g.m("SUBTRACT", 1.0, g.m("MULTIPLY", g.m("GREATER_THAN", r4, 0.7), 0.45)))
    glass = g.v("SCALE", (0.006, 0.008, 0.016), scale=g.m("SUBTRACT", 1.0, lit))
    win_col = g.v("ADD", g.v("SCALE", tint, scale=strength), glass)
    window = g.emit(win_col, 1.0)

    # wall: base colour with grime and vertical rain streaks
    to = g.n("ShaderNodeTexCoord").outputs["Object"]
    grime = g.noise(to, 0.35, 3.0, 0.6)
    streak = g.noise(g.v("MULTIPLY", to, (2.5, 2.5, 0.12)), 1.4, 2.0, 0.5)
    shade = g.m("ADD", 0.55, g.m("ADD", g.m("MULTIPLY", grime, 0.5), g.m("MULTIPLY", streak, 0.35)))
    wall = g.bsdf(g.v("SCALE", p["wall"], scale=shade), rough=0.82)
    surf = g.mix(wall, window, mask)

    if p.get("shops"):
        ux2 = g.m("ADD", g.m("DIVIDE", xo, cw * 2.0), 0.5)
        f2 = g.m("FRACT", ux2)
        bay = g.m("MULTIPLY", g.m("GREATER_THAN", f2, 0.07), g.m("LESS_THAN", f2, 0.93))
        inband = g.m("MULTIPLY", g.m("LESS_THAN", zw, g.m("SUBTRACT", gf, 0.7)), g.m("GREATER_THAN", zw, 0.35))
        smask = g.m("MULTIPLY", g.m("MULTIPLY", bay, inband), edge)
        s1, sc_ = g.white(g.comb(g.m("FLOOR", ux2), g.m("MULTIPLY", seed, 31.0), 7.0))
        s2, s3, _ = g.sep(sc_)
        slit = g.m("LESS_THAN", s1, 0.62)
        scol = g.lerp((1.0, 0.55, 0.22), (0.95, 0.9, 0.8), g.m("GREATER_THAN", s2, 0.6))
        sstr = g.m("MULTIPLY", slit, g.m("ADD", 1.2, g.m("MULTIPLY", s3, 2.2)))
        sgrad = g.m("ADD", 0.5, g.m("MULTIPLY", g.m("DIVIDE", zw, gf), 0.8))
        shop = g.emit(g.v("ADD", g.v("SCALE", scol, scale=g.m("MULTIPLY", sstr, sgrad)), (0.02, 0.02, 0.03)), 1.0)
        surf = g.mix(surf, shop, smask)

    return g.done(hazed(g, surf, p["fog"]))


def mat_solid(name, color, rough=0.7, metal=0.0, fog=None, emit=None, strength=0.0):
    g = G(name)
    if emit:
        sh = g.emit(emit, strength)
    else:
        sh = g.bsdf(color, rough=rough, metal=metal)
    if fog:
        sh = hazed(g, sh, fog)
    return g.done(sh)


# ---------------------------------------------------------------------------
# geometry helpers

def mesh_obj(name, verts, faces, mat, loc=(0, 0, 0)):
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    me.update()
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    o.location = loc
    if mat:
        o.data.materials.append(mat)
    return o


def block(name, x, y, w, d, z0, h, mat, props=None):
    """Axis-aligned box with its origin at the centre of its base."""
    hw, hd = w / 2, d / 2
    v = [(-hw, -hd, 0), (hw, -hd, 0), (hw, hd, 0), (-hw, hd, 0),
         (-hw, -hd, h), (hw, -hd, h), (hw, hd, h), (-hw, hd, h)]
    f = [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
    o = mesh_obj(name, v, f, mat, (x, y, z0))
    for k, val in (props or {}).items():
        o[k] = val
    return o


def cyl(name, x, y, z, r, h, mat, verts=24, axis="Z"):
    rot = {"Z": (0, 0, 0), "Y": (math.radians(90), 0, 0), "X": (0, math.radians(90), 0)}[axis]
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=h, location=(x, y, z), rotation=rot)
    o = bpy.context.active_object
    o.name = name
    if mat:
        o.data.materials.append(mat)
    return o


def ortho_cam(cx, cy, cz, width, px_w, px_h, tilt_deg=0.0):
    cd = bpy.data.cameras.new("cam")
    cd.type = "ORTHO"
    cd.ortho_scale = width
    cd.clip_end = 2000
    cam = bpy.data.objects.new("cam", cd)
    bpy.context.scene.collection.objects.link(cam)
    t = math.radians(tilt_deg)
    d = Vector((0, math.cos(t), -math.sin(t)))
    cam.location = Vector((cx, cy, cz)) - d * 300
    cam.rotation_euler = (math.radians(90) - t, 0, 0)
    sc = bpy.context.scene
    sc.camera = cam
    sc.render.resolution_x, sc.render.resolution_y = px_w, px_h
    sc.render.resolution_percentage = 100
    return cam


def light(kind, loc, energy, color, size=1.0, target=None, spot_deg=None, shape=None, size_y=None):
    ld = bpy.data.lights.new(f"{kind}{len(bpy.data.lights)}", kind)
    ld.energy = energy
    ld.color = color
    if kind == "AREA":
        if shape:
            ld.shape = shape
            ld.size = size
            ld.size_y = size_y or size
        else:
            ld.size = size
    elif kind in ("POINT", "SPOT"):
        ld.shadow_soft_size = size
    if kind == "SPOT" and spot_deg:
        ld.spot_size = math.radians(spot_deg)
        ld.spot_blend = 0.6
    lo = bpy.data.objects.new(ld.name, ld)
    bpy.context.scene.collection.objects.link(lo)
    lo.location = loc
    if target is not None:
        lo.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    return lo


def render(path):
    bpy.context.scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
    print("WROTE", path, flush=True)


# ---------------------------------------------------------------------------
# skyline plates. 1 BU = 10 px. Each plate is 108 BU (1080 px) tall.

FOG_FAR = dict(base=0.16, ground=0.3, zh=45.0, color=(0.045, 0.062, 0.11))
FOG_MID = dict(base=0.07, ground=0.26, zh=35.0, color=(0.04, 0.05, 0.085))
FOG_NEAR = dict(base=0.03, ground=0.16, zh=12.0, color=(0.07, 0.05, 0.035))

PLATES = {
    "far": dict(width_px=4200, seed=11, hmin=28, hmax=78, wmin=6, wmax=13, gap=(0.0, 1.0),
                cw=1.0, ch=1.3, lit=0.30, cool=0.5, emit=2.4, wall=(0.018, 0.022, 0.035),
                warm_c=(1.0, 0.66, 0.32), cool_c=(0.62, 0.74, 1.0), fog=FOG_FAR, gfh=1.5,
                spires=0.3, tanks=0.0, antenna=0.35, ledges=0.0, pilasters=0.0, neon=0.0, ac=0.0),
    "mid": dict(width_px=5600, seed=23, hmin=22, hmax=62, wmin=9, wmax=17, gap=(0.4, 2.6),
                cw=1.4, ch=1.8, lit=0.28, cool=0.3, emit=3.2, wall=(0.02, 0.021, 0.025),
                warm_c=(1.0, 0.6, 0.25), cool_c=(0.7, 0.8, 1.0), fog=FOG_MID, gfh=2.6,
                spires=0.35, tanks=0.3, antenna=0.3, ledges=0.5, pilasters=0.2, neon=0.0, ac=0.3),
    "near": dict(width_px=7200, seed=37, hmin=13, hmax=32, wmin=12, wmax=24, gap=(0.8, 5.0),
                 cw=2.0, ch=2.6, lit=0.27, cool=0.22, emit=3.2, wall=(0.045, 0.04, 0.036),
                 warm_c=(1.0, 0.62, 0.28), cool_c=(0.72, 0.82, 1.0), fog=FOG_NEAR, gfh=4.2,
                 spires=0.05, tanks=0.4, antenna=0.25, ledges=0.65, pilasters=0.35, neon=0.35, ac=0.55,
                 shops=True, lamps=True),
}


def building_specs(p, width_bu):
    rnd = random.Random(p["seed"])
    specs, x = [], 0.0
    while x < width_bu:
        w = rnd.uniform(p["wmin"], p["wmax"])
        h = rnd.uniform(p["hmin"], p["hmax"]) * (1.35 if rnd.random() < 0.12 else 1.0)
        s = dict(x=x + w / 2, w=w, h=h, y=rnd.uniform(-2.5, 2.5), d=rnd.uniform(5, 8), mat=rnd.randrange(4))
        s["tiers"] = []
        top, tw = h, w
        for _ in range(rnd.choice([0, 1, 1, 2])):
            tw = tw * rnd.uniform(0.55, 0.8)
            th = h * rnd.uniform(0.08, 0.2)
            s["tiers"].append((tw, top, th))
            top += th
        s["top"], s["topw"] = top, tw
        s["spire"] = rnd.uniform(5, 14) if rnd.random() < p["spires"] else 0
        s["tank"] = rnd.uniform(-0.3, 0.3) if rnd.random() < p["tanks"] else None
        s["antenna"] = (rnd.uniform(-0.35, 0.35), rnd.uniform(4, 10)) if rnd.random() < p["antenna"] else None
        s["ledge_every"] = rnd.choice([3, 4, 5]) if rnd.random() < p["ledges"] else 0
        s["cornice"] = rnd.random() < 0.7
        s["pilasters"] = rnd.random() < p["pilasters"]
        s["neon"] = (rnd.uniform(-0.35, 0.35), rnd.uniform(4, 8), rnd.randrange(3)) if rnd.random() < p["neon"] else None
        s["ac"] = [(rnd.uniform(-0.4, 0.4), rnd.uniform(0.8, 1.5)) for _ in range(rnd.randint(1, 3))] if rnd.random() < p["ac"] else []
        specs.append(s)
        x += w + rnd.uniform(*p["gap"])
    return specs


def build_building(i, s, dx, p, facades, stone, metal, red, neons):
    x = s["x"] + dx
    front = s["y"] - s["d"] / 2
    gf = p["gfh"]
    m = facades[s["mat"]]
    block(f"b{i}_{dx}", x, s["y"], s["w"], s["d"], 0, s["h"], m, dict(bw=s["w"], top=s["h"], gf=gf))
    for t, (tw, z0, th) in enumerate(s["tiers"]):
        block(f"t{i}_{t}_{dx}", x, s["y"], tw, s["d"] - 1, z0, th, m, dict(bw=tw, top=z0 + th, gf=gf))
        block(f"tc{i}_{t}_{dx}", x, s["y"], tw + 0.5, s["d"] - 0.6, z0 + th, 0.35, stone)
    if s["cornice"]:
        block(f"c{i}_{dx}", x, s["y"], s["w"] + 0.7, s["d"] + 0.6, s["h"], 0.6, stone)
    if s["ledge_every"]:
        z = gf + p["ch"] * s["ledge_every"]
        while z < s["h"] - p["ch"]:
            block(f"l{i}_{z:.0f}_{dx}", x, s["y"], s["w"] + 0.35, s["d"] + 0.35, z - 0.12, 0.24, stone)
            z += p["ch"] * s["ledge_every"]
    if gf > 2:
        block(f"g{i}_{dx}", x, s["y"], s["w"] + 0.3, s["d"] + 0.3, gf - 0.55, 0.45, stone)
    if s["pilasters"]:
        n = int(s["w"] / p["cw"])
        for k in range(-n, n + 1, 2):
            px = (k - 0.5) * p["cw"]
            if abs(px) < s["w"] / 2 - p["cw"] * 0.5:
                block(f"p{i}_{k}_{dx}", x + px, front - 0.15, 0.34, 0.3, gf, s["h"] - gf, stone)
    tw, top = s["topw"], s["top"]
    if s["spire"]:
        bpy.ops.mesh.primitive_cone_add(vertices=4, radius1=tw * 0.36, depth=s["spire"],
                                        location=(x, s["y"], top + s["spire"] / 2))
        o = bpy.context.active_object
        o.rotation_euler[2] = math.radians(45)
        o.data.materials.append(metal)
        bpy.ops.mesh.primitive_uv_sphere_add(radius=0.22, location=(x, s["y"], top + s["spire"]))
        bpy.context.active_object.data.materials.append(red)
    if s["tank"] is not None and not s["spire"]:
        tx = x + s["tank"] * tw
        for lx, ly in ((-0.8, -0.8), (0.8, -0.8), (-0.8, 0.8), (0.8, 0.8)):
            block(f"tl{i}{lx}{ly}_{dx}", tx + lx, s["y"] + ly, 0.18, 0.18, top, 1.3, metal)
        cyl(f"tank{i}_{dx}", tx, s["y"], top + 1.3 + 1.1, 1.15, 2.2, metal, 20)
        bpy.ops.mesh.primitive_cone_add(vertices=20, radius1=1.25, depth=0.6, location=(tx, s["y"], top + 3.9))
        bpy.context.active_object.data.materials.append(metal)
    if s["antenna"]:
        ax = x + s["antenna"][0] * tw
        ah = s["antenna"][1]
        cyl(f"ant{i}_{dx}", ax, s["y"], top + ah / 2, 0.09, ah, metal, 8)
        bpy.ops.mesh.primitive_uv_sphere_add(radius=0.2, location=(ax, s["y"], top + ah))
        bpy.context.active_object.data.materials.append(red)
    for k, (ax, aw) in enumerate(s["ac"]):
        block(f"ac{i}_{k}_{dx}", x + ax * tw, s["y"] - 1, aw, 0.9, top, 0.75, metal)
    if s["neon"]:
        nx = x + s["neon"][0] * s["w"]
        nh = s["neon"][1]
        block(f"nb{i}_{dx}", nx, front - 0.45, 0.75, 0.3, gf + 1.2, nh, metal)
        block(f"n{i}_{dx}", nx, front - 0.62, 0.42, 0.06, gf + 1.45, nh - 0.5, neons[s["neon"][2]])


def build_plate(name):
    p = PLATES[name]
    reset(samples=40)
    width_bu = p["width_px"] / 10.0
    rnd = random.Random(p["seed"] + 1)
    facades, cws = [], []
    for i in range(4):
        q = dict(p)
        q["lit"] = p["lit"] * rnd.uniform(0.8, 1.2)
        q["wall"] = tuple(c * rnd.uniform(0.7, 1.3) for c in p["wall"])
        q["mx"] = rnd.choice([0.06, 0.16, 0.22, 0.28])       # 0.06 reads as ribbon glazing
        q["mb"] = rnd.choice([0.2, 0.28, 0.36])
        q["cw"] = p["cw"] * rnd.uniform(0.85, 1.25)
        facades.append(mat_facade(f"{name}_facade{i}", q))
        cws.append(q["cw"])
    stone = mat_solid("stone", tuple(c * 1.5 for c in p["wall"]), 0.75, fog=p["fog"])
    metal = mat_solid("metal", (0.02, 0.022, 0.026), 0.55, 0.6, fog=p["fog"])
    red = mat_solid("red", None, emit=(1.0, 0.08, 0.05), strength=9.0)
    neons = [mat_solid(f"neon{k}", None, emit=c, strength=7.0)
             for k, c in enumerate([(1.0, 0.12, 0.2), (0.15, 0.95, 0.85), (1.0, 0.55, 0.15)])]

    for i, s in enumerate(building_specs(p, width_bu)):
        offsets = [0.0]
        if s["x"] + s["w"] / 2 + 1 > width_bu:
            offsets.append(-width_bu)
        if s["x"] - s["w"] / 2 - 1 < 0:
            offsets.append(width_bu)
        for dx in offsets:
            build_building(i, s, dx, dict(p, cw=cws[s["mat"]]), facades, stone, metal, red, neons)

    # moonlight from the viewer's side so facades read as surfaces, not just window grids
    sun = bpy.data.lights.new("moon", "SUN")
    sun.energy = 0.25
    sun.color = (0.62, 0.72, 1.0)
    so = bpy.data.objects.new("moon", sun)
    bpy.context.scene.collection.objects.link(so)
    so.rotation_euler = (math.radians(58), 0, math.radians(-25))

    if p.get("lamps"):
        add_street_lamps(width_bu, metal)
    ortho_cam(width_bu / 2, 0, 54, width_bu, p["width_px"], 1080)
    render(os.path.join(OUT, f"plate-{name}.png"))


LAMP_PERIOD = 60.0


def add_street_lamps(width_bu, metal, y=-9.0, visible=True, energy=9000):
    head = mat_solid("lamphead", None, emit=(1.0, 0.72, 0.36), strength=30.0)
    lx = 20.0
    while lx < width_bu:
        if visible:
            block(f"pole{lx:.0f}", lx, y, 0.4, 0.4, 0, 15.6, metal)
            block(f"base{lx:.0f}", lx, y, 0.8, 0.8, 0, 1.0, metal)
            block(f"arm{lx:.0f}", lx + 1.3, y, 2.8, 0.3, 15.5, 0.3, metal)
            block(f"hood{lx:.0f}", lx + 2.6, y, 1.6, 0.9, 15.3, 0.4, metal)
        block(f"head{lx:.0f}", lx + 2.6, y, 1.2, 0.6, 15.15, 0.18, head)
        light("SPOT", (lx + 2.6, y, 14.9), energy, (1.0, 0.66, 0.32), size=0.6, target=(lx + 2.6, y - 1.5, 0), spot_deg=125)
        lx += LAMP_PERIOD


# ---------------------------------------------------------------------------
# wet road. Same horizontal scale as the near plate (720 BU wide), so the lamp reflections
# line up with the lamps above. Rendered short and stretched vertically by CSS.

def periodic_coords(g, period, scale_y=1.0):
    """Object coords with X wrapped onto a circle so noise repeats every `period` BU."""
    x, y, z = obj_xyz(g)
    ang = g.m("MULTIPLY", x, TAU / period)
    r = period / TAU
    return g.comb(g.m("MULTIPLY", g.m("COSINE", ang), r), g.m("MULTIPLY", g.m("SINE", ang), r), g.m("MULTIPLY", y, scale_y))


def mat_asphalt(period):
    g = G("asphalt")
    pc = periodic_coords(g, period)
    # puddles: stretched along the road, crisp edges
    puddle = g.noise(g.v("MULTIPLY", pc, (0.45, 0.45, 1.6)), 0.22, 4.0, 0.6)
    ramp = g.n("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.5
    ramp.color_ramp.elements[1].position = 0.55
    g.put(ramp.inputs[0], puddle)
    wet = ramp.outputs[0]
    wetf = g.sep(wet)[0]
    grain = g.noise(pc, 9.0, 4.0, 0.7)
    tone = g.noise(pc, 0.6, 2.0, 0.5)
    base = g.v("SCALE", (0.022, 0.024, 0.03), scale=g.m("ADD", 0.5, g.m("MULTIPLY", tone, 0.8)))
    # lane dashes: 6 BU paint, 6 BU gap, on the centre line
    x, y, _ = obj_xyz(g)
    dash = g.m("LESS_THAN", g.m("FRACT", g.m("DIVIDE", x, 12.0)), 0.5)
    band = g.m("LESS_THAN", g.m("ABSOLUTE", g.m("SUBTRACT", y, -40.0)), 0.3)
    paint = g.m("MULTIPLY", dash, band)
    col = g.lerp(base, (0.55, 0.55, 0.52), g.m("MULTIPLY", paint, 0.85))
    rough = g.m("ADD", g.m("MULTIPLY", g.m("SUBTRACT", 1.0, wetf), 0.62), 0.02)
    rough = g.m("ADD", rough, g.m("MULTIPLY", grain, 0.08))
    bump = g.n("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.25
    g.put(bump.inputs["Height"], g.m("MULTIPLY", grain, g.m("SUBTRACT", 1.0, wetf)))
    sh = g.bsdf(col, rough=rough, normal=bump.outputs["Normal"])
    return g.done(sh)


def mat_concrete(name, color, period):
    g = G(name)
    pc = periodic_coords(g, period)
    n = g.noise(pc, 2.0, 3.0, 0.6)
    x, _, _ = obj_xyz(g)
    joint = g.m("LESS_THAN", g.m("FRACT", g.m("DIVIDE", x, 3.0)), 0.04)
    col = g.v("SCALE", color, scale=g.m("SUBTRACT", g.m("ADD", 0.7, g.m("MULTIPLY", n, 0.6)), g.m("MULTIPLY", joint, 0.5)))
    return g.done(g.bsdf(col, rough=0.5))


def build_road():
    reset(samples=64, bounces=6)
    width_bu = 720.0
    span = (-30.0, width_bu + 30.0)
    w = span[1] - span[0]
    cx = (span[0] + span[1]) / 2
    # carriageway (y -10 .. -60), kerb, pavement
    mesh_obj("road", [(-w / 2, -120, 0), (w / 2, -120, 0), (w / 2, -10, 0), (-w / 2, -10, 0)], [(0, 1, 2, 3)],
             mat_asphalt(width_bu), (cx, 0, 0))
    kerb = mat_concrete("kerb", (0.09, 0.09, 0.095), width_bu)
    block("kerb", cx, -10.15, w, 0.5, 0, 0.32, kerb)
    pave = mat_concrete("pave", (0.05, 0.05, 0.055), width_bu)
    block("pave", cx, -5, w, 10, 0, 0.3, pave)
    metal = mat_solid("metal", (0.02, 0.022, 0.026), 0.55, 0.6)
    # lamp heads and their light; poles are in the near plate, out of this frame
    add_street_lamps(width_bu, metal, y=-9.0, visible=True, energy=4000)
    # warm shop-front glow behind the pavement, for reflections in the puddles
    g = G("shopglow")
    pc = periodic_coords(g, width_bu)
    nv = g.noise(pc, 0.12, 2.0, 0.5)
    glow = g.emit(g.v("SCALE", (1.0, 0.62, 0.3), scale=g.m("MULTIPLY", g.m("SUBTRACT", nv, 0.35, clamp=True), 4.0)), 1.0)
    block("glow", cx, 1.5, w, 0.5, 0, 5.0, g.done(glow))
    block("wall", cx, 4.0, w, 1.0, 5.0, 30.0, mat_solid("dark", (0.01, 0.01, 0.012), 0.9))
    tilt = 24.0  # low, grazing view: reflections stretch into streaks toward the viewer
    t = math.radians(tilt)
    view_h = 30.0
    y_c = -9.0 - (view_h / 2) / math.sin(t)
    ortho_cam(width_bu / 2, y_c, 0, width_bu, 7200, 300, tilt_deg=tilt)
    render(os.path.join(OUT, "road.png"))


# ---------------------------------------------------------------------------
# the car: an original armoured coupe, lofted from cross-sections and subdivided

STATIONS = [  # x, half width, bottom z, shoulder z, top z
    (-2.52, 0.92, 0.44, 0.80, 0.92),
    (-2.38, 1.03, 0.33, 0.86, 1.04),
    (-1.9, 1.08, 0.30, 0.87, 1.05),
    (-1.2, 1.08, 0.28, 0.85, 1.02),
    (-0.4, 1.06, 0.28, 0.82, 0.97),
    (0.4, 1.04, 0.28, 0.77, 0.90),
    (1.1, 1.03, 0.28, 0.73, 0.83),
    (1.75, 1.02, 0.28, 0.72, 0.8),
    (2.25, 0.98, 0.29, 0.6, 0.65),
    (2.56, 0.88, 0.31, 0.45, 0.48),
    (2.68, 0.72, 0.35, 0.40, 0.41),
]


def section(hw, zb, zs, zt):
    """Half cross-section from the bottom centre round to the top centre (one side)."""
    return [(0.0, zb), (hw * 0.86, zb), (hw, zb + 0.1), (hw, zs - 0.05),
            (hw * 0.93, zs + (zt - zs) * 0.45), (hw * 0.7, zt - 0.015), (0.0, zt)]


def loft(name, stations, sect, mat, close=True):
    rings = []
    for st in stations:
        x = st[0]
        half = sect(*st[1:])
        ring = [(x, -y, z) for (y, z) in half] + [(x, y, z) for (y, z) in reversed(half[1:-1])]
        rings.append(ring)
    n = len(rings[0])
    verts = [v for r in rings for v in r]
    faces = []
    for i in range(len(rings) - 1):
        for j in range(n):
            k = (j + 1) % n
            faces.append((i * n + j, i * n + k, (i + 1) * n + k, (i + 1) * n + j))
    if close:
        faces.append(tuple(range(n))[::-1])
        last = (len(rings) - 1) * n
        faces.append(tuple(last + j for j in range(n)))
    o = mesh_obj(name, verts, faces, mat)
    return o


def subsurf(o, levels=2):
    m = o.modifiers.new("sub", "SUBSURF")
    m.levels = levels
    m.render_levels = levels
    return m


def apply_all(o):
    bpy.context.view_layer.objects.active = o
    o.select_set(True)
    for m in list(o.modifiers):
        bpy.ops.object.modifier_apply(modifier=m.name)
    o.select_set(False)


def smooth(o, angle=40):
    bpy.context.view_layer.objects.active = o
    o.select_set(True)
    try:
        bpy.ops.object.shade_smooth_by_angle(angle=math.radians(angle))
    except Exception:
        bpy.ops.object.shade_smooth()
    o.select_set(False)


def car_materials():
    def paint():
        g = G("paint")
        flake = g.noise(g.n("ShaderNodeTexCoord").outputs["Object"], 900.0, 1.0, 0.5)
        bump = g.n("ShaderNodeBump")
        bump.inputs["Strength"].default_value = 0.03
        g.put(bump.inputs["Height"], flake)
        # panel seams: thin dark grooves on the flanks (door shut lines, front wing, rear quarter)
        x, _, z = obj_xyz(g)
        ny = g.sep(g.n("ShaderNodeTexCoord").outputs["Normal"])[1]  # object space, survives the turn
        flank = g.m("GREATER_THAN", g.m("ABSOLUTE", ny), 0.55)
        seam = 0.0
        for sx in (0.98, -0.9, 2.05):
            line = g.m("LESS_THAN", g.m("ABSOLUTE", g.m("SUBTRACT", x, sx)), 0.009)
            seam = g.m("MAXIMUM", seam, line) if not isinstance(seam, float) else line
        sill = g.m("LESS_THAN", g.m("ABSOLUTE", g.m("SUBTRACT", z, 0.45)), 0.006)
        door = g.m("MULTIPLY", g.m("GREATER_THAN", x, -0.9), g.m("LESS_THAN", x, 0.98))
        seam = g.m("MAXIMUM", seam, g.m("MULTIPLY", sill, door))
        seam = g.m("MULTIPLY", seam, g.m("MULTIPLY", flank, g.m("GREATER_THAN", z, 0.4)))
        g.put(bump.inputs["Height"], g.m("SUBTRACT", g.m("MULTIPLY", flake, 0.3), g.m("MULTIPLY", seam, 1.0)))
        bump.inputs["Strength"].default_value = 0.25
        b = g.n("ShaderNodeBsdfPrincipled")
        g.put(b.inputs["Base Color"], g.lerp((0.012, 0.013, 0.017), (0.0, 0.0, 0.0), seam))
        b.inputs["Metallic"].default_value = 0.75
        b.inputs["Roughness"].default_value = 0.34
        b.inputs["Coat Weight"].default_value = 1.0
        b.inputs["Coat Roughness"].default_value = 0.02
        g.nt.links.new(bump.outputs["Normal"], b.inputs["Normal"])
        return g.done(b.outputs[0])

    def simple(name, color, rough, metal=0.0, coat=0.0):
        g = G(name)
        return g.done(g.bsdf(color, rough=rough, metal=metal, coat=coat))

    def emissive(name, color, strength, base=(0.9, 0.9, 0.9)):
        g = G(name)
        b = g.n("ShaderNodeBsdfPrincipled")
        b.inputs["Base Color"].default_value = (*base, 1)
        b.inputs["Emission Color"].default_value = (*color, 1)
        b.inputs["Emission Strength"].default_value = strength
        return g.done(b.outputs[0])

    def tyre():
        g = G("tyre")
        n = g.noise(g.n("ShaderNodeTexCoord").outputs["Object"], 40.0, 2.0, 0.6)
        bump = g.n("ShaderNodeBump")
        bump.inputs["Strength"].default_value = 0.15
        g.put(bump.inputs["Height"], n)
        return g.done(g.bsdf((0.014, 0.014, 0.015), rough=0.78, normal=bump.outputs["Normal"]))

    return dict(
        paint=paint(),
        glass=simple("glass", (0.004, 0.005, 0.007), 0.02, 0.0, 1.0),
        trim=simple("trim", (0.006, 0.006, 0.007), 0.6),
        carbon=simple("carbon", (0.01, 0.01, 0.011), 0.35, 0.2, 0.6),
        rim=simple("rim", (0.11, 0.115, 0.12), 0.22, 1.0),
        disc=simple("disc", (0.2, 0.2, 0.2), 0.45, 1.0),
        caliper=simple("caliper", (0.9, 0.45, 0.08), 0.35, 0.0, 0.5),
        tyre=tyre(),
        head=emissive("head", (1.0, 0.93, 0.82), 60.0),
        tail=emissive("tail", (1.0, 0.04, 0.03), 40.0, base=(0.5, 0.0, 0.0)),
        lens=simple("lens", (0.02, 0.02, 0.025), 0.05, 0.0, 1.0),
    )


WR = 0.4          # wheel radius: about 0.8 m across, to a body about 1.36 m tall
WK = WR / 0.56


def build_wheel(name, x, side, M):
    """Tyre, 7-spoke rim, disc and caliper, parented to a hub empty that can spin."""
    hub = bpy.data.objects.new(name, None)
    bpy.context.scene.collection.objects.link(hub)
    hub.location = (x, side * 0.88, WR)
    hub.scale = (WK, WK, WK)  # modelled at radius 0.56, scaled to WR
    parts = []
    out = side * 0.2  # outer face offset along y
    t = cyl(name + "_tyre", 0, 0, 0, 0.56, 0.4, M["tyre"], 64, "Y")
    bev = t.modifiers.new("bev", "BEVEL")
    bev.width = 0.12
    bev.segments = 5
    parts.append(t)
    bpy.ops.mesh.primitive_torus_add(major_radius=0.405, minor_radius=0.035, major_segments=64, minor_segments=10,
                                     location=(0, out * 0.95, 0), rotation=(math.radians(90), 0, 0))
    lip = bpy.context.active_object
    lip.data.materials.append(M["rim"])
    parts.append(lip)
    parts.append(cyl(name + "_barrel", 0, 0, 0, 0.39, 0.34, M["rim"], 48, "Y"))
    parts.append(cyl(name + "_hub", 0, out * 0.98, 0, 0.09, 0.05, M["rim"], 24, "Y"))
    for k in range(7):
        a = TAU * k / 7
        bpy.ops.mesh.primitive_cube_add(size=1, location=(0.24 * math.cos(a), out * 0.92, 0.24 * math.sin(a)))
        s = bpy.context.active_object
        s.scale = (0.32, 0.04, 0.055)
        s.rotation_euler = (0, -a, 0)
        s.data.materials.append(M["rim"])
        parts.append(s)
    disc = cyl(name + "_disc", 0, out * 0.55, 0, 0.32, 0.03, M["disc"], 48, "Y")
    parts.append(disc)
    bpy.ops.mesh.primitive_cube_add(size=1, location=(-0.24 if x > 0 else 0.24, out * 0.62, 0.12))
    cal = bpy.context.active_object
    cal.scale = (0.14, 0.06, 0.2)
    cal.data.materials.append(M["caliper"])
    parts.append(cal)
    for p in parts:
        loc = p.location.copy()
        p.parent = hub
        p.location = loc
        if p.type == "MESH":
            smooth(p, 50)
    cal.parent = None  # the caliper does not spin with the wheel
    cal.location = (x + cal.location.x * WK, side * 0.88 + out * 0.62 * WK, WR + 0.12 * WK)
    cal.scale = tuple(c * WK for c in cal.scale)
    return hub, cal


def build_car():
    sc = reset(samples=96, bounces=8)
    M = car_materials()
    parts = []

    body = loft("body", STATIONS, section, M["paint"])
    subsurf(body, 3)
    apply_all(body)
    for ax in (1.6, -1.55):  # wheel arches: cut from the flanks only, the centre stays solid
      for sd in (-1, 1):
        c = cyl(f"arch{ax}{sd}", ax, sd * 1.15, WR, WR + 0.07, 1.0, None, 64, "Y")
        b = body.modifiers.new(f"bool{ax}{sd}", "BOOLEAN")
        b.operation = "DIFFERENCE"
        b.object = c
        try:
            b.solver = "EXACT"
        except Exception:
            pass
        apply_all(body)
        bpy.data.objects.remove(c)
    smooth(body, 35)
    parts.append(body)

    # canopy: dark glass greenhouse with a body-colour roof spine
    can_st = [(-1.45, 0.74, 1.0, 1.04, 1.06), (-1.0, 0.78, 1.0, 1.2, 1.3), (-0.4, 0.77, 0.96, 1.24, 1.36),
              (0.2, 0.74, 0.91, 1.12, 1.26), (0.75, 0.7, 0.86, 0.9, 0.95)]

    def can_sec(hw, zb, zs, zt):
        return [(0.0, zb - 0.06), (hw, zb - 0.06), (hw * 0.96, zb + 0.02), (hw * 0.8, zs),
                (hw * 0.55, zt - 0.02), (0.0, zt)]

    canopy = loft("canopy", can_st, can_sec, M["glass"])
    canopy.data.materials.append(M["paint"])
    for poly in canopy.data.polygons:
        if poly.normal.z > 0.9:
            poly.material_index = 1
    subsurf(canopy, 2)
    apply_all(canopy)
    smooth(canopy, 30)
    parts.append(canopy)

    def boxp(name, loc, scl, mat, rot=(0, 0, 0)):
        bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot)
        o = bpy.context.active_object
        o.name = name
        o.scale = scl
        bpy.ops.object.transform_apply(scale=True)
        bv = o.modifiers.new("bev", "BEVEL")
        bv.width = min(scl) * 0.3
        bv.segments = 3
        o.data.materials.append(mat)
        parts.append(o)
        return o

    # lights: LED slit headlights in dark lenses, full-width tail bar
    for s in (-1, 1):
        boxp(f"lens{s}", (2.6, s * 0.52, 0.44), (0.12, 0.44, 0.075), M["lens"], (0, math.radians(-22), 0))
        boxp(f"led{s}", (2.645, s * 0.52, 0.452), (0.05, 0.4, 0.018), M["head"], (0, math.radians(-22), 0))
    boxp("tail", (-2.5, 0, 0.84), (0.05, 1.78, 0.045), M["tail"])
    boxp("tailhousing", (-2.48, 0, 0.84), (0.06, 1.86, 0.1), M["trim"])
    # aero and armour details
    boxp("splitter", (2.5, 0, 0.27), (0.4, 1.8, 0.035), M["carbon"])
    boxp("intake", (2.6, 0, 0.35), (0.08, 1.1, 0.07), M["trim"])
    boxp("diffuser", (-2.42, 0, 0.33), (0.3, 1.5, 0.08), M["carbon"])
    for k in range(5):
        boxp(f"fin{k}", (-2.42, -0.6 + k * 0.3, 0.3), (0.32, 0.02, 0.1), M["carbon"])
    for s in (-1, 1):
        boxp(f"sill{s}", (0.0, s * 1.06, 0.33), (2.4, 0.05, 0.06), M["carbon"])
        boxp(f"mirror{s}", (0.6, s * 0.97, 0.95), (0.2, 0.12, 0.08), M["paint"])
        boxp(f"mirrorarm{s}", (0.64, s * 0.85, 0.91), (0.06, 0.16, 0.03), M["trim"])
        parts.append(cyl(f"exhaust{s}", -2.5, s * 0.45, 0.38, 0.06, 0.1, M["disc"], 24, "X"))
    boxp("spoiler", (-2.3, 0, 1.18), (0.36, 1.9, 0.04), M["carbon"])
    for s in (-1, 1):
        boxp(f"spoilerpost{s}", (-2.25, s * 0.6, 1.1), (0.12, 0.03, 0.14), M["carbon"])
    for s in (-1, 1):  # hood vents
        boxp(f"hoodvent{s}", (1.7, s * 0.42, 0.75), (0.5, 0.22, 0.02), M["trim"], (0, math.radians(8), 0))

    root = bpy.data.objects.new("car", None)
    sc.collection.objects.link(root)
    hubs = []
    for ax in (1.6, -1.55):
        for s in (-1, 1):
            hub, cal = build_wheel(f"w{ax}{s}", ax, s, M)
            hub.parent = root
            cal.parent = root
            hubs.append(hub)
    for p in parts:
        if p.parent is None:
            p.parent = root

    # ground: shadow catcher so the sprite carries its own contact shadow
    bpy.ops.mesh.primitive_plane_add(size=30, location=(0, 0, 0))
    ground = bpy.context.active_object
    ground.is_shadow_catcher = True

    # lighting: a long soft strip overhead for clean reflections down the body, a sodium
    # lamp behind, a cool rim, and a low fill from the camera side
    light("AREA", (0.5, -2.0, 6.5), 380, (0.75, 0.82, 1.0), size=9.0, size_y=1.2, shape="RECTANGLE", target=(0.5, 0, 0.6))
    light("AREA", (-5.0, 4.5, 4.5), 900, (1.0, 0.62, 0.28), size=3.0, target=(0, 0, 0.7))
    light("AREA", (5.5, 5.0, 3.0), 600, (0.55, 0.68, 1.0), size=4.0, target=(0, 0, 0.7))
    light("AREA", (2.0, -9.0, 1.6), 70, (0.8, 0.85, 1.0), size=6.0, target=(0, 0, 0.6))
    light("AREA", (-3.0, -6.0, 2.5), 80, (1.0, 0.7, 0.4), size=3.0, target=(0, 0, 0.8))

    cd = bpy.data.cameras.new("carcam")
    cd.lens = 70
    cam = bpy.data.objects.new("carcam", cd)
    sc.collection.objects.link(cam)
    cam.location = (0, -17.5, 2.7)
    cam.rotation_euler = (math.radians(84), 0, 0)
    sc.camera = cam
    sc.render.resolution_x, sc.render.resolution_y = 1400, 620
    sc.render.resolution_percentage = 100

    spoke = TAU / 7
    if WHICH == "test":
        for h in hubs:
            h.rotation_euler[1] = 0
        render(os.path.join(OUT, "test-side.png"))
        root.rotation_euler[2] = math.radians(-45)
        render(os.path.join(OUT, "test-45.png"))
        return
    for i in range(4):  # side-on driving frames, wheels a quarter spoke apart
        root.rotation_euler[2] = 0
        for h in hubs:
            h.rotation_euler[1] = spoke * i / 4
        render(os.path.join(OUT, f"car-d{i}.png"))
    for h in hubs:
        h.rotation_euler[1] = 0
    for i, deg in enumerate(range(0, 91, 5)):  # the turn toward the viewer, 5 degrees a frame
        root.rotation_euler[2] = math.radians(-deg)
        render(os.path.join(OUT, f"car-t{i:02d}.png"))


# ---------------------------------------------------------------------------
# the armoured car (original design): faceted plate hull, sunken cockpit, big tread tyres,
# matte black with red light strips. Nose points +x; the turn rotates it toward the camera.

AR = 0.55   # wheel radius (1.1 m tyres)
AX = 1.9    # wheelbase half: axles at x = +-AX
AT = 1.12   # wheel centre offset from the middle (track half)


def fix_normals(o):
    import bmesh
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(o.data)
    bm.free()


def boxes_mesh(name, boxes, mat):
    """One mesh from many oriented boxes: (centre, u, v, w) with u, v, w half-extent vectors."""
    verts, faces = [], []
    for c, u, v, w in boxes:
        c, u, v, w = Vector(c), Vector(u), Vector(v), Vector(w)
        b = len(verts)
        for su, sv, sw in ((-1, -1, -1), (1, -1, -1), (1, 1, -1), (-1, 1, -1),
                           (-1, -1, 1), (1, -1, 1), (1, 1, 1), (-1, 1, 1)):
            verts.append(tuple(c + u * su + v * sv + w * sw))
        faces += [(b, b + 3, b + 2, b + 1), (b + 4, b + 5, b + 6, b + 7), (b, b + 1, b + 5, b + 4),
                  (b + 1, b + 2, b + 6, b + 5), (b + 2, b + 3, b + 7, b + 6), (b + 3, b, b + 4, b + 7)]
    o = mesh_obj(name, verts, faces, mat)
    fix_normals(o)
    return o


def lathe_y(name, profile, segs, mat):
    """Revolve a closed (r, y) profile around the local y axis."""
    n = len(profile)
    verts = []
    for i in range(segs):
        a = TAU * i / segs
        for r, y in profile:
            verts.append((r * math.cos(a), y, r * math.sin(a)))
    faces = [(i * n + j, i * n + (j + 1) % n, ((i + 1) % segs) * n + (j + 1) % n, ((i + 1) % segs) * n + j)
             for i in range(segs) for j in range(n)]
    o = mesh_obj(name, verts, faces, mat)
    fix_normals(o)
    return o


def rod(name, p1, p2, r, mat):
    p1, p2 = Vector(p1), Vector(p2)
    d = p2 - p1
    bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=r, depth=d.length, location=(p1 + p2) / 2)
    o = bpy.context.active_object
    o.name = name
    o.rotation_euler = d.to_track_quat("Z", "Y").to_euler()
    o.data.materials.append(mat)
    return o


def bevel(o, width=0.02, segs=2, angle=30):
    b = o.modifiers.new("bev", "BEVEL")
    b.width = width
    b.segments = segs
    b.limit_method = "ANGLE"
    b.angle_limit = math.radians(angle)
    return b


def armour_materials():
    def plate(name, seams=True):
        g = G(name)
        tc = g.n("ShaderNodeTexCoord")
        ob = tc.outputs["Object"]
        x, y, z = g.sep(ob)
        _, _, nz = g.sep(tc.outputs["Normal"])
        grime = g.noise(ob, 2.2, 4.0, 0.6)
        streak = g.noise(g.v("MULTIPLY", ob, (6.0, 6.0, 0.6)), 3.0, 3.0, 0.5)   # rain run-off streaks
        dirt = g.m("MULTIPLY", g.m("ADD", grime, g.m("MULTIPLY", streak, 0.6)), 0.6)
        # scratches: thin, long along the car
        scr = g.noise(g.v("MULTIPLY", ob, (1.5, 70.0, 70.0)), 1.0, 2.0, 0.5)
        scr = g.m("GREATER_THAN", scr, 0.7)
        # rain beads on upward-facing plates
        vor = g.n("ShaderNodeTexVoronoi")
        g.put(vor.inputs["Vector"], ob)
        vor.inputs["Scale"].default_value = 38.0
        bead = g.m("MULTIPLY", g.m("LESS_THAN", vor.outputs["Distance"], 0.14), g.m("GREATER_THAN", nz, 0.35))
        height = g.m("MULTIPLY", grime, 0.15)
        seam = 0.0
        if seams:
            seam = None
            for sx in (2.35, 1.3, 0.45, -0.55, -1.55, -2.5):
                line = g.m("LESS_THAN", g.m("ABSOLUTE", g.m("SUBTRACT", x, sx)), 0.008)
                seam = line if seam is None else g.m("MAXIMUM", seam, line)
            belt = g.m("LESS_THAN", g.m("ABSOLUTE", g.m("SUBTRACT", z, 0.62)), 0.006)
            seam = g.m("MAXIMUM", seam, belt)
            # rivets: a row just behind each vertical seam, every 12 cm
            riv = None
            for sx in (2.35, 1.3, 0.45, -0.55, -1.55, -2.5):
                col = g.m("LESS_THAN", g.m("ABSOLUTE", g.m("SUBTRACT", x, sx - 0.04)), 0.011)
                riv = col if riv is None else g.m("MAXIMUM", riv, col)
            rowp = g.m("ABSOLUTE", g.m("SUBTRACT", g.m("FRACT", g.m("MULTIPLY", z, 8.33)), 0.5))
            riv = g.m("MULTIPLY", riv, g.m("GREATER_THAN", rowp, 0.41))
            height = g.m("ADD", height, g.m("SUBTRACT", g.m("MULTIPLY", riv, 0.8), seam))
        height = g.m("ADD", height, g.m("MULTIPLY", bead, 0.35))
        bump = g.n("ShaderNodeBump")
        bump.inputs["Strength"].default_value = 0.3
        bump.inputs["Distance"].default_value = 0.02
        g.put(bump.inputs["Height"], height)
        base = g.lerp((0.011, 0.011, 0.013), (0.032, 0.03, 0.028), dirt)
        base = g.lerp(base, (0.07, 0.07, 0.072), g.m("MULTIPLY", scr, 0.5))
        if seams:
            base = g.lerp(base, (0.0, 0.0, 0.0), seam)
        rough = g.m("ADD", 0.42, g.m("MULTIPLY", dirt, 0.3))
        rough = g.m("SUBTRACT", rough, g.m("MULTIPLY", bead, 0.38))
        rough = g.m("SUBTRACT", rough, g.m("MULTIPLY", scr, 0.12))
        return g.done(g.bsdf(base, rough=rough, metal=0.3, normal=bump.outputs["Normal"]))

    def simple(name, color, rough, metal=0.0, coat=0.0):
        g = G(name)
        return g.done(g.bsdf(color, rough=rough, metal=metal, coat=coat))

    def emissive(name, color, strength, base=(0.9, 0.9, 0.9)):
        g = G(name)
        b = g.n("ShaderNodeBsdfPrincipled")
        b.inputs["Base Color"].default_value = (*base, 1)
        b.inputs["Emission Color"].default_value = (*color, 1)
        b.inputs["Emission Strength"].default_value = strength
        return g.done(b.outputs[0])

    def tyre():
        g = G("tyre")
        ob = g.n("ShaderNodeTexCoord").outputs["Object"]
        n = g.noise(ob, 60.0, 2.0, 0.6)
        bump = g.n("ShaderNodeBump")
        bump.inputs["Strength"].default_value = 0.2
        g.put(bump.inputs["Height"], n)
        wear = g.noise(ob, 4.0, 2.0, 0.5)
        col = g.lerp((0.012, 0.012, 0.013), (0.03, 0.028, 0.026), wear)
        return g.done(g.bsdf(col, rough=0.85, normal=bump.outputs["Normal"]))

    return dict(
        plate=plate("plate"),
        plate2=plate("plate2", seams=False),
        glass=simple("glass", (0.003, 0.004, 0.006), 0.03, 0.0, 1.0),
        trim=simple("trim", (0.008, 0.008, 0.009), 0.55, 0.2),
        gun=simple("gun", (0.05, 0.052, 0.056), 0.38, 1.0),
        bolt=simple("bolt", (0.12, 0.12, 0.12), 0.3, 1.0),
        disc=simple("disc", (0.18, 0.18, 0.18), 0.45, 1.0),
        caliper=simple("caliper", (0.55, 0.02, 0.02), 0.35, 0.0, 0.6),
        tyre=tyre(),
        head=emissive("head", (1.0, 0.95, 0.88), 70.0),
        red=emissive("red", (1.0, 0.03, 0.02), 45.0, base=(0.4, 0.0, 0.0)),
        redline=emissive("redline", (1.0, 0.03, 0.02), 14.0, base=(0.3, 0.0, 0.0)),
        jet=emissive("jet", (1.0, 0.22, 0.05), 9.0, base=(0.2, 0.05, 0.0)),
        lens=simple("lens", (0.02, 0.02, 0.025), 0.05, 0.0, 1.0),
    )


A_STATIONS = [  # x, half width, bottom z, belt z, top z, top half width
    (3.08, 0.62, 0.46, 0.58, 0.6, 0.55),
    (2.85, 0.96, 0.36, 0.66, 0.72, 0.84),
    (2.2, 1.0, 0.36, 0.76, 0.9, 0.78),
    (1.1, 1.0, 0.36, 0.84, 1.04, 0.72),
    (0.3, 0.98, 0.36, 0.86, 1.1, 0.6),
    (-1.0, 1.0, 0.36, 0.88, 1.13, 0.62),
    (-2.3, 1.02, 0.36, 0.88, 1.1, 0.78),
    (-2.9, 0.98, 0.44, 0.86, 1.04, 0.76),
    (-3.08, 0.86, 0.5, 0.82, 0.98, 0.66),
]


def a_sec(hw, zb, zbelt, ztop, hwt):
    return [(0.0, zb), (hw * 0.72, zb), (hw, zb + 0.16), (hw, zbelt), (hwt, ztop), (0.0, ztop)]


def a_loft(name, stations, sect, mat):
    rings = []
    for st in stations:
        half = sect(*st[1:])
        rings.append([(st[0], -y, z) for (y, z) in half] + [(st[0], y, z) for (y, z) in reversed(half[1:-1])])
    n = len(rings[0])
    verts = [v for r in rings for v in r]
    faces = [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j)
             for i in range(len(rings) - 1) for j in range(n)]
    faces.append(tuple(range(n))[::-1])
    faces.append(tuple((len(rings) - 1) * n + j for j in range(n)))
    o = mesh_obj(name, verts, faces, mat)
    fix_normals(o)
    return o


def fender(name, cx, s, M):
    """Faceted armour arch over a wheel: a thick band around the top of the tyre."""
    n, a0, a1 = 7, -0.12, math.pi + 0.12
    r1, r2 = AR + 0.08, AR + 0.22
    y0, y1 = s * 0.55, s * (AT + 0.34)
    verts = []
    for i in range(n):
        a = a0 + (a1 - a0) * i / (n - 1)
        for r in (r1, r2):
            for y in (y0, y1):
                verts.append((cx + r * math.cos(a), y, AR + r * math.sin(a) * 0.82))
    idx = lambda i, ri, yi: i * 4 + ri * 2 + yi
    faces = []
    for i in range(n - 1):
        faces.append((idx(i, 1, 0), idx(i + 1, 1, 0), idx(i + 1, 1, 1), idx(i, 1, 1)))
        faces.append((idx(i, 0, 0), idx(i, 0, 1), idx(i + 1, 0, 1), idx(i + 1, 0, 0)))
        faces.append((idx(i, 0, 0), idx(i + 1, 0, 0), idx(i + 1, 1, 0), idx(i, 1, 0)))
        faces.append((idx(i, 0, 1), idx(i, 1, 1), idx(i + 1, 1, 1), idx(i + 1, 0, 1)))
    for i in (0, n - 1):
        faces.append((idx(i, 0, 0), idx(i, 1, 0), idx(i, 1, 1), idx(i, 0, 1)))
    o = mesh_obj(name, verts, faces, M["plate2"])
    fix_normals(o)
    bevel(o, 0.018, 2)
    return o


def build_armour_wheel(name, x, s, M):
    hub = bpy.data.objects.new(name, None)
    bpy.context.scene.collection.objects.link(hub)
    hub.location = (x, s * AT, AR)
    parts = []
    out = s * 0.26
    prof = [(0.37, -0.235), (0.43, -0.255), (0.49, -0.262), (0.515, -0.245), (0.528, -0.2),
            (0.528, 0.2), (0.515, 0.245), (0.49, 0.262), (0.43, 0.255), (0.37, 0.235), (0.35, 0.0)]
    t = lathe_y(name + "_tyre", prof, 72, M["tyre"])
    parts.append(t)
    # tread: two staggered rows of chunky blocks plus shoulder lugs
    blocks = []
    nb = 36
    for k in range(nb):
        for row, off in ((-1, 0.0), (1, 0.5)):
            a = TAU * (k + off) / nb
            rad = Vector((math.cos(a), 0, math.sin(a)))
            tan = Vector((-math.sin(a), 0, math.cos(a)))
            c = rad * (AR - 0.012) + Vector((0, row * 0.13, 0))
            blocks.append((c, tan * 0.032, Vector((0, 0.1, 0)), rad * 0.022))
            c2 = rad * (AR - 0.045) + Vector((0, row * 0.255, 0))
            blocks.append((c2, tan * 0.028, Vector((0, 0.02, 0)), rad * 0.03))
    tr = boxes_mesh(name + "_tread", blocks, M["tyre"])
    bevel(tr, 0.006, 1, 60)
    parts.append(tr)
    # deep-dish gunmetal rim, six thick spokes, lug bolts
    parts.append(cyl(name + "_barrel", 0, -out * 0.25, 0, 0.36, 0.3, M["trim"], 48, "Y"))
    bpy.ops.mesh.primitive_torus_add(major_radius=0.37, minor_radius=0.028, major_segments=48, minor_segments=8,
                                     location=(0, out * 0.88, 0), rotation=(math.radians(90), 0, 0))
    lip = bpy.context.active_object
    lip.data.materials.append(M["gun"])
    parts.append(lip)
    sp = []
    for k in range(6):
        a = TAU * k / 6
        rad = Vector((math.cos(a), 0, math.sin(a)))
        tan = Vector((-math.sin(a), 0, math.cos(a)))
        sp.append((rad * 0.2 + Vector((0, out * 0.62, 0)), rad * 0.15, tan * 0.045, Vector((0, 0.05, 0))))
    spk = boxes_mesh(name + "_spokes", sp, M["gun"])
    bevel(spk, 0.012, 2, 60)
    parts.append(spk)
    parts.append(cyl(name + "_hub", 0, out * 0.66, 0, 0.1, 0.08, M["gun"], 24, "Y"))
    for k in range(6):
        a = TAU * (k + 0.5) / 6
        parts.append(cyl(f"{name}_lug{k}", 0.065 * math.cos(a), out * 0.72, 0.065 * math.sin(a), 0.014, 0.04, M["bolt"], 8, "Y"))
    parts.append(cyl(name + "_disc", 0, out * 0.35, 0, 0.3, 0.03, M["disc"], 48, "Y"))
    for p in parts:
        loc = p.location.copy()
        p.parent = hub
        p.location = loc
        if p.type == "MESH" and p is not tr and p is not spk:
            smooth(p, 50)
    # the caliper and suspension do not spin
    bpy.ops.mesh.primitive_cube_add(size=1, location=(x - 0.22 * (1 if x > 0 else -1), s * (AT + 0.06), AR + 0.14))
    cal = bpy.context.active_object
    cal.scale = (0.13, 0.07, 0.2)
    cal.data.materials.append(M["caliper"])
    fixed = [cal]
    for dz, dx in ((0.18, 0.3), (-0.14, -0.3)):
        fixed.append(rod(f"{name}_arm{dz}", (x + dx, s * 0.62, AR + dz * 0.5), (x, s * (AT - 0.1), AR + dz * 0.3), 0.035, M["gun"]))
    fixed.append(rod(f"{name}_shock", (x - 0.1, s * 0.7, AR + 0.45), (x, s * (AT - 0.12), AR + 0.05), 0.05, M["trim"]))
    return hub, fixed


def build_armoured():
    sc = reset(samples=96, bounces=8)
    M = armour_materials()
    parts = []

    hull = a_loft("hull", A_STATIONS, a_sec, M["plate"])
    for ax in (AX, -AX):  # wheel wells: cut the flanks only
        for s in (-1, 1):
            c = cyl(f"well{ax}{s}", ax, s * 1.2, AR, AR + 0.09, 0.9, None, 48, "Y")
            b = hull.modifiers.new(f"b{ax}{s}", "BOOLEAN")
            b.operation = "DIFFERENCE"
            b.object = c
            try:
                b.solver = "EXACT"
            except Exception:
                pass
            apply_all(hull)
            bpy.data.objects.remove(c)
    bevel(hull, 0.022, 2, 25)
    parts.append(hull)

    # sunken cockpit: faceted canopy with slit side windows and a steep screen
    can = [(0.6, 0.5, 1.0, 1.04, 1.06, 0.46), (0.05, 0.6, 1.0, 1.2, 1.42, 0.4),
           (-0.95, 0.62, 1.0, 1.24, 1.44, 0.42), (-1.6, 0.66, 1.0, 1.1, 1.16, 0.56)]
    canopy = a_loft("canopy", can, a_sec, M["glass"])
    canopy.data.materials.append(M["plate2"])
    for poly in canopy.data.polygons:
        if poly.normal.z > 0.82 or poly.normal.z < -0.5:
            poly.material_index = 1
    bevel(canopy, 0.015, 2, 25)
    parts.append(canopy)
    # screen armour louvres over the windscreen
    louv = []
    for k in range(4):
        t = 0.2 + k * 0.17
        x = 0.6 + (0.05 - 0.6) * t
        z = 1.06 + (1.42 - 1.06) * t + 0.015
        louv.append(((x, 0, z), (0.02, 0, 0.004), (0, 0.42, 0), (0.004, 0, 0.012)))
    parts.append(boxes_mesh("louvres", louv, M["trim"]))

    for ax in (AX, -AX):
        for s in (-1, 1):
            parts.append(fender(f"fender{ax}{s}", ax, s, M))
            for k in range(7):  # bolts along the fender edge
                a = -0.05 + (math.pi + 0.1) * k / 6
                r = AR + 0.15
                parts.append(cyl(f"fb{ax}{s}{k}", ax + r * math.cos(a), s * (AT + 0.35), AR + r * math.sin(a) * 0.82,
                                 0.022, 0.03, M["bolt"], 8, "Y"))

    def boxp(name, loc, half, mat, rot=(0, 0, 0), bw=0.012):
        bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot)
        o = bpy.context.active_object
        o.name = name
        o.scale = tuple(h * 2 for h in half)
        bpy.ops.object.transform_apply(scale=True)
        if bw:
            bevel(o, bw, 2, 60)
        o.data.materials.append(mat)
        parts.append(o)
        return o

    for ax in (AX, -AX):  # fill under each fender, inboard of the tyre
        for s in (-1, 1):
            boxp(f"fill{ax}{s}", (ax, s * 0.68, 0.98), (0.5, 0.14, 0.12), M["plate2"])
    # nose: skid plate, intake with slats, slit headlights, red tow points
    boxp("skid", (2.75, 0, 0.32), (0.36, 0.78, 0.035), M["gun"], (0, math.radians(-12), 0))
    boxp("intake", (3.0, 0, 0.47), (0.06, 0.5, 0.06), M["trim"], bw=0.006)
    parts.append(boxes_mesh("slats", [((3.05, 0, 0.44 + k * 0.035), (0.01, 0, 0), (0, 0.48, 0), (0, 0, 0.006)) for k in range(3)], M["gun"]))
    for s in (-1, 1):
        boxp(f"hlens{s}", (2.93, s * 0.66, 0.62), (0.08, 0.22, 0.035), M["lens"], (0, math.radians(-28), math.radians(-s * 12)), 0.008)
        boxp(f"hled{s}", (2.97, s * 0.66, 0.628), (0.03, 0.19, 0.01), M["head"], (0, math.radians(-28), math.radians(-s * 12)), 0)
    # flanks: louvred vents behind the front wheels, a red running strip, side steps
    for s in (-1, 1):
        parts.append(boxes_mesh(f"vent{s}", [((1.0 - k * 0.09, s * 1.005, 0.66), (0.012, 0, 0.006), (0, 0.012, 0), (0, 0, 0.1)) for k in range(5)], M["trim"]))
        boxp(f"redside{s}", (0.0, s * 1.004, 0.5), (1.1, 0.004, 0.006), M["redline"], bw=0)
        boxp(f"step{s}", (0.0, s * 1.02, 0.36), (1.0, 0.06, 0.025), M["gun"])
        boxp(f"camera{s}", (0.55, s * 0.95, 1.12), (0.06, 0.05, 0.035), M["trim"])
    # tail: red light bars, a recessed jet nozzle that glows faintly, diffuser
    for s in (-1, 1):
        boxp(f"tail{s}", (-3.09, s * 0.56, 0.86), (0.012, 0.26, 0.018), M["red"], bw=0)
        boxp(f"tailh{s}", (-3.07, s * 0.56, 0.86), (0.02, 0.3, 0.04), M["trim"], bw=0.006)
    nozzle = cyl("nozzle", -3.06, 0, 0.66, 0.26, 0.2, M["gun"], 32, "X")
    smooth(nozzle, 40)
    parts.append(nozzle)
    parts.append(cyl("nozzlein", -3.1, 0, 0.66, 0.21, 0.06, M["trim"], 32, "X"))
    parts.append(cyl("jet", -3.06, 0, 0.66, 0.16, 0.04, M["jet"], 32, "X"))
    parts.append(boxes_mesh("stator", [((-3.13, 0, 0.66), (0.006, 0, 0), Vector((0, math.cos(a), math.sin(a))) * 0.2, Vector((0, -math.sin(a), math.cos(a))) * 0.012) for a in (0.3, 1.35, 2.4)], M["gun"]))
    boxp("diffuser", (-2.85, 0, 0.36), (0.25, 0.75, 0.05), M["gun"], (0, math.radians(14), 0))
    boxp("belly", (0.0, 0, 0.33), (1.4, 0.7, 0.03), M["gun"])
    # roof: low sensor bar behind the cockpit
    boxp("roofbar", (-1.85, 0, 1.15), (0.12, 0.5, 0.03), M["trim"])

    root = bpy.data.objects.new("car", None)
    sc.collection.objects.link(root)
    hubs = []
    for ax in (AX, -AX):
        for s in (-1, 1):
            hub, fixed = build_armour_wheel(f"w{ax}{s}", ax, s, M)
            hub.parent = root
            for f in fixed:
                f.parent = root
            hubs.append(hub)
    for p in parts:
        if p.parent is None:
            p.parent = root

    bpy.ops.mesh.primitive_plane_add(size=30, location=(0, 0, 0))
    bpy.context.active_object.is_shadow_catcher = True

    # matte black needs edge light to read: overhead strip, sodium kicker, strong cool rim
    light("AREA", (0.5, -2.0, 6.5), 520, (0.75, 0.82, 1.0), size=9.0, size_y=1.4, shape="RECTANGLE", target=(0.5, 0, 0.6))
    light("AREA", (-5.0, 4.5, 4.5), 1400, (1.0, 0.62, 0.28), size=3.0, target=(0, 0, 0.7))
    light("AREA", (5.5, 5.0, 3.0), 1100, (0.55, 0.68, 1.0), size=4.0, target=(0, 0, 0.7))
    light("AREA", (2.0, -9.0, 1.6), 110, (0.8, 0.85, 1.0), size=6.0, target=(0, 0, 0.6))
    light("AREA", (-3.0, -6.0, 2.5), 120, (1.0, 0.7, 0.4), size=3.0, target=(0, 0, 0.8))
    light("AREA", (0.0, 0.0, 4.0), 60, (0.6, 0.7, 1.0), size=6.0, target=(0, 0, 0))

    cd = bpy.data.cameras.new("carcam")
    cd.lens = 66
    cam = bpy.data.objects.new("carcam", cd)
    sc.collection.objects.link(cam)
    cam.location = (0, -17.5, 2.9)
    cam.rotation_euler = (math.radians(84), 0, 0)
    sc.camera = cam
    sc.render.resolution_x, sc.render.resolution_y = 1400, 620
    sc.render.resolution_percentage = 100

    spoke = TAU / 6
    if WHICH == "test":
        render(os.path.join(OUT, "test-side.png"))
        root.rotation_euler[2] = math.radians(-40)
        render(os.path.join(OUT, "test-45.png"))
        return
    for i in range(4):
        root.rotation_euler[2] = 0
        for h in hubs:
            h.rotation_euler[1] = spoke * i / 4
        render(os.path.join(OUT, f"car-d{i}.png"))
    for h in hubs:
        h.rotation_euler[1] = 0
    for i, deg in enumerate(range(0, 91, 5)):
        root.rotation_euler[2] = math.radians(-deg)
        render(os.path.join(OUT, f"car-t{i:02d}.png"))


# ---------------------------------------------------------------------------
# post: bloom on the plates and the road, and one shared crop box for the car frames

def load(path):
    import numpy as np
    img = bpy.data.images.load(path)
    w, h = img.size
    a = np.empty(w * h * 4, dtype=np.float32)
    img.pixels.foreach_get(a)
    return img, a.reshape(h, w, 4)


def box_blur(a, r, axis):
    import numpy as np
    pad = [(0, 0)] * a.ndim
    pad[axis] = (r + 1, r)
    c = np.cumsum(np.pad(a, pad, mode="edge"), axis=axis)
    n = a.shape[axis]
    hi = np.take(c, range(2 * r + 1, 2 * r + 1 + n), axis=axis)
    lo = np.take(c, range(0, n), axis=axis)
    return (hi - lo) / (2 * r + 1)


def blur(a, r):
    for _ in range(3):
        a = box_blur(box_blur(a, r, 0), r, 1)
    return a


def bloom(path, thresh=0.55, radii=((4, 0.5), (16, 0.45), (48, 0.35)), gain=1.0, wrap=True):
    import numpy as np
    img, px = load(path)
    rgb, al = px[..., :3], px[..., 3:4]
    pre = rgb * al
    lum = pre.max(axis=2, keepdims=True)
    bright = pre * np.clip((lum - thresh) / (1 - thresh), 0, 1)
    pad = max(r for r, _ in radii) * 3
    if wrap:  # seamless tiling: blur across the left/right edge
        bright = np.concatenate([bright[:, -pad:], bright, bright[:, :pad]], axis=1)
    glow = sum(blur(bright, r) * k for r, k in radii) * gain
    if wrap:
        glow = glow[:, pad:-pad]
    col = pre + glow
    a2 = np.clip(np.maximum(al, glow.max(axis=2, keepdims=True) * 1.4), 0, 1)
    out = np.concatenate([np.clip(col / np.maximum(a2, 1e-4), 0, 1), a2], axis=2)
    img.pixels.foreach_set(out.ravel())
    img.filepath_raw = path.replace(".png", "-bloom.png")
    img.file_format = "PNG"
    img.save()
    print("BLOOM", img.filepath_raw, flush=True)


def car_crop():
    import numpy as np
    names = [f"car-d{i}.png" for i in range(4)] + [f"car-t{i:02d}.png" for i in range(19)]
    x0 = y0 = 10 ** 9
    x1 = y1 = -1
    for n in names:
        p = os.path.join(OUT, n)
        if not os.path.exists(p):
            continue
        _, px = load(p)
        ys, xs = np.nonzero(px[..., 3] > 0.25)
        h = px.shape[0]
        x0, x1 = min(x0, xs.min()), max(x1, xs.max())
        y0, y1 = min(y0, h - 1 - ys.max()), max(y1, h - 1 - ys.min())
    pad = 12
    box = (max(0, x0 - pad), max(0, y0 - pad), x1 + pad, y1 + pad)
    with open(os.path.join(OUT, "car-crop.txt"), "w") as f:
        f.write("%d %d %d %d\n" % (box[0], box[1], box[2] - box[0], box[3] - box[1]))
    print("CROP", box, flush=True)


if PART in ("plates", "all"):
    for n in ([WHICH] if WHICH else PLATES):
        build_plate(n)
if PART in ("road", "all"):
    build_road()
if PART == "sportscar":  # the earlier coupe
    build_car()
if PART in ("car", "all"):
    build_armoured()
if PART == "crop":
    car_crop()
if PART in ("post", "all"):
    for n in ("plate-far", "plate-mid", "plate-near"):
        bloom(os.path.join(OUT, n + ".png"), thresh=0.5, gain=0.9)
    bloom(os.path.join(OUT, "road.png"), thresh=0.45, gain=1.0)
    for i in range(4):
        bloom(os.path.join(OUT, f"car-d{i}.png"), thresh=0.7, radii=((3, 0.5), (12, 0.4)), gain=0.8, wrap=False)
    for i in range(19):
        bloom(os.path.join(OUT, f"car-t{i:02d}.png"), thresh=0.7, radii=((3, 0.5), (12, 0.4)), gain=0.8, wrap=False)
    car_crop()
print("DONE", flush=True)
