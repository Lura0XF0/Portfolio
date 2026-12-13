# A 2U rack server seen from the front: 12 hot-swap 3.5" drive caddies (3 rows x 4), rack ears
# with controls, mounted between two rack posts with 1U blanks above and below. Real sizes in metres.
# Front = -Y (becomes +Z in three.js). LEDs are empties (led_*): the scene code lights them.
reset()

M = {
    'bezel': mat('bezel', '#262D30', 0.65, 0.42),
    'plastic': mat('plastic', '#101416', 0.0, 0.62),
    'grille': mat('grille', '#3A4347', 0.8, 0.38),
    'hole': mat('hole', '#030505', 0.0, 0.9),
    'handle': mat('handle', '#5E686C', 0.85, 0.5),
    'latch': mat('latch', '#D9822B', 0.0, 0.45),   # hot-swap touch points are orange
    'lens': mat('lens', '#1B2326', 0.0, 0.15),
    'rack': mat('rack', '#15191B', 0.7, 0.5),
    'label': mat('label', '#C9D1D3', 0.0, 0.7),
    'chrome': mat('chrome', '#B9C2C5', 1.0, 0.4),
}
B = lambda name, keys: Builder(name, [M[k] for k in keys])

U = 0.04445
W_EAR = 0.0215
W_BODY = 0.434
H = 2 * U

r = root('server')

# ---- One drive caddy (modelled once, instanced 12 times) --------------------------------------
CW, CH = 0.1035, 0.0262
c = B('caddy', ['plastic', 'grille', 'hole', 'handle', 'latch', 'lens', 'label'])
c.box((CW, 0.006, CH), (0, 0.003, 0), 0, 0.0006)                      # front frame
c.box((0.0105, 0.0012, CH - 0.004), (-CW / 2 + 0.0072, -0.0004, 0), 0, 0.0004)   # LED column
for z in (0.0055, -0.0035):                                           # two light pipes
    c.box((0.0034, 0.0012, 0.0022), (-CW / 2 + 0.0072, -0.0012, z), 5, 0.0003)
gx0, gx1, gz = -0.036, 0.016, 0.0095
c.box((gx1 - gx0 + 0.004, 0.0016, 2 * gz + 0.004), ((gx0 + gx1) / 2, -0.0006, 0), 1, 0.0004)  # grille plate
row = 0
z = -gz + 0.0016
while z <= gz - 0.0012:
    x = gx0 + 0.0016 + (0.0017 if row % 2 else 0)
    while x <= gx1 - 0.0012:
        c.hexagon(0.00135, 0.0006, (x, -0.0015, z), 2)
        x += 0.0034
    z += 0.00295
    row += 1
c.box((0.031, 0.0035, 0.0195), (0.0345, -0.0016, 0), 3, 0.0012)       # lever handle
c.box((0.022, 0.001, 0.009), (0.032, -0.0036, 0), 2, 0.0003)          # finger recess
c.box((0.0055, 0.0028, 0.0125), (0.0478, -0.0022, 0), 4, 0.0007)      # release latch
c.box((0.0075, 0.0004, 0.0048), (-0.040 + 0.012, -0.0003, -0.0105), 6)  # pull-out label tag
caddy = c.build(r, smooth_angle=0.6)
caddy.location = (0, 0, -1)   # the prototype sits out of the way; instances go in the bays

leds = []
bay = 0
for rr in range(3):
    for cc in range(4):
        x = -W_BODY / 2 + 0.0055 + CW / 2 + cc * (CW + 0.0015)
        zc = 0.0048 + CH / 2 + (2 - rr) * (CH + 0.0011)
        instance(caddy, f'caddy_{bay:02d}', (x, -0.0005, zc), r)
        empty(f'led_act_{bay:02d}', (x - CW / 2 + 0.0072, -0.0021, zc + 0.0055), r)
        empty(f'led_flt_{bay:02d}', (x - CW / 2 + 0.0072, -0.0021, zc - 0.0035), r)
        bay += 1
