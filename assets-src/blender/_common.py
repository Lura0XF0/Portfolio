# Shared helpers for the portfolio models. Run through the MCP-for-Blender addon.
# Blender is Z-up; the glTF exporter turns it Y-up (Blender -Y "front" becomes +Z in three.js).
import bpy, bmesh, math, os
from mathutils import Matrix, Vector

ROOT = 'C:/Users/maxim/Desktop/Porfolio'
OURS = []

def srgb(h):
    h = h.lstrip('#'); c = [int(h[i:i+2], 16) / 255 for i in (0, 2, 4)]
    return [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c] + [1.0]

def reset():
    for ob in list(bpy.data.objects): bpy.data.objects.remove(ob, do_unlink=True)
    for coll in (bpy.data.meshes, bpy.data.materials, bpy.data.cameras, bpy.data.lights):
        for d in list(coll):
            if d.users == 0: coll.remove(d)
    OURS.clear()

def mat(name, color, metallic=0.0, rough=0.5, emission=None, strength=0.0):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True
    nodes = m.node_tree.nodes  # node names can be localised (French UI): look nodes up by type
    p = next((n for n in nodes if n.type == 'BSDF_PRINCIPLED'), None)
    if p is None:
        p = nodes.new('ShaderNodeBsdfPrincipled')
        out = next((n for n in nodes if n.type == 'OUTPUT_MATERIAL'), None) or nodes.new('ShaderNodeOutputMaterial')
        m.node_tree.links.new(p.outputs[0], out.inputs[0])
    p.inputs['Base Color'].default_value = srgb(color)
    p.inputs['Metallic'].default_value = metallic
    p.inputs['Roughness'].default_value = rough
    if emission:
        p.inputs['Emission Color'].default_value = srgb(emission)
        p.inputs['Emission Strength'].default_value = strength
    return m

def materials():
    return {
        'dark': mat('metal_dark', '#1A2B30', 0.85, 0.34),
        'light': mat('metal_light', '#2A3F45', 0.7, 0.42),
        'deep': mat('metal_deep', '#0C1A1E', 0.6, 0.6),
        'glow': mat('emissive_led', '#3FE0FF', 0.0, 0.4, '#3FE0FF', 6.0),
        'ice': mat('emissive_ice', '#DCEFF2', 0.0, 0.4, '#DCEFF2', 3.0),
        'screen': mat('screen', '#071C21', 0.0, 0.25),
    }

def link(ob, parent=None):
    bpy.context.scene.collection.objects.link(ob)
    if parent: ob.parent = parent
    OURS.append(ob)
    return ob

class Builder:
    """Accumulates boxes and cylinders into one mesh (one draw call per material)."""
    def __init__(self, name, mats):
        self.name, self.mats, self.bm = name, mats, bmesh.new()

    def _finish(self, verts, mi, bevel, segments=2, depth_edges_only=False):
        faces = {f for v in verts for f in v.link_faces}
        for f in faces: f.material_index = mi
        if bevel > 0:
            edges = list({e for v in verts for e in v.link_edges})
            if depth_edges_only:  # only the edges along Y: a rounded rectangle seen from the front, few vertices
                edges = [e for e in edges if abs((e.verts[1].co - e.verts[0].co).normalized().y) > 0.9]
            bmesh.ops.bevel(self.bm, geom=edges, offset=bevel, offset_type='OFFSET', segments=segments,
                            profile=0.5, affect='EDGES', clamp_overlap=True)

    def box(self, size, loc, mi=0, bevel=0.0, segments=2, depth_edges_only=False):
        r = bmesh.ops.create_cube(self.bm, size=1.0, matrix=Matrix.LocRotScale(Vector(loc), None, Vector(size)))
        self._finish(r['verts'], mi, bevel, segments, depth_edges_only)

    def cyl(self, radius, depth, loc, mi=0, axis='Z', segments=24, bevel=0.0):
        rot = {'Z': None, 'Y': Matrix.Rotation(math.pi / 2, 4, 'X').to_quaternion(),
               'X': Matrix.Rotation(math.pi / 2, 4, 'Y').to_quaternion()}[axis]
        r = bmesh.ops.create_cone(self.bm, cap_ends=True, cap_tris=False, segments=segments,
                                  radius1=radius, radius2=radius, depth=depth,
                                  matrix=Matrix.LocRotScale(Vector(loc), rot, Vector((1, 1, 1))))
        self._finish(r['verts'], mi, bevel)

    def hexagon(self, radius, depth, loc, mi=0):
        """A hexagonal prism facing -Y (the front), for honeycomb grilles."""
        self.cyl(radius, depth, loc, mi, axis='Y', segments=6)

    def build(self, parent=None, smooth_angle=None):
        me = bpy.data.meshes.new(self.name)
        self.bm.to_mesh(me); self.bm.free()
        for m in self.mats: me.materials.append(m)
        ob = link(bpy.data.objects.new(self.name, me), parent)
        if smooth_angle is not None:
            for poly in me.polygons: poly.use_smooth = True
            try: me.set_sharp_from_angle(angle=smooth_angle)
            except Exception: pass
        return ob

