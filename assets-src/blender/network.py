# The internal network: a 48-port 1U switch (no brand) in a two-post rack, with a patch panel
# above, and a generic mid-tower computer (modelled once: the scene copies it). Real sizes in
# metres. Front = -Y (becomes +Z in three.js). LEDs are empties (led_*): the scene code lights them.
reset()

M = {
    'bezel': mat('bezel', '#2A3236', 0.6, 0.45),
    'plastic': mat('plastic', '#0F1314', 0.0, 0.6),
    'hole': mat('hole', '#030505', 0.0, 0.9),
    'shield': mat('shield', '#8E989C', 1.0, 0.32),
    'lens': mat('lens', '#1B2326', 0.0, 0.15),
    'rack': mat('rack', '#15191B', 0.7, 0.5),
    'label': mat('label', '#C9D1D3', 0.0, 0.7),
    'grille': mat('grille', '#353E42', 0.8, 0.4),
    'case': mat('case', '#1C2124', 0.75, 0.38),    # painted steel
    'front': mat('front', '#121618', 0.0, 0.55),   # plastic front panel
    'mesh': mat('mesh', '#262D30', 0.6, 0.5),
    'button': mat('button', '#3A4347', 0.8, 0.3),
    'rubber': mat('rubber', '#0B0D0E', 0.0, 0.85),
}
B = lambda name, keys: Builder(name, [M[k] for k in keys])

U = 0.04445
W_EAR = 0.0215
W_BODY = 0.434

net = root('network')

# ---- The switch -------------------------------------------------------------------------------------
sw = B('switch', ['bezel', 'plastic', 'hole', 'shield', 'lens', 'label', 'grille'])
H = U
sw.box((W_BODY, 0.25, H - 0.0006), (0, 0.127, H / 2), 0, 0.001)
sw.box((W_BODY - 0.004, 0.003, H - 0.004), (0, 0.0005, H / 2), 1, 0.0008)
for side in (-1, 1):
    xe = side * (W_BODY / 2 + W_EAR / 2)
    sw.box((W_EAR, 0.0045, H), (xe, -0.0012, H / 2), 0, 0.0009)
    for zs in (0.0095, H - 0.0095):
        sw.cyl(0.0035, 0.002, (xe, -0.0044, zs), 3, axis='Y', segments=16, bevel=0.0004)
# System LEDs at the left (the console port is at the back).
x0 = -W_BODY / 2 + 0.010
for i, name in enumerate(('sys', 'fan', 'psu')):
    zl = 0.031 - i * 0.0085
    sw.box((0.0030, 0.0012, 0.0022), (x0, -0.0012, zl), 4, 0.0004)
    sw.box((0.006, 0.0003, 0.0013), (x0 + 0.0065, -0.0011, zl), 5)
    empty(f'led_{name}', (x0, -0.0021, zl), net)

PORTS = []
def jack(x, z, flip):
    """An RJ45 jack; the bottom row is upside down (latch at the top), as on real switches."""
    sw.box((0.0142, 0.0016, 0.0128), (x, -0.0010, z), 3, 0.0003)
    sw.box((0.0118, 0.0030, 0.0084), (x, -0.0014, z + (0.0008 if flip else -0.0008)), 2)
    sw.box((0.0060, 0.0030, 0.0022), (x, -0.0014, z + (0.0058 if flip else -0.0058)), 2)
    zl = z - 0.0054 if flip else z + 0.0054
    empty(f'led_port_{len(PORTS):02d}', (x - 0.0048, -0.0021, zl), net)
    PORTS.append((x, z, flip))

# 48 ports: 4 groups of 12 (6 columns x 2 rows), numbered top/bottom like real switches.
for g in range(4):
    for c in range(6):
        x = -0.168 + g * 0.0885 + c * 0.0143
        jack(x, 0.0300, False)
        jack(x, 0.0146, True)
    sw.box((6 * 0.0143, 0.0003, 0.0010), (-0.168 + g * 0.0885 + 2.5 * 0.0143, -0.0011, 0.0390), 5)
# Four SFP+ uplinks.
for k in range(4):
    zs = 0.0300 if k < 2 else 0.0146
    xs = 0.188 + (k % 2) * 0.0160
    sw.box((0.0148, 0.0016, 0.0108), (xs, -0.0010, zs), 3, 0.0003)
    sw.box((0.0130, 0.0030, 0.0086), (xs, -0.0014, zs), 2)
sw.build(net, smooth_angle=0.6)

# ---- Rack: posts, a patch panel above the switch, a blank below -----------------------------------------
rk = B('rack', ['rack', 'hole', 'bezel', 'shield', 'label'])
POST_W = 0.0340
top, bottom = 6 * U, -6 * U
for side in (-1, 1):
    xp = side * (W_BODY / 2 + 0.0075 + POST_W / 2)
    rk.box((POST_W, 0.0025, top - bottom), (xp, 0.0035, (top + bottom) / 2), 0, 0.0004)
    rk.box((0.0025, 0.06, top - bottom), (side * (W_BODY / 2 + 0.0075 + POST_W), 0.033, (top + bottom) / 2), 0, 0.0004)
    z = bottom + 0.00635
    k = 0
    while z < top - 0.005:
        if not (-U - 0.001 < z < 2 * U + 0.001):
            rk.box((0.0095, 0.0006, 0.0095), (xp + side * 0.006, 0.0021, z), 1)
        z += 0.015875 if k % 3 != 2 else 0.0127
        k += 1