caddy.hide_render = True
bpy.data.objects.remove(caddy, do_unlink=True)
OURS.remove(caddy)

# ---- Chassis: bezel around the bays, body, ears with controls ---------------------------------
ch = B('chassis', ['bezel', 'plastic', 'hole', 'chrome', 'lens', 'label', 'latch'])
ch.box((W_BODY, 0.70, H - 0.0006), (0, 0.352, H / 2), 0, 0.001)       # body (sides visible at an angle)
ch.box((W_BODY, 0.004, 0.0046), (0, 0.001, 0.0023), 0, 0.0006)        # bottom lip
ch.box((W_BODY, 0.004, 0.0036), (0, 0.001, H - 0.0018), 0, 0.0006)    # top lip
for side in (-1, 1):
    xe = side * (W_BODY / 2 + W_EAR / 2)
    ch.box((W_EAR, 0.0045, H), (xe, -0.0012, H / 2), 0, 0.0009)        # ear
    ch.box((0.003, 0.70, H), (side * (W_BODY / 2 - 0.0015), 0.352, H / 2), 0, 0.0004)
    ch.cyl(0.0042, 0.006, (xe, -0.0055, 0.0095), 0, axis='Y', segments=18, bevel=0.0005)  # thumb screw
    for k in range(9):                                                 # knurling
        a = k / 9 * math.tau
        ch.box((0.0009, 0.0055, 0.0009), (xe + math.cos(a) * 0.0042, -0.0055, 0.0095 + math.sin(a) * 0.0042), 0)
    ch.box((0.011, 0.009, 0.004), (xe, -0.0075, H - 0.0105), 0, 0.0015)    # pull handle
    ch.box((0.008, 0.002, 0.0015), (xe, -0.0121, H - 0.0105), 1)
# left ear: four status LEDs with tiny icons
xl = -(W_BODY / 2 + W_EAR / 2)
for i, name in enumerate(('health', 'nic', 'temp', 'psu')):
    zl = 0.058 - i * 0.0075
    ch.box((0.0032, 0.0012, 0.0032), (xl - 0.0035, -0.0040, zl), 4, 0.0004)
    ch.box((0.0045, 0.0004, 0.0016), (xl + 0.0035, -0.0036, zl), 5)
    empty(f'led_{name}', (xl - 0.0035, -0.0049, zl), r)
# right ear: power button with ring, ID button, USB port
xr = W_BODY / 2 + W_EAR / 2
ch.cyl(0.0048, 0.0016, (xr, -0.0040, 0.060), 4, axis='Y', segments=28, bevel=0.0003)
ch.cyl(0.0034, 0.0028, (xr, -0.0046, 0.060), 0, axis='Y', segments=28, bevel=0.0004)
empty('led_power', (xr, -0.0050, 0.060), r)
ch.cyl(0.0026, 0.0024, (xr, -0.0044, 0.048), 4, axis='Y', segments=20, bevel=0.0003)
empty('led_uid', (xr, -0.0058, 0.048), r)
ch.box((0.0125, 0.0012, 0.0050), (xr, -0.0040, 0.036), 2, 0.0003)    # USB opening
ch.box((0.0098, 0.0008, 0.0012), (xr, -0.0046, 0.0364), 6)            # USB tongue
ch.box((0.034, 0.0006, 0.0034), (W_BODY / 2 - 0.03, -0.0012, H - 0.0018), 5)   # asset tag on the top lip
srv = ch.build(r, smooth_angle=0.6)

