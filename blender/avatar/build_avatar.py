"""Build the 2.5D avatar in Blender from color.png + depth.png and render a head-turn sweep.

  blender --background --factory-startup --python build_avatar.py -- <avatar dir> [--frames 25] [--res 320] [--preview]

Scene: COL_Avatar/SM_AvatarRelief, a dense grid displaced by the depth map (non-destructive: Displace + Smooth
modifiers kept live), textured with the cutout. The illustration already carries its own lighting, so the
material is mostly the original colour, with a little real shading so the form reads as it turns.
Renders frames yaw -MAX..+MAX into <dir>/frames/ and saves avatar.blend.
"""
import math
import os
import sys

import bpy

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
root = os.path.abspath(argv[0])
def opt(name, default):
    return type(default)(argv[argv.index(name) + 1]) if name in argv else default
FRAMES, RES, PREVIEW = opt("--frames", 25), opt("--res", 320), "--preview" in argv
MAX_YAW, PITCH, DEPTH = 16.0, 3.0, 0.34   # degrees, degrees, relief depth relative to a 2 m tall plane

# ---------- scene
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
col = bpy.data.collections.new("COL_Avatar"); scene.collection.children.link(col)

# ---------- relief mesh (plane stands upright, facing -Y toward the camera)
bpy.ops.mesh.primitive_grid_add(x_subdivisions=420, y_subdivisions=420, size=2)
obj = bpy.context.active_object
obj.name = obj.data.name = "SM_AvatarRelief"
for c in obj.users_collection: c.objects.unlink(obj)
col.objects.link(obj)

depth_img = bpy.data.images.load(os.path.join(root, "depth.png"))
depth_img.colorspace_settings.name = "Non-Color"
tex = bpy.data.textures.new("TX_Depth", "IMAGE"); tex.image = depth_img; tex.extension = "EXTEND"
disp = obj.modifiers.new("Relief", "DISPLACE")
disp.texture, disp.texture_coords, disp.direction = tex, "UV", "Z"
disp.strength, disp.mid_level = DEPTH, 0.0
smooth = obj.modifiers.new("SoftenRelief", "SMOOTH")   # takes the stair-steps out of the depth map
smooth.factor, smooth.iterations = 0.6, 4
obj.rotation_euler = (math.radians(90), 0, 0)          # stand it up: +Z relief now points toward -Y (the camera)
bpy.ops.object.shade_smooth()

# pivot for the turn: an empty at the head's depth so the face stays centred while it rotates
pivot = bpy.data.objects.new("EMPTY_Pivot", None); col.objects.link(pivot)
pivot.location = (0, -DEPTH * 0.55, 0.25)
obj.parent = pivot; obj.matrix_parent_inverse = pivot.matrix_world.inverted()

# ---------- material: original colour (emission) + a touch of real light, alpha from the cutout
mat = bpy.data.materials.new("MT_Avatar"); mat.use_nodes = True
nt = mat.node_tree; nt.nodes.clear()
N = lambda t: nt.nodes.new(t)
out, img = N("ShaderNodeOutputMaterial"), N("ShaderNodeTexImage")
img.image = bpy.data.images.load(os.path.join(root, "color.png")); img.interpolation = "Cubic"
emit, diff = N("ShaderNodeEmission"), N("ShaderNodeBsdfDiffuse")
mix, transp, cut = N("ShaderNodeMixShader"), N("ShaderNodeBsdfTransparent"), N("ShaderNodeMixShader")
mix.inputs[0].default_value = 0.22                          # 78% original painting, 22% lit
L = nt.links.new
L(img.outputs["Color"], emit.inputs["Color"]); L(img.outputs["Color"], diff.inputs["Color"])
L(emit.outputs[0], mix.inputs[1]); L(diff.outputs[0], mix.inputs[2])
L(img.outputs["Alpha"], cut.inputs[0]); L(transp.outputs[0], cut.inputs[1]); L(mix.outputs[0], cut.inputs[2])
L(cut.outputs[0], out.inputs["Surface"])
if hasattr(mat, "surface_render_method"): mat.surface_render_method = "DITHERED"
obj.data.materials.append(mat)

# ---------- light and camera
key = bpy.data.objects.new("LGT_Key", bpy.data.lights.new("LGT_Key", "SUN")); col.objects.link(key)
key.data.energy = 2.2; key.rotation_euler = (math.radians(60), math.radians(-25), math.radians(-30))
world = bpy.data.worlds.new("WD_Soft"); scene.world = world; world.use_nodes = True
world.node_tree.nodes["Background"].inputs[1].default_value = 0.6

cam = bpy.data.objects.new("CAM_Front", bpy.data.cameras.new("CAM_Front")); col.objects.link(cam)
cam.data.lens = 85
cam.location = (0, -6.4, 0.22); cam.rotation_euler = (math.radians(90), 0, 0)
scene.camera = cam

# ---------- render settings
engines = [e.identifier for e in bpy.types.RenderSettings.bl_rna.properties["engine"].enum_items]
scene.render.engine = next(e for e in ("BLENDER_EEVEE", "BLENDER_EEVEE_NEXT") if e in engines)
scene.render.resolution_x = scene.render.resolution_y = RES
scene.render.film_transparent = True
scene.render.image_settings.file_format = "PNG"; scene.render.image_settings.color_mode = "RGBA"
scene.view_settings.view_transform = "Standard"   # keep the illustration's colours as painted
if hasattr(scene, "eevee"):
    for k, v in (("taa_render_samples", 32), ("use_gtao", True)):
        if hasattr(scene.eevee, k): setattr(scene.eevee, k, v)

bpy.ops.wm.save_as_mainfile(filepath=os.path.join(root, "avatar.blend"))

# ---------- sweep: yaw -MAX..+MAX with a slight nod, one PNG per step
os.makedirs(os.path.join(root, "frames"), exist_ok=True)
steps = [0.0, -1.0, 1.0] if PREVIEW else [(-1 + 2 * i / (FRAMES - 1)) for i in range(FRAMES)]
for i, t in enumerate(steps):
    pivot.rotation_euler = (math.radians(-PITCH * (1 - t * t)), 0, math.radians(MAX_YAW * t))
    scene.render.filepath = os.path.join(root, "frames", f"{'p' if PREVIEW else 'f'}{i:02d}.png")
    bpy.ops.render.render(write_still=True)
print("rendered", len(steps), "frames with", scene.render.engine)