def instance(src, name, loc, parent=None):
    """A linked duplicate (same mesh data): exported as a GPU instance."""
    ob = bpy.data.objects.new(name, src.data)
    ob.location = loc
    return link(ob, parent)

def empty(name, loc, parent=None):
    ob = bpy.data.objects.new(name, None)
    ob.empty_display_size = 0.05
    ob.location = loc
    return link(ob, parent)

def root(name):
    return empty(name, (0, 0, 0))

def export(name):
    blend = f'{ROOT}/assets-src/blender/{name}.blend'
    glb = f'{ROOT}/assets-src/models/{name}.glb'
    for ob in bpy.context.scene.objects: ob.select_set(ob in OURS)
    bpy.ops.export_scene.gltf(filepath=glb, export_format='GLB', use_selection=True, export_apply=True,
                              export_yup=True, export_materials='EXPORT', export_cameras=False,
                              export_lights=False, export_extras=False, export_animations=False,
                              export_gpu_instances=True)
    bpy.ops.wm.save_as_mainfile(filepath=blend, copy=True)
    return glb

def preview(name, target=(0, 0, 1), dist=4.0, elev=0.35, azim=-0.6, res=(900, 700), led=0.018, lens=50, light=1.0):
    """Renders a quick EEVEE preview for review (captures/models/<name>.png)."""
    sc = bpy.context.scene
    cam = bpy.data.objects.new('_cam', bpy.data.cameras.new('_cam'))
    cam.data.lens = lens; cam.data.clip_start = 0.005
    sc.collection.objects.link(cam)
    t = Vector(target)
    cam.location = t + Vector((math.sin(azim) * math.cos(elev), -math.cos(azim) * math.cos(elev), math.sin(elev))) * dist
    cam.rotation_euler = (t - cam.location).to_track_quat('-Z', 'Y').to_euler()
    sc.camera = cam
    key = bpy.data.objects.new('_key', bpy.data.lights.new('_key', 'AREA'))
    key.data.energy = 600 * light; key.data.size = 4; key.data.color = (0.75, 0.92, 1.0)
    key.location = t + Vector((2.5, -3, 4)); key.rotation_euler = (t - key.location).to_track_quat('-Z', 'Y').to_euler()
    sc.collection.objects.link(key)
    world = sc.world or bpy.data.worlds.new('World'); sc.world = world; world.use_nodes = True
    bg = next((n for n in world.node_tree.nodes if n.type == 'BACKGROUND'), None)
    if bg: bg.inputs[0].default_value = srgb('#061316'); bg.inputs[1].default_value = 1.0
    for engine in ('BLENDER_EEVEE', 'BLENDER_EEVEE_NEXT'):
        try: sc.render.engine = engine; break
        except TypeError: pass
    sc.render.resolution_x, sc.render.resolution_y = res
    sc.render.film_transparent = False
    sc.view_settings.view_transform = 'AgX' if 'AgX' in [i.identifier for i in sc.view_settings.bl_rna.properties['view_transform'].enum_items] else 'Filmic'
    os.makedirs(f'{ROOT}/captures/models', exist_ok=True)
    sc.render.filepath = f'{ROOT}/captures/models/{name}.png'
    # Preview-only stand-ins for the LEDs the scene code draws at the led_* empties (not exported).
    glow = bpy.data.materials.get('emissive_led') or mat('emissive_led', '#3FE0FF', 0.0, 0.4, '#3FE0FF', 6.0)
    temp = [cam, key]
    fill = bpy.data.objects.new('_fill', bpy.data.lights.new('_fill', 'AREA'))
    fill.data.energy = 250 * light; fill.data.size = 6; fill.data.color = (0.55, 0.85, 1.0)
    fill.location = t + Vector((-4, -2, 2)); fill.rotation_euler = (t - fill.location).to_track_quat('-Z', 'Y').to_euler()
    sc.collection.objects.link(fill); temp.append(fill)
    for ob in [o for o in OURS if o.name.startswith('led_')]:
        me = bpy.data.meshes.new('_led'); bm = bmesh.new(); bmesh.ops.create_cube(bm, size=led); bm.to_mesh(me); bm.free()
        me.materials.append(glow)
        d = bpy.data.objects.new('_led', me); d.matrix_world = ob.matrix_world.copy(); sc.collection.objects.link(d); temp.append(d)
    bpy.ops.render.render(write_still=True)
    for ob in temp: bpy.data.objects.remove(ob, do_unlink=True)