zp = H + 0.0005 + U / 2
rk.box((W_BODY + 2 * W_EAR, 0.003, U - 0.001), (0, 0.0005, zp), 2, 0.0006)
for k in range(24):
    xk = -0.19 + k * 0.0165 + (0.006 if k >= 12 else 0)
    rk.box((0.0130, 0.0012, 0.0118), (xk, -0.0012, zp - 0.002), 3, 0.0003)
    rk.box((0.0112, 0.0030, 0.0080), (xk, -0.0016, zp - 0.0028), 1)
    rk.box((0.0120, 0.0003, 0.0040), (xk, -0.0011, zp + 0.0105), 4)
rk.box((W_BODY + 2 * W_EAR, 0.003, U - 0.001), (0, 0.0005, -U / 2 - 0.0005), 2, 0.0006)   # blank below
for i in range(18):
    rk.box((0.012, 0.0008, 0.0022), (-0.17 + i * 0.02, -0.0012, -U / 2 - 0.0005), 1)
rk.build(net, smooth_angle=0.6)
for i, (x, z, flip) in enumerate(PORTS):
    empty(f'anchor_port_{i:02d}', (x, -0.006, z), net)

# ---- A generic mid-tower computer, a little to the side (the scene copies it) ------------------------------
TW, TH, TD = 0.205, 0.45, 0.43
tower = empty('tower', (0.9, 0, -0.6), net)
tw = B('tower_body', ['case', 'front', 'mesh', 'button', 'hole', 'lens', 'rubber', 'shield'])
tw.box((TW, TD, TH - 0.012), (0, TD / 2, TH / 2 + 0.006), 0, 0.004)                 # steel case
tw.box((TW + 0.002, 0.018, TH - 0.004), (0, -0.002, TH / 2 + 0.006), 1, 0.006)       # front panel
tw.box((TW - 0.036, 0.004, TH - 0.12), (0, -0.0115, TH / 2 - 0.02), 2, 0.002)       # mesh intake
row = 0
z = 0.06
while z < TH - 0.10:                                                               # mesh holes
    x = -TW / 2 + 0.03 + (0.006 if row % 2 else 0)
    while x < TW / 2 - 0.028:
        tw.box((0.0066, 0.0016, 0.0066), (x, -0.0136, z), 4)
        x += 0.012
    z += 0.012
    row += 1
# Top of the front: power button (LED ring), reset, two USB-A, a USB-C, audio jacks, disk LED.
zt = TH - 0.035
tw.cyl(0.0085, 0.004, (0, -0.012, zt), 3, axis='Y', segments=32, bevel=0.0012)
tw.cyl(0.0098, 0.0015, (0, -0.0105, zt), 5, axis='Y', segments=32)
empty('led_tower_power', (0, -0.0145, zt), tower)
tw.cyl(0.0028, 0.003, (0.035, -0.012, zt), 3, axis='Y', segments=16, bevel=0.0005)
for k, x in enumerate((-0.060, -0.042)):
    tw.box((0.0130, 0.003, 0.0055), (x, -0.012, zt), 4, 0.0004)
    tw.box((0.0100, 0.0016, 0.0014), (x, -0.0128, zt + 0.0006), 7)
tw.box((0.0090, 0.003, 0.0034), (-0.024, -0.012, zt), 4, 0.0012)                     # USB-C
for x in (0.055, 0.067):
    tw.cyl(0.0024, 0.003, (x, -0.012, zt), 4, axis='Y', segments=16)
tw.box((0.0030, 0.0012, 0.0016), (0.083, -0.0118, zt), 5)
empty('led_tower_disk', (0.083, -0.0128, zt), tower)
for x in (-TW / 2 + 0.03, TW / 2 - 0.03):                                           # feet
    for y in (0.04, TD - 0.04):
        tw.box((0.03, 0.05, 0.008), (x, y, 0.004), 6, 0.003)
# Side vent near the top-back (the visible side).
for k in range(12):
    tw.box((0.0016, 0.006, 0.09), (TW / 2 + 0.0004, TD - 0.06 - k * 0.009, TH - 0.12), 4)
body = tw.build(tower, smooth_angle=0.6)
empty('anchor_tower_lan', (0.03, TD + 0.002, 0.16), tower)   # the network port at the back

print(export('network'))
preview('network', target=(0.0, 0, H / 2), dist=0.7, elev=0.12, azim=-0.3, led=0.0018, lens=50, light=0.5)
preview('network-tower', target=(0.9, -0.6, 0.25), dist=1.3, elev=0.2, azim=-0.5, led=0.0018, lens=50, light=0.5)