# ---- Rack: posts with square holes, 1U blanks above and below ---------------------------------
rk = B('rack', ['rack', 'hole', 'bezel'])  # bezel doubles as the screw metal
POST_W = 0.0340
top, bottom = H + 9 * U, -8 * U
for side in (-1, 1):
    xp = side * (W_BODY / 2 + 0.0075 + POST_W / 2)
    rk.box((POST_W, 0.0025, top - bottom), (xp, 0.0035, (top + bottom) / 2), 0, 0.0004)
    rk.box((0.0025, 0.06, top - bottom), (side * (W_BODY / 2 + 0.0075 + POST_W), 0.033, (top + bottom) / 2), 0, 0.0004)
    z = bottom + 0.00635
    k = 0
    while z < top - 0.005:
        if not (-0.001 < z < H + 0.001):                               # ears hide the holes behind them
            rk.box((0.0095, 0.0006, 0.0095), (xp + side * 0.006, 0.0021, z), 1)
        z += 0.015875 if k % 3 != 2 else 0.0127
        k += 1
for zb in (H + 0.0005, -U - 0.0005):                                    # 1U blanks: two rows of fine vents, screws
    rk.box((W_BODY + 2 * W_EAR, 0.003, U - 0.001), (0, 0.0005, zb + U / 2), 2, 0.0006)
    for row in (-0.0045, 0.0045):
        for i in range(34):
            rk.box((0.0068, 0.0008, 0.0016), (-0.175 + i * 0.0106 + (0.0053 if row > 0 else 0), -0.0012, zb + U / 2 + row), 1)
    for side in (-1, 1):
        rk.cyl(0.0034, 0.0018, (side * (W_BODY / 2 + W_EAR / 2), -0.0016, zb + U / 2), 2, axis='Y', segments=6)
rk.build(r, smooth_angle=0.6)

# ---- Top of the rack: a brush panel, a 24-port patch panel and a 24-port switch, then a blank ----------
M['shield'] = mat('shield', '#8E989C', 1.0, 0.32)
M['rubber'] = mat('rubber', '#0A0C0D', 0.0, 0.85)
tor = B('top_of_rack', ['bezel', 'plastic', 'hole', 'shield', 'label', 'lens', 'rubber'])
FULL = W_BODY + 2 * W_EAR

def screws(b, zc, mi=3):
    """Two rack screws (hex heads) holding a 1U front panel to the posts."""
    for side in (-1, 1):
        b.cyl(0.0034, 0.0018, (side * (W_BODY / 2 + W_EAR / 2), -0.0016, zc), mi, axis='Y', segments=6)

# Brush panel (7U): two rows of black bristles let the cables through.
z7 = 7 * U + U / 2  # the servers above the hero fill the rack up to 7U
tor.box((FULL, 0.003, U - 0.001), (0, 0.0005, z7), 0, 0.0006)
tor.box((W_BODY - 0.03, 0.002, 0.014), (0, -0.0008, z7), 6)
for k in range(60):
    tor.box((0.0012, 0.0016, 0.006), (-0.195 + k * 0.0066, -0.0018, z7 + (0.0035 if k % 2 else -0.0035)), 6)
screws(tor, z7)
# Patch panel (8U): 24 keystone jacks in two groups, with white number strips.
z8 = 8 * U + U / 2
tor.box((FULL, 0.003, U - 0.001), (0, 0.0005, z8), 0, 0.0006)
PP = []
for k in range(24):
    xk = -0.19 + k * 0.0158 + (0.008 if k >= 12 else 0)
    tor.box((0.0128, 0.0012, 0.0116), (xk, -0.0012, z8 - 0.003), 1)
    tor.box((0.0110, 0.0030, 0.0078), (xk, -0.0016, z8 - 0.0036), 2)
    tor.box((0.0118, 0.0003, 0.0038), (xk, -0.0011, z8 + 0.0102), 4)
    PP.append((xk, z8 - 0.003))
screws(tor, z8)
# Switch (9U): 24 RJ45 ports in pairs, 4 SFP+ cages, a console port and system LEDs.
z9 = 9 * U
tor.box((W_BODY, 0.25, U - 0.0006), (0, 0.127, z9 + U / 2), 0, 0.001)
tor.box((W_BODY - 0.004, 0.003, U - 0.004), (0, 0.0005, z9 + U / 2), 1, 0.0008)
for side in (-1, 1):
    tor.box((W_EAR, 0.0045, U), (side * (W_BODY / 2 + W_EAR / 2), -0.0012, z9 + U / 2), 0, 0.0009)
