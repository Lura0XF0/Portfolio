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
    'legend': mat('legend', '#4C5659', 0.0, 0.6),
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

# ---- Keyboard: a low tenkeyless board, with a function row, arrows and a cable --------------------------
KY = -0.17
KX = -0.06                       # centre of the board
kb = B('keyboard', ['plastic', 'key', 'legend', 'rubber', 'steel'])
BW, BD = 0.36, 0.142
kb.box((BW, BD, 0.012), (KX, KY, TOP_Z + 0.008), 0, 0.004)                 # case
kb.box((BW - 0.008, BD - 0.008, 0.003), (KX, KY, TOP_Z + 0.0145), 3, 0.001)  # dark plate between the keys
for x in (KX - BW / 2 + 0.02, KX + BW / 2 - 0.02):                         # feet
    kb.box((0.03, 0.012, 0.004), (x, KY + BD / 2 - 0.012, TOP_Z + 0.002), 3, 0.001)
U1 = 0.0185
GAP = 0.0028
TOPZ = TOP_Z + 0.0205

def key(x, y, w, legend=True, h=U1):
    """A keycap: a skirt, a slightly smaller top and a small legend in its corner."""
    kb.box((w - GAP, h - GAP, 0.006), (x + w / 2, y, TOPZ - 0.003), 1, 0.0009)
    kb.box((w - GAP - 0.003, h - GAP - 0.003, 0.0016), (x + w / 2, y + 0.0004, TOPZ + 0.0007), 1, 0.0006)
    if legend:
        kb.box((0.0032, 0.0032, 0.0003), (x + 0.0055, y + h / 2 - 0.0062, TOPZ + 0.0016), 2)

MAIN_W = 15 * U1                     # the alphanumeric block
x0 = KX - BW / 2 + 0.008
ytop = KY + BD / 2 - 0.013
# Function row: Esc, a gap, then three groups of four.
key(x0, ytop, U1)
for g in range(3):
    for k in range(4):
        key(x0 + U1 * (1.5 + g * 4.25 + k) , ytop, U1)
# The four main rows, with their wide keys (tab, caps, shift, backspace, enter).
rows = [[1] * 13 + [2], [1.5] + [1] * 12 + [1.5], [1.75] + [1] * 11 + [2.25], [2.25] + [1] * 10 + [2.75]]
for r, widths in enumerate(rows):
    y = ytop - (r + 1.25) * U1
    x = x0
    for w in widths:
        key(x, y, w * U1)
        x += w * U1
# Bottom row: three modifiers, the space bar, three modifiers.
y = ytop - 5.25 * U1
x = x0
for w in (1.25, 1.25, 1.25, 6.25, 1.25, 1.25, 1.25, 1.25):
    key(x, y, w * U1, legend=w < 2)
    x += w * U1
# Navigation cluster and arrows, on the right.
xn = x0 + MAIN_W + 0.25 * U1
for r in range(2):
    for k in range(3):
        key(xn + k * U1, ytop - (r + 1.25) * U1, U1)
key(xn + U1, ytop - 4.25 * U1, U1)
for k in range(3):
    key(xn + k * U1, ytop - 5.25 * U1, U1)
# Indicator LEDs and the cable, out of the back.
for k in range(3):
    kb.box((0.0025, 0.0015, 0.0006), (xn + 0.006 + k * 0.012, ytop + 0.0005, TOP_Z + 0.0143), 2)
kb.cyl(0.0022, 0.25, (KX + 0.03, KY + BD / 2 + 0.125, TOP_Z + 0.004), 3, axis='Y', segments=8)
kb.build(desk_root, smooth_angle=0.6)

# ---- Mouse: a rounded shell with two buttons, a wheel, side buttons and a cable ------------------------
MX, MY0 = 0.31, KY
ms = B('mouse', ['pad', 'plastic', 'rubber', 'ceramic', 'steel', 'key'])
ms.box((0.28, 0.23, 0.003), (MX, MY0 + 0.01, TOP_Z + 0.0015), 0, 0.001)           # pad
ms.box((0.27, 0.22, 0.0004), (MX, MY0 + 0.01, TOP_Z + 0.0032), 2)                  # its stitched top
def ellipsoid(b, size, loc, mi):
    """A smooth ellipsoid (the mouse's shell); its lower half sinks into the pad, out of sight."""
    r = bmesh.ops.create_uvsphere(b.bm, u_segments=40, v_segments=20, radius=1.0,
                                  matrix=Matrix.LocRotScale(Vector(loc), None, Vector(size)))
    b._finish(r['verts'], mi, 0.0)

# The buttons are at the back (+Y, towards the screen), the palm rest towards the visitor.
ellipsoid(ms, (0.031, 0.060, 0.021), (MX, MY0, TOP_Z + 0.003), 1)
ellipsoid(ms, (0.0295, 0.030, 0.0205), (MX, MY0 + 0.028, TOP_Z + 0.0045), 5)     # button shells, a shade lighter
ms.box((0.0012, 0.034, 0.004), (MX, MY0 + 0.036, TOP_Z + 0.0215), 2)              # split between the buttons
ms.box((0.0085, 0.02, 0.006), (MX, MY0 + 0.032, TOP_Z + 0.0215), 2, 0.001)        # wheel well
ms.cyl(0.0062, 0.0062, (MX, MY0 + 0.032, TOP_Z + 0.0232), 2, axis='X', segments=20)  # wheel
for k in range(2):                                                                 # side buttons
    ms.box((0.0025, 0.014, 0.0045), (MX - 0.0295, MY0 + 0.004 + k * 0.016, TOP_Z + 0.0125), 5, 0.0009)
ms.cyl(0.0018, 0.16, (MX, MY0 + 0.14, TOP_Z + 0.0045), 2, axis='Y', segments=8)    # cable, towards the screen
# Mug: the coffee sits just above the cap (no flicker between the two surfaces).
ms.cyl(0.042, 0.095, (-0.52, 0.08, TOP_Z + 0.0475), 3, segments=48)
ms.cyl(0.037, 0.001, (-0.52, 0.08, TOP_Z + 0.0956), 2, segments=48)
ms.cyl(0.0425, 0.003, (-0.52, 0.08, TOP_Z + 0.0935), 3, segments=48)              # rounded rim
ms.box((0.012, 0.04, 0.05), (-0.565, 0.08, TOP_Z + 0.05), 3, 0.005)              # handle
ms.build(desk_root, smooth_angle=0.6)

# The tower stands on the floor, under the right of the desk, its front flush with the desk's.
empty('anchor_tower', (0.42, -0.30, 0.0), desk_root)

print(export('desk'))
preview('desk', target=(0, 0, 0.8), dist=2.2, elev=0.25, azim=-0.35, led=0.0018, lens=40, light=0.6)
preview('desk-close', target=(0.1, -0.17, 0.78), dist=0.55, elev=0.5, azim=-0.2, led=0.0018, lens=40, light=0.6)
