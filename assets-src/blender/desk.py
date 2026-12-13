# The workstation: a desk with a steel frame, a 27-inch monitor on its stand, a keyboard, a mouse
# on its pad and a mug. The tower (from network.glb) stands under the desk, on the right: its place
# is the empty `anchor_tower`. The screen's picture is drawn by the scene on `anchor_screen`.
# Real sizes in metres. Front = -Y (becomes +Z in three.js).
reset()

M = {
    'wood': mat('wood', '#2E2A27', 0.0, 0.55),
    'steel': mat('steel', '#1E2326', 0.85, 0.35),
    'plastic': mat('plastic', '#111516', 0.0, 0.5),
    'glass': mat('glass', '#030405', 0.0, 0.08),
    'key': mat('key', '#1A1F21', 0.0, 0.62),
    'legend': mat('legend', '#8C979A', 0.0, 0.6),
    'pad': mat('pad', '#0D1011', 0.0, 0.95),
    'ceramic': mat('ceramic', '#C9CFCC', 0.0, 0.35),
    'rubber': mat('rubber', '#0A0C0D', 0.0, 0.85),
}
B = lambda name, keys: Builder(name, [M[k] for k in keys])

TOP_Z = 0.765
desk_root = root('desk')

# ---- Desk -------------------------------------------------------------------------------------------
dk = B('desk_frame', ['wood', 'steel', 'rubber'])
dk.box((1.40, 0.70, 0.03), (0, 0, TOP_Z - 0.015), 0, 0.003)
for x in (-0.66, 0.66):
    for y in (-0.30, 0.30):
        dk.box((0.05, 0.05, 0.70), (x, y, 0.035 + 0.35), 1, 0.004)
    dk.box((0.05, 0.66, 0.05), (x, 0, TOP_Z - 0.055), 1, 0.004)    # under the top
    dk.box((0.06, 0.70, 0.03), (x, 0, 0.015), 1, 0.004)            # feet
    for y in (-0.33, 0.33):
        dk.box((0.05, 0.03, 0.01), (x, y, 0.005), 2, 0.002)
dk.box((1.27, 0.04, 0.05), (0, 0.30, TOP_Z - 0.055), 1, 0.004)     # back rail
dk.box((1.27, 0.03, 0.03), (0, 0.30, 0.25), 1, 0.003)              # low back bar
dk.build(desk_root, smooth_angle=0.6)

# ---- Monitor ----------------------------------------------------------------------------------------
SW, SH = 0.597, 0.336           # 27-inch 16:9 picture
MY = 0.13                        # depth of the panel on the desk
MZ = TOP_Z + 0.115 + 0.19        # centre of the panel
mo = B('monitor', ['plastic', 'glass', 'steel', 'rubber'])
mo.box((SW + 0.016, 0.012, SH + 0.032), (0, MY, MZ - 0.006), 0, 0.002)          # thin front frame
mo.box((SW, 0.002, SH), (0, MY - 0.0065, MZ), 1)                                 # the glass
mo.box((SW + 0.006, 0.03, SH + 0.02), (0, MY + 0.018, MZ - 0.004), 0, 0.006)    # back shell
mo.box((0.30, 0.03, 0.20), (0, MY + 0.045, MZ - 0.03), 0, 0.01)                  # electronics bulge
mo.box((0.06, 0.03, 0.26), (0, MY + 0.075, TOP_Z + 0.145), 2, 0.008)             # neck
mo.box((0.07, 0.04, 0.03), (0, MY + 0.065, MZ - 0.03), 2, 0.006)                 # hinge
mo.box((0.26, 0.20, 0.012), (0, MY + 0.04, TOP_Z + 0.006), 2, 0.005)             # base plate
mo.box((0.004, 0.003, 0.0015), (SW / 2 - 0.03, MY - 0.0064, MZ - SH / 2 - 0.009), 0)
mo.build(desk_root, smooth_angle=0.6)
empty('anchor_screen', (0, MY - 0.0078, MZ), desk_root)
empty('led_monitor', (SW / 2 - 0.03, MY - 0.0076, MZ - SH / 2 - 0.009), desk_root)

# ---- Keyboard: a low tenkeyless board -----------------------------------------------------------------
KY = -0.17
kb = B('keyboard', ['plastic', 'key', 'legend'])
kb.box((0.36, 0.13, 0.014), (-0.06, KY, TOP_Z + 0.007), 0, 0.004)
U1 = 0.019
ROW_W, GAP = 0.332, 0.003
x_left = -0.06 - ROW_W / 2
for r, (n, shift) in enumerate([(15, 0.0), (14, 0.0095), (13, 0.014), (12, 0.019)]):
    y = KY + 0.045 - r * U1
    w = (ROW_W - shift - (n - 1) * GAP) / n
    for k in range(n):
        ww = w + (shift if k == 0 else 0)          # the first key of a row is wider (tab, caps, shift)
        x = x_left + k * (w + GAP) + (0 if k == 0 else shift)
        kb.box((ww, U1 - 0.003, 0.007), (x + ww / 2, y, TOP_Z + 0.0175), 1, 0.0012)
y = KY + 0.045 - 4 * U1
for x0, w in ((-0.06 - 0.165, 0.028), (-0.06 - 0.134, 0.028), (-0.06 - 0.103, 0.028), (-0.06 - 0.070, 0.13), (-0.06 + 0.063, 0.028), (-0.06 + 0.094, 0.028), (-0.06 + 0.125, 0.028)):
    kb.box((w, U1 - 0.003, 0.007), (x0 + w / 2, y, TOP_Z + 0.0175), 1, 0.0012)
kb.build(desk_root, smooth_angle=0.6)

# ---- Mouse, pad, mug ----------------------------------------------------------------------------------
ms = B('mouse', ['pad', 'plastic', 'rubber', 'ceramic', 'steel'])
ms.box((0.28, 0.23, 0.003), (0.31, KY + 0.01, TOP_Z + 0.0015), 0, 0.001)
ms.box((0.062, 0.112, 0.026), (0.31, KY, TOP_Z + 0.016), 1, 0.012)
ms.box((0.008, 0.02, 0.006), (0.31, KY - 0.03, TOP_Z + 0.029), 2, 0.002)       # wheel
ms.cyl(0.042, 0.095, (-0.52, 0.08, TOP_Z + 0.0475), 3, segments=32, bevel=0.002)  # mug
ms.cyl(0.036, 0.004, (-0.52, 0.08, TOP_Z + 0.093), 2, segments=32)              # coffee
ms.box((0.012, 0.04, 0.05), (-0.565, 0.08, TOP_Z + 0.05), 3, 0.005)             # handle
ms.build(desk_root, smooth_angle=0.6)

# The tower stands on the floor, under the right of the desk, its front flush with the desk's.
empty('anchor_tower', (0.42, -0.30, 0.0), desk_root)

print(export('desk'))
preview('desk', target=(0, 0, 0.8), dist=2.2, elev=0.25, azim=-0.35, led=0.0018, lens=40, light=0.6)
