# A generic 1U firewall appliance seen from the front (no brand): status LEDs, console and USB,
# eight RJ45 ports (two blocks of four, with link/activity LEDs), two SFP+ cages, a vent grille.
# Mounted between rack posts, with a 1U blank above and a 1U patch panel below. Real sizes in
# metres. Front = -Y (becomes +Z in three.js). LEDs are empties (led_*): the scene code lights them.
reset()

M = {
    'bezel': mat('bezel', '#22292C', 0.6, 0.45),
    'plastic': mat('plastic', '#0F1314', 0.0, 0.6),
    'grille': mat('grille', '#353E42', 0.8, 0.4),
    'hole': mat('hole', '#030505', 0.0, 0.9),
    'shield': mat('shield', '#8E989C', 1.0, 0.32),   # tin-plated port shields
    'lens': mat('lens', '#1B2326', 0.0, 0.15),
    'rack': mat('rack', '#15191B', 0.7, 0.5),
    'label': mat('label', '#C9D1D3', 0.0, 0.7),
    'plug': mat('plug', '#B9C4C8', 0.0, 0.35),       # clear-ish RJ45 plugs
    'boot': mat('boot', '#2E5E8C', 0.0, 0.55),       # blue strain-relief boots
    'sfp': mat('sfp', '#A7B0B4', 1.0, 0.28),
}
B = lambda name, keys: Builder(name, [M[k] for k in keys])

U = 0.04445
W_EAR = 0.0215
W_BODY = 0.434
H = U

r = root('firewall')

# ---- Chassis ------------------------------------------------------------------------------------
ch = B('chassis', ['bezel', 'plastic', 'hole', 'shield', 'lens', 'label', 'grille'])
ch.box((W_BODY, 0.32, H - 0.0006), (0, 0.162, H / 2), 0, 0.001)          # body
ch.box((W_BODY - 0.004, 0.003, H - 0.004), (0, 0.0005, H / 2), 1, 0.0008)  # front plate (dark)
for side in (-1, 1):
    xe = side * (W_BODY / 2 + W_EAR / 2)
    ch.box((W_EAR, 0.0045, H), (xe, -0.0012, H / 2), 0, 0.0009)          # ear
    for zs in (0.0095, H - 0.0095):                                     # rack screws
        ch.cyl(0.0035, 0.002, (xe, -0.0044, zs), 3, axis='Y', segments=16, bevel=0.0004)
        ch.box((0.0042, 0.0006, 0.0009), (xe, -0.0055, zs), 2)

# Status LEDs (system, alarm, HA) with their labels, at the left of the front plate.
x0 = -W_BODY / 2 + 0.016
for i, name in enumerate(('sys', 'alarm', 'ha')):
    zl = 0.031 - i * 0.0085
    ch.box((0.0034, 0.0012, 0.0024), (x0, -0.0012, zl), 4, 0.0004)
    ch.box((0.0085, 0.0003, 0.0014), (x0 + 0.0085, -0.0011, zl), 5)
    empty(f'led_{name}', (x0, -0.0021, zl), r)
# Power button.
ch.cyl(0.0036, 0.0022, (x0 + 0.030, -0.0016, 0.0222), 0, axis='Y', segments=24, bevel=0.0004)
ch.cyl(0.0042, 0.0008, (x0 + 0.030, -0.0007, 0.0222), 4, axis='Y', segments=24)
empty('led_power', (x0 + 0.030, -0.0029, 0.0222), r)

def rj45(b, x, z):
    """One RJ45 jack: shield frame, dark opening, latch notch; LEDs in the two top corners."""
    b.box((0.0142, 0.0016, 0.0128), (x, -0.0010, z), 3, 0.0003)         # shield
    b.box((0.0118, 0.0030, 0.0084), (x, -0.0014, z - 0.0008), 2)        # opening
    b.box((0.0060, 0.0030, 0.0022), (x, -0.0014, z - 0.0058), 2)        # latch notch
    empty(f'led_link_{len(PORTS):02d}', (x - 0.0048, -0.0021, z + 0.0054), r)
    empty(f'led_act_{len(PORTS):02d}', (x + 0.0048, -0.0021, z + 0.0054), r)
    PORTS.append((x, z))

