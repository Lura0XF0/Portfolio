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
    'chrome': mat('chrome', '#B9C2C5', 1.0, 0.18),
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
    ch.cyl(0.0042, 0.006, (xe, -0.0055, 0.0095), 3, axis='Y', segments=18, bevel=0.0005)  # thumb screw
    for k in range(9):                                                 # knurling
        a = k / 9 * math.tau
        ch.box((0.0009, 0.0055, 0.0009), (xe + math.cos(a) * 0.0042, -0.0055, 0.0095 + math.sin(a) * 0.0042), 3)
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
srv = ch.build(r, smooth_angle=0.6)

# ---- Rack: posts with square holes, 1U blanks above and below ---------------------------------
rk = B('rack', ['rack', 'hole', 'bezel'])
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
for zb in (H + 0.0005, -U - 0.0005):                                    # 1U blanks, with vent slots
    rk.box((W_BODY + 2 * W_EAR, 0.003, U - 0.001), (0, 0.0005, zb + U / 2), 2, 0.0006)
    for i in range(18):
        rk.box((0.012, 0.0008, 0.0022), (-0.17 + i * 0.02, -0.0012, zb + U / 2), 1)
rk.build(r, smooth_angle=0.6)

empty('anchor_cable', (W_BODY / 2 + 0.0075 + POST_W + 0.012, 0.02, H + 3 * U), r)
print(export('server'))
preview('server', target=(0.0, 0, H / 2), dist=0.85, elev=0.1, azim=-0.28, led=0.0022, lens=50, light=0.5)
