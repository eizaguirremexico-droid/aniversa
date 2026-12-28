"""Modela y renderiza en Blender (Cycles) las piezas 3D de la app.

Uso:  python art/render.py <salida> [nombre ...]
Requiere el módulo `bpy` (pip install bpy). Sin nombres, renderiza todo.
"""
import math, random, sys
import bpy
import bmesh
from mathutils import Vector

OUT = sys.argv[1]
ONLY = sys.argv[2:]

# Paleta de src/theme.ts
INK, PAPER = '#1D1128', '#FFF7EC'
LILAC, LILAC_DEEP = '#CDBBFF', '#5235C9'
CORAL, LIME, HONEY = '#FF6A45', '#B8F070', '#FFD470'
GREEN, PEACH = '#3FB984', '#FFB48A'


def lin(hexc):
    """sRGB hex → RGBA lineal."""
    h = hexc.lstrip('#')
    out = []
    for i in (0, 2, 4):
        c = int(h[i:i + 2], 16) / 255
        out.append(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4)
    return (*out, 1.0)


def reset(res=(720, 720), samples=128):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    sc.cycles.samples = samples
    sc.cycles.use_denoising = True
    sc.render.resolution_x, sc.render.resolution_y = res
    sc.render.film_transparent = True
    sc.render.image_settings.file_format = 'PNG'
    sc.render.image_settings.color_mode = 'RGBA'
    sc.view_settings.view_transform = 'Standard'
    w = bpy.data.worlds.new('w')
    w.use_nodes = True
    sc.world = w
    return sc


def world(sc, top='#FFFFFF', bottom='#B9B4C8', strength=1.0):
    """Cielo de estudio: degradado vertical para que el metal tenga algo que reflejar."""
    nt = sc.world.node_tree
    nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputWorld')
    bg = nt.nodes.new('ShaderNodeBackground')
    bg.inputs['Strength'].default_value = strength
    geo = nt.nodes.new('ShaderNodeNewGeometry')
    sep = nt.nodes.new('ShaderNodeSeparateXYZ')
    ramp = nt.nodes.new('ShaderNodeValToRGB')
    ramp.color_ramp.elements[0].position = 0.35
    ramp.color_ramp.elements[0].color = lin(bottom)
    ramp.color_ramp.elements[1].position = 0.75
    ramp.color_ramp.elements[1].color = lin(top)
    add = nt.nodes.new('ShaderNodeMath'); add.operation = 'MULTIPLY_ADD'
    add.inputs[1].default_value = 0.5; add.inputs[2].default_value = 0.5
    nt.links.new(geo.outputs['Incoming'], sep.inputs[0])
    nt.links.new(sep.outputs['Z'], add.inputs[0])
    nt.links.new(add.outputs[0], ramp.inputs['Fac'])
    nt.links.new(ramp.outputs['Color'], bg.inputs['Color'])
    nt.links.new(bg.outputs[0], out.inputs['Surface'])