screws(tor, z9 + U / 2)
SW = []
for k in range(24):
    x = -0.14 + (k // 2) * 0.0158 + (k // 12) * 0.008
    zp = z9 + (0.0300 if k % 2 == 0 else 0.0146)
    tor.box((0.0142, 0.0016, 0.0128), (x, -0.0010, zp), 3)
    tor.box((0.0118, 0.0030, 0.0084), (x, -0.0014, zp + (-0.0008 if k % 2 == 0 else 0.0008)), 2)
    SW.append((x, zp))
    empty(f'led_sw_{k:02d}', (x - 0.0048, -0.0021, zp + (0.0054 if k % 2 == 0 else -0.0054)), r)
for k in range(4):
    xs = 0.135 + (k % 2) * 0.016
    zs = z9 + (0.0300 if k < 2 else 0.0146)
    tor.box((0.0148, 0.0016, 0.0108), (xs, -0.0010, zs), 3)
    tor.box((0.0130, 0.0030, 0.0086), (xs, -0.0014, zs), 2)
for i in range(3):
    zl = z9 + 0.031 - i * 0.0085
    tor.box((0.0030, 0.0012, 0.0022), (-0.195, -0.0012, zl), 5, 0.0004)
    empty(f'led_tor_{i}', (-0.195, -0.0021, zl), r)
tor.box((0.0142, 0.0016, 0.0128), (-0.175, -0.0010, z9 + 0.022), 3)   # console
tor.box((0.0118, 0.0030, 0.0084), (-0.175, -0.0014, z9 + 0.0214), 2)
# A blank (10U) and one more at the very bottom (-8U).
for zb in (10 * U, -8 * U):
    tor.box((FULL, 0.003, U - 0.001), (0, 0.0005, zb + U / 2), 2, 0.0006)
    for i in range(18):
        tor.box((0.012, 0.0008, 0.0022), (-0.17 + i * 0.02, -0.0012, zb + U / 2), 1)
    screws(tor, zb + U / 2)
tor.build(r, smooth_angle=0.6)
# The first 12 jacks are patched to the switch just above; the others go down the right cable manager.
for k in range(24):
    empty(f'anchor_pp_{k:02d}', (PP[k][0], -0.004, PP[k][1]), r)
for k in range(12):
    empty(f'anchor_sw_{k:02d}', (SW[k][0], -0.004, SW[k][1]), r)

# ---- Vertical cable managers beside the posts: a channel with a finger every U -----------------------
mg = B('manager', ['plastic', 'hole'])   # black plastic, like real cable managers
for side in (-1, 1):
    xm = side * (W_BODY / 2 + 0.0075 + POST_W + 0.045)
    mg.box((0.07, 0.004, top - bottom), (xm, 0.06, (top + bottom) / 2), 0, 0.001)          # back plate
    for sx in (-1, 1):
        mg.box((0.004, 0.06, top - bottom), (xm + sx * 0.033, 0.03, (top + bottom) / 2), 0, 0.001)  # sides
    z = bottom + U / 2
    while z < top:
        for sx in (-1, 1):
            mg.box((0.014, 0.004, 0.022), (xm + sx * 0.024, -0.001, z), 0)          # fingers
        z += U
mg.build(r, smooth_angle=0.6)

empty('anchor_cable', (W_BODY / 2 + 0.0075 + POST_W + 0.0675, 0.02, H + 3 * U), r)   # the fibre rises in the manager
print(export('server'))
preview('server', target=(0.0, 0, H / 2), dist=0.85, elev=0.1, azim=-0.28, led=0.0022, lens=50, light=0.5)
preview('server-top', target=(0.05, 0, 8.5 * U), dist=0.75, elev=0.05, azim=-0.25, led=0.0022, lens=50, light=0.5)