PORTS = []
# Console (RJ45) and USB, then the two blocks of four data ports.
xc = x0 + 0.052
rj45(ch, xc, 0.0222)
PORTS.pop()                                                             # the console is not a data port
ch.box((0.0076, 0.0003, 0.0016), (xc, -0.0011, 0.0345), 5)
ch.box((0.0125, 0.0012, 0.0052), (xc + 0.020, -0.0012, 0.0222), 2, 0.0003)   # USB
ch.box((0.0098, 0.0008, 0.0012), (xc + 0.020, -0.0018, 0.0225), 3)
for block in range(2):
    for k in range(4):
        rj45(ch, -0.060 + block * 0.072 + k * 0.0158, 0.0222)
    ch.box((0.060, 0.0003, 0.0014), (-0.060 + block * 0.072 + 0.0237, -0.0011, 0.0355), 5)  # port labels strip
# Two SFP+ cages.
for k in range(2):
    xs = 0.105 + k * 0.0175
    ch.box((0.0150, 0.0016, 0.0112), (xs, -0.0010, 0.0222), 3, 0.0003)
    ch.box((0.0132, 0.0030, 0.0090), (xs, -0.0014, 0.0222), 2)
    empty(f'led_sfp_{k}', (xs, -0.0021, 0.0300), r)
# Vent grille at the right.
xv0, xv1 = 0.138, W_BODY / 2 - 0.010
row = 0
z = 0.010
while z <= H - 0.010:
    x = xv0 + (0.0017 if row % 2 else 0)
    while x <= xv1:
        ch.hexagon(0.00135, 0.0006, (x, -0.0013, z), 6)
        x += 0.0034
    z += 0.00295
    row += 1
fw = ch.build(r, smooth_angle=0.6)

# ---- Plugs in some ports: WAN (1), LAN (2, 3), DMZ (5); a module in the first SFP+ cage ------------
pl = B('plugs', ['plug', 'boot', 'sfp', 'hole'])
for i in (0, 1, 2, 4):
    x, z = PORTS[i]
    pl.box((0.0114, 0.022, 0.0080), (x, -0.008, z - 0.0008), 0, 0.0006)  # plug body
    pl.box((0.0100, 0.026, 0.0090), (x, -0.030, z - 0.0006), 1, 0.0020)  # boot
    pl.cyl(0.0030, 0.030, (x, -0.055, z - 0.0006), 1, axis='Y', segments=14)   # cable start
    empty(f'anchor_port_{i}', (x, -0.070, z - 0.0006), r)
pl.box((0.0128, 0.040, 0.0085), (0.105, -0.018, 0.0222), 2, 0.0006)     # SFP+ module
pl.box((0.0050, 0.012, 0.0018), (0.105, -0.042, 0.0256), 1, 0.0006)     # pull tab
pl.build(r, smooth_angle=0.6)

# ---- Rack: posts, a 1U blank above, a patch panel below -------------------------------------------
rk = B('rack', ['rack', 'hole', 'bezel', 'shield', 'label'])
POST_W = 0.0340
top, bottom = H + 7 * U, -7 * U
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
rk.box((W_BODY + 2 * W_EAR, 0.003, U - 0.001), (0, 0.0005, H + 0.0005 + U / 2), 2, 0.0006)   # blank
for i in range(18):
    rk.box((0.012, 0.0008, 0.0022), (-0.17 + i * 0.02, -0.0012, H + 0.0005 + U / 2), 1)
# Patch panel: 24 keystone jacks with label strips.
zp = -U / 2 - 0.0005
rk.box((W_BODY + 2 * W_EAR, 0.003, U - 0.001), (0, 0.0005, zp), 2, 0.0006)
for k in range(24):
    xk = -0.19 + k * 0.0165 + (0.006 if k >= 12 else 0)
    rk.box((0.0130, 0.0012, 0.0118), (xk, -0.0012, zp - 0.002), 3, 0.0003)
    rk.box((0.0112, 0.0030, 0.0080), (xk, -0.0016, zp - 0.0028), 1)
    rk.box((0.0120, 0.0003, 0.0040), (xk, -0.0011, zp + 0.0105), 4)
rk.build(r, smooth_angle=0.6)

empty('anchor_holo', (0, 0.0, H + 2 * U), r)
print(export('firewall'))
preview('firewall', target=(0.0, 0, H / 2), dist=0.62, elev=0.12, azim=-0.3, led=0.0018, lens=50, light=0.5)