def mat(name, col, rough=0.32, metal=0.0, coat=0.25, trans=0.0, ior=1.45, alpha=1.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = lin(col)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    b.inputs['IOR'].default_value = ior
    for k, v in (('Coat Weight', coat), ('Transmission Weight', trans), ('Alpha', alpha)):
        if k in b.inputs:
            b.inputs[k].default_value = v
    return m


def foil_mat(name, col, k=14.0):
    """Aluminio con grabado de rombos; periodo 2/k para que el mosaico empalme."""
    m = mat(name, col, rough=0.42, metal=1.0, coat=0.0)
    nt = m.node_tree
    b = nt.nodes['Principled BSDF']
    tc = nt.nodes.new('ShaderNodeTexCoord')
    sep = nt.nodes.new('ShaderNodeSeparateXYZ')
    nt.links.new(tc.outputs['Object'], sep.inputs[0])

    def wave(op):
        a = nt.nodes.new('ShaderNodeMath'); a.operation = op
        nt.links.new(sep.outputs['X'], a.inputs[0]); nt.links.new(sep.outputs['Y'], a.inputs[1])
        s = nt.nodes.new('ShaderNodeMath'); s.operation = 'MULTIPLY'; s.inputs[1].default_value = math.pi * k
        nt.links.new(a.outputs[0], s.inputs[0])
        f = nt.nodes.new('ShaderNodeMath'); f.operation = 'SINE'
        nt.links.new(s.outputs[0], f.inputs[0])
        return f
    mul = nt.nodes.new('ShaderNodeMath'); mul.operation = 'MULTIPLY'
    nt.links.new(wave('ADD').outputs[0], mul.inputs[0]); nt.links.new(wave('SUBTRACT').outputs[0], mul.inputs[1])
    bump = nt.nodes.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value = 0.12
    bump.inputs['Distance'].default_value = 0.01
    nt.links.new(mul.outputs[0], bump.inputs['Height'])
    nt.links.new(bump.outputs['Normal'], b.inputs['Normal'])
    return m


def glass_mat():
    """Plástico transparente del blíster: deja pasar la sombra para no oscurecer la pastilla."""
    m = bpy.data.materials.new('glass')
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (1, 1, 1, 1)
    b.inputs['Roughness'].default_value = 0.03
    b.inputs['IOR'].default_value = 1.4
    b.inputs['Transmission Weight'].default_value = 1.0
    out = nt.nodes['Material Output']
    lp = nt.nodes.new('ShaderNodeLightPath')
    tr = nt.nodes.new('ShaderNodeBsdfTransparent')
    mix = nt.nodes.new('ShaderNodeMixShader')
    nt.links.new(lp.outputs['Is Shadow Ray'], mix.inputs['Fac'])
    nt.links.new(b.outputs[0], mix.inputs[1]); nt.links.new(tr.outputs[0], mix.inputs[2])
    nt.links.new(mix.outputs[0], out.inputs['Surface'])
    return m


def finish(ob, m, subsurf=2):
    for p in ob.data.polygons:
        p.use_smooth = True
    if subsurf:
        ob.modifiers.new('s', 'SUBSURF').levels = subsurf
        ob.modifiers['s'].render_levels = subsurf
    ob.data.materials.append(m)
    return ob


def lathe(name, profile, m, steps=48, subsurf=2):
    """Sólido de revolución alrededor de Z a partir de un perfil [(radio, z), ...]."""
    bm = bmesh.new()
    rings = []
    for r, z in profile:
        if r < 1e-6:
            rings.append([bm.verts.new((0, 0, z))])
        else:
            rings.append([bm.verts.new((r * math.cos(2 * math.pi * i / steps), r * math.sin(2 * math.pi * i / steps), z)) for i in range(steps)])
    for a, b in zip(rings, rings[1:]):
        for i in range(steps):
            j = (i + 1) % steps
            if len(a) == 1 and len(b) == 1:
                continue
            if len(a) == 1:
                bm.faces.new((a[0], b[i], b[j]))
            elif len(b) == 1:
                bm.faces.new((a[i], b[0], a[j]))
            else:
                bm.faces.new((a[i], b[i], b[j], a[j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    return finish(ob, m, subsurf)


def sphere(name, m, loc=(0, 0, 0), scale=(1, 1, 1), subsurf=1):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=24, location=loc)
    ob = bpy.context.object; ob.name = name; ob.scale = scale
    return finish(ob, m, subsurf)


def box(name, m, size, loc=(0, 0, 0), rot=(0, 0, 0), bevel=0.1):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot)
    ob = bpy.context.object; ob.name = name; ob.scale = size
    bpy.ops.object.transform_apply(scale=True)
    bv = ob.modifiers.new('b', 'BEVEL'); bv.width = bevel; bv.segments = 6
    return finish(ob, m, 0)


def arc(a0, a1, r, cx=0.0, cz=0.0, n=8):
    return [(cx + r * math.cos(a0 + (a1 - a0) * i / n), cz + r * math.sin(a0 + (a1 - a0) * i / n)) for i in range(n + 1)]


def sun(sc, rot=(0.7, 0.0, 0.7), strength=1.9, angle=0.3):
    bpy.ops.object.light_add(type='SUN', rotation=rot)
    l = bpy.context.object.data; l.energy = strength; l.angle = angle


def area(loc, size, energy, target=(0, 0, 0), col=(1, 1, 1)):
    bpy.ops.object.light_add(type='AREA', location=loc)
    ob = bpy.context.object
    ob.data.size = size; ob.data.energy = energy; ob.data.color = col
    ob.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()


def camera(sc, loc, target=(0, 0, 0), lens=70, ortho=None):
    bpy.ops.object.camera_add(location=loc)
    cam = bpy.context.object
    cam.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    if ortho:
        cam.data.type = 'ORTHO'; cam.data.ortho_scale = ortho
    else:
        cam.data.lens = lens
    sc.camera = cam


def studio(sc):
    world(sc, strength=0.9)
    area((-3.5, -4, 5), 5, 900)
    area((4.5, -2, 2.5), 4, 260, col=(1.0, 0.92, 0.98))
    area((0, 4, 3), 4, 380)


def save(sc, name):
    sc.render.filepath = f'{OUT}/{name}.png'
    bpy.ops.render.render(write_still=True)


# ───────────────────────── piezas ─────────────────────────

def tablet(m, loc=(0, 0, 0), r=0.5):
    """Pastilla redonda biconvexa."""
    prof = [(0, 0.2 * r / 0.5)] + [(r * math.sin(t), 0.08 + 0.12 * math.cos(t)) for t in [0.35, 0.7, 1.05, 1.35]]
    prof = [(p[0], p[1] * r / 0.5) for p in prof[1:]]
    prof = [(0, 0.2 * r / 0.5)] + prof + [(r, 0.0)] + [(p[0], -p[1]) for p in reversed(prof)] + [(0, -0.2 * r / 0.5)]
    ob = lathe('tablet', prof, m)
    ob.location = loc
    return ob


def cavity(pill, glass, loc, popped=False, dark=None, foil=None, seed=0):
    """Una celda del blíster: pastilla bajo su cúpula, o cúpula aplastada si ya se sacó."""
    x, y = loc
    if not popped:
        tablet(pill, (x, y, 0.2))
        dome = sphere('dome', glass, (x, y, 0.0), (0.7, 0.7, 0.5))
        lathe('rim', [(0.7, 0.0), (0.76, 0.03), (0.82, 0.0)], glass, subsurf=1).location = (x, y, 0.0)
    else:
        rnd = random.Random(seed)
        lathe('hole', [(0, 0.004), (0.62, 0.004)], dark, subsurf=0).location = (x, y, 0)
        dome = sphere('dome', glass, (x, y, 0.0), (0.7, 0.7, 0.2))
        lathe('rim', [(0.7, 0.0), (0.76, 0.03), (0.82, 0.0)], glass, subsurf=1).location = (x, y, 0.0)
        tex = bpy.data.textures.new('crush', 'CLOUDS'); tex.noise_scale = 0.35
        d = dome.modifiers.new('d', 'DISPLACE'); d.texture = tex; d.strength = 0.5
    return dome


def tile(name, kind, band=False):
    """Mosaico cuadrado visto desde arriba; se repite sin costuras."""
    sc = reset((256, 256), 160)
    sc.render.film_transparent = False
    world(sc, top='#FFFFFF', bottom='#7C8196', strength=0.75)
    sun(sc)
    foil = foil_mat('foil', PEACH if band else '#DADDE6')
    bpy.ops.mesh.primitive_plane_add(size=12)
    bpy.context.object.data.materials.append(foil)
    glass = glass_mat()
    if kind == 'pill':
        cavity(mat('p', '#F4F3F6', rough=0.5, coat=0.05), glass, (0, 0))
    elif kind == 'placebo':
        cavity(mat('p', GREEN, rough=0.4, coat=0.2), glass, (0, 0))
    elif kind == 'hole':
        cavity(None, glass, (0, 0), True, mat('dark', '#565C72', rough=0.9, coat=0), foil_mat('f2', '#DADDE6'), seed=3)
    camera(sc, (0, 0, 10), ortho=2.0)
    save(sc, name)


def capsule(m1, m2, length=2.3, r=0.44):
    """Cápsula de dos colores. Los puntos intermedios mantienen recto el cilindro al suavizar."""
    h = length / 2 - r
    side = [(r, h * f) for f in (1.0, 0.75, 0.5, 0.25, 0.06, 0.03)]
    cap = [(r * math.cos(t), h + r * math.sin(t)) for t in [1.3, 1.0, 0.7, 0.4, 0.15]]
    top = [(0, h + r)] + cap + side + [(r * 0.9, 0.02), (0, 0.02)]
    r2 = r * 0.96
    bot = [(0, -h - r2)] + [(r2 * math.cos(t), -h - r2 * math.sin(t)) for t in [1.3, 1.0, 0.7, 0.4, 0.15]] + [(r2, -h * f) for f in (1.0, 0.75, 0.5, 0.25, 0.06, 0.03)] + [(r2 * 0.9, -0.02), (0, -0.02)]
    a = lathe('capA', top, m1, subsurf=1)
    b = lathe('capB', list(reversed(bot)), m2, subsurf=1)
    e = bpy.data.objects.new('capsule', None); bpy.context.scene.collection.objects.link(e)
    a.parent = e; b.parent = e
    return e


def render_capsule(name, c1, c2, rot=(0.25, 0.75, 0.0), res=512):
    sc = reset((res, res)); studio(sc)
    e = capsule(mat('a', c1, rough=0.18, coat=0.6), mat('b', c2, rough=0.18, coat=0.6))
    e.rotation_euler = rot
    camera(sc, (0, -5.2, 0.6), lens=85)
    save(sc, name)


def render_bell():
    sc = reset(); studio(sc)
    gold = mat('gold', '#FFC531', rough=0.22, coat=0.5)
    ink = mat('ink', INK, rough=0.3)
    prof = [(0, 1.0), (0.22, 0.98), (0.42, 0.82), (0.52, 0.5), (0.58, 0.1), (0.7, -0.22), (0.92, -0.42), (1.0, -0.5), (0.96, -0.56), (0.6, -0.56), (0, -0.56)]
    e = bpy.data.objects.new('bell', None); sc.collection.objects.link(e)
    for ob in (lathe('body', prof, gold), sphere('knob', gold, (0, 0, 1.08), (0.16, 0.16, 0.16)), sphere('clap', ink, (0, 0, -0.66), (0.24, 0.24, 0.24))):
        ob.parent = e
    e.rotation_euler = (0.1, 0.42, 0.0)
    camera(sc, (0, -6.4, 0.9), target=(0, 0, 0.15), lens=85)
    save(sc, 'bell')


def render_clock():
    sc = reset(); studio(sc)
    body = mat('body', LILAC_DEEP, rough=0.25, coat=0.5)
    face = mat('face', PAPER, rough=0.5, coat=0)
    ink = mat('ink', INK, rough=0.3)
    gold = mat('gold', '#FFC531', rough=0.22, coat=0.5)
    e = bpy.data.objects.new('clock', None); sc.collection.objects.link(e)
    parts = []
    b = lathe('body', [(0, 0.3), (0.85, 0.3), (1.0, 0.2), (1.0, -0.2), (0.85, -0.3), (0, -0.3)], body)
    b.rotation_euler = (math.pi / 2, 0, 0); parts.append(b)
    f = lathe('face', [(0, 0.02), (0.8, 0.02), (0.8, -0.02), (0, -0.02)], face, subsurf=0)
    f.rotation_euler = (math.pi / 2, 0, 0); f.location = (0, -0.31, 0); parts.append(f)
    parts.append(box('h', ink, (0.11, 0.06, 0.5), (0, -0.36, 0.2), bevel=0.04))
    parts.append(box('m', ink, (0.11, 0.06, 0.62), (0.2, -0.36, -0.12), rot=(0, math.radians(120), 0), bevel=0.04))
    parts.append(sphere('pin', gold, (0, -0.38, 0), (0.1, 0.06, 0.1)))
    for sx in (-1, 1):
        parts.append(sphere('bell', gold, (sx * 0.62, 0, 0.92), (0.34, 0.3, 0.3)))
        parts.append(sphere('foot', ink, (sx * 0.6, 0, -0.98), (0.16, 0.16, 0.16)))
    parts.append(sphere('ham', ink, (0, 0, 1.12), (0.12, 0.12, 0.12)))
    for p in parts:
        p.parent = e
    e.rotation_euler = (0.12, 0.0, -0.38)
    camera(sc, (0, -6.8, 0.9), target=(0, 0, 0.05), lens=85)
    save(sc, 'clock')


def render_check():
    sc = reset(); studio(sc)
    coin = lathe('coin', [(0, 0.22), (0.92, 0.22), (1.05, 0.12), (1.05, -0.12), (0.92, -0.22), (0, -0.22)], mat('ink', INK, rough=0.25, coat=0.6))
    coin.rotation_euler = (math.pi / 2, 0, 0)
    white = mat('w', PAPER, rough=0.3, coat=0.4)
    a = box('a', white, (0.26, 0.22, 0.62), (-0.36, -0.3, -0.16), rot=(0, math.radians(-45), 0), bevel=0.1)
    b = box('b', white, (0.26, 0.22, 1.16), (0.18, -0.3, 0.04), rot=(0, math.radians(40), 0), bevel=0.1)
    e = bpy.data.objects.new('check', None); sc.collection.objects.link(e)
    for p in (coin, a, b):
        p.parent = e
    e.rotation_euler = (0.1, 0.0, 0.42)
    camera(sc, (0, -6.6, 0.8), lens=85)
    save(sc, 'check')


def render_moon():
    sc = reset(); studio(sc)
    cream = mat('m', PAPER, rough=0.35, coat=0.3)
    moon = sphere('moon', cream, (0, 0, 0), (1, 0.42, 1), subsurf=2)
    cut = sphere('cut', cream, (0.52, 0, 0.3), (0.9, 1.2, 0.9))
    bo = moon.modifiers.new('bool', 'BOOLEAN'); bo.object = cut; bo.operation = 'DIFFERENCE'
    cut.hide_render = True; cut.hide_viewport = True
    for loc, s in (((0.78, -0.1, 0.62), 0.16), ((0.42, -0.1, 0.02), 0.1)):
        sphere('star', mat('s', '#FFFFFF', rough=0.2, coat=0.6), loc, (s, s, s))
    moon.rotation_euler = (0, 0.25, -0.3)
    camera(sc, (0, -6.4, 0.6), lens=85)
    save(sc, 'moon')


def blister_pack(sc, popped=9, floating=True):
    """Blíster completo en perspectiva, con varias pastillas ya sacadas."""
    foil = foil_mat('foil', '#DADDE6', k=7.0)
    plate = box('plate', foil, (14.6, 8.6, 0.12), (0, 0, -0.06), bevel=0.5)
    band = box('band', foil_mat('band', PEACH, k=7.0), (14.0, 1.9, 0.02), (0, -3.0, 0.011), bevel=0.3)
    glass = glass_mat()
    white = mat('p', '#F4F3F6', rough=0.5, coat=0.05)
    green = mat('g', GREEN, rough=0.4, coat=0.2)
    dark = mat('dark', '#565C72', rough=0.9, coat=0)
    for r in range(4):
        for cidx in range(7):
            i = r * 7 + cidx
            x, y = (cidx - 3) * 2.0, (1.5 - r) * 2.0
            cavity(green if r == 3 else white, glass, (x, y), popped=i < popped, dark=dark, foil=foil, seed=i)
    if floating:
        t = tablet(white, ((popped % 7 - 3) * 2.0 + 0.3, (1.5 - popped // 7) * 2.0 - 0.2, 2.3), r=0.5)
        t.rotation_euler = (0.5, 0.35, 0.2)


def render_hero():
    sc = reset((900, 740), 64)
    world(sc, top='#FFFFFF', bottom='#8E93A8', strength=0.7)
    area((-9, -8, 14), 12, 7000)
    area((10, 2, 8), 8, 700, col=(1.0, 0.9, 0.97))
    blister_pack(sc)
    root = bpy.data.objects.new('root', None); sc.collection.objects.link(root)
    for ob in list(sc.collection.objects):
        if ob is not root and ob.type == 'MESH':
            ob.parent = root
    root.rotation_euler = (0.0, 0.0, 0.3)
    camera(sc, (5.5, -22, 19), target=(0, 0.3, 0.6), lens=46)
    save(sc, 'hero-blister')


def render_icon():
    sc = reset((1024, 1024), 64); studio(sc)
    sc.render.film_transparent = False
    world(sc, top=LILAC, bottom=LILAC, strength=1.0)
    bpy.ops.mesh.primitive_plane_add(size=40, location=(0, 3, 0), rotation=(math.pi / 2, 0, 0))
    bpy.context.object.data.materials.append(mat('bg', LILAC, rough=0.9, coat=0))
    e = capsule(mat('a', CORAL, rough=0.18, coat=0.6), mat('b', PAPER, rough=0.18, coat=0.6), length=3.0, r=0.62)
    e.rotation_euler = (0.22, 0.78, 0.0)
    camera(sc, (0, -7.4, 0.0), lens=85)
    save(sc, 'icon')
    sc.render.film_transparent = True
    for ob in list(bpy.data.objects):
        if ob.type == 'MESH' and len(ob.data.polygons) == 1:
            ob.hide_render = True
    world(sc, strength=0.9)
    bpy.context.scene.camera.location = (0, -10.5, 0)
    save(sc, 'icon-fg')


JOBS = {
    'tile-pill': lambda: tile('tile-pill', 'pill'),
    'tile-placebo': lambda: tile('tile-placebo', 'placebo'),
    'tile-hole': lambda: tile('tile-hole', 'hole'),
    'tile-flat': lambda: tile('tile-flat', 'flat'),
    'tile-band-placebo': lambda: tile('tile-band-placebo', 'placebo', True),
    'tile-band-hole': lambda: tile('tile-band-hole', 'hole', True),
    'bell': render_bell,
    'clock': render_clock,
    'check': render_check,
    'moon': render_moon,
    'capsule-coral': lambda: render_capsule('capsule-coral', CORAL, PAPER),
    'capsule-lilac': lambda: render_capsule('capsule-lilac', LILAC_DEEP, LILAC, rot=(-0.2, -0.5, 0.0)),
    'capsule-green': lambda: render_capsule('capsule-green', GREEN, INK, rot=(0.3, 1.35, 0.0)),
    'hero-blister': render_hero,
    'icon': render_icon,
}

for name in (ONLY or JOBS):
    JOBS[name]()
    print('OK', name)
