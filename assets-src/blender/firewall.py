# The racks of a company's server room: three 42U racks side by side. The middle one carries the
# network: at eye height the firewall (a generic 1U appliance with a burnt-orange band and a small
# status screen), above it the switch (24 ports in three blocks, four SFP cages, a field of port
# LEDs at the left) and two patch panels; below, the operator's box on a shelf, servers, storage,
# a KVM drawer and the UPSs. Each kind of unit is modelled once and instanced. Real sizes in
# metres; the firewall's front bottom edge is the origin. Front = -Y (becomes +Z in three.js).
# LEDs the scene code animates are empties (led_*); the others glow through emissive materials.
reset()

M = {
    'bezel': mat('bezel', '#22292C', 0.6, 0.45),
    'plastic': mat('plastic', '#0F1314', 0.0, 0.6),
    'grille': mat('grille', '#353E42', 0.8, 0.45),
    'hole': mat('hole', '#030505', 0.0, 0.9),
    'shield': mat('shield', '#8E989C', 1.0, 0.5),
    'lens': mat('lens', '#1B2326', 0.0, 0.15),
    'rack': mat('rack', '#15191B', 0.7, 0.5),
    'panel': mat('panel', '#1E2427', 0.5, 0.55),
    'label': mat('label', '#7E878A', 0.0, 0.8),
    'sfp': mat('sfp', '#A7B0B4', 0.8, 0.55),
    'accent': mat('accent', '#B3541E', 0.35, 0.42),   # the firewall's band: no server looks like this
    'lcd': mat('lcd', '#0A1416', 0.0, 0.08),
    'brush': mat('brush', '#0B0D0E', 0.0, 0.95),
    'silver': mat('silver', '#7D868A', 0.75, 0.45),   # the switch's port surrounds, like the photo
    'white': mat('white', '#A3A8A5', 0.0, 0.7),
    'handle': mat('handle', '#5E686C', 0.85, 0.5),
    'latch': mat('latch', '#C9772A', 0.0, 0.45),
    'ledg': mat('led_green', '#2BD67B', 0.0, 0.4, '#2BD67B', 2.0),
    'ledb': mat('led_blue', '#3F8DFF', 0.0, 0.4, '#3F8DFF', 1.6),
    'gold': mat('gold', '#C9A24E', 1.0, 0.35),        # the contacts inside the ports
    'module': mat('module', '#B4BCBF', 0.9, 0.4),     # an optical module in an SFP cage
    'tab': mat('tab', '#2F64B8', 0.0, 0.5),           # its pull tab
}
class Lean(Builder):
    """No bevel on the small parts (it would multiply the vertices for nothing seen at this distance)."""
    def box(self, size, loc, mi=0, bevel=0.0):
        super().box(size, loc, mi, bevel if min(size) > 0.003 and max(size) > 0.03 else 0.0)
    def cyl(self, radius, depth, loc, mi=0, axis='Z', segments=24, bevel=0.0):
        super().cyl(radius, depth, loc, mi, axis, min(segments, 12), 0.0)
    def rbox(self, size, loc, mi, r, segments=3):
        """A box with rounded corners seen from the front, however small (keys, frames): only its four
        edges along the depth are rounded, so it costs a few vertices."""
        Builder.box(self, size, loc, mi, r, segments, True)
    def rcyl(self, radius, depth, loc, mi, segments=20, bevel=0.0):
        """A round part facing the front, smooth enough to read as round up close (LEDs, buttons)."""
        Builder.cyl(self, radius, depth, loc, mi, 'Y', segments, 0.0)

B = lambda name, keys: Lean(name, [M[k] for k in keys])

U = 0.04445
H = U
H2 = 2 * U
W_EAR = 0.0215
W_BODY = 0.434
FULL = W_BODY + 2 * W_EAR
POST_W = 0.034
RACK_W = 0.60
RACK_D = 1.0
RACK_PITCH = 0.62

r = root('firewall')

def ears(b, h, mi=0):
    """Rack ears with their screws (one per U)."""
    for side in (-1, 1):
        xe = side * (W_BODY / 2 + W_EAR / 2)
        b.box((W_EAR, 0.0045, h - 0.0006), (xe, -0.0012, h / 2), mi, 0.0008)
        for zs in ([0.0095, h - 0.0095] if h > U * 1.5 else [h / 2]):
            b.cyl(0.0033, 0.002, (xe, -0.0044, zs), mi, axis='Y', segments=12, bevel=0.0003)
            if hasattr(b, 'cross'): b.cross(xe, -0.0054, zs)

def vents(b, x0, x1, z0, z1, mi, step=0.0034):
    """Rows of short slots (lighter than a honeycomb, the same look from a metre away)."""
    row = 0; z = z0
    while z <= z1:
        x = x0 + (step if row % 2 else 0)
        while x + step * 1.5 <= x1:
            b.box((step * 1.5, 0.0006, step * 0.45), (x + step * 0.75, -0.0013, z), mi)
            x += step * 2
        z += step; row += 1

def pins(b, x, z, mi, down=False):
    """The eight gold contacts at the top of a port's opening (at the bottom when it is upside down)."""
    # One strip: at the distance the camera comes, the eight contacts read as a single golden comb.
    b.box((0.0078, 0.0004, 0.0022), (x, -0.0031, z + (-0.0012 if down else 0.0012)), mi)

def rj45(b, x, z, frame_mi, hole_mi, gold_mi=None, rounded=False):
    if rounded: b.rbox((0.0142, 0.0016, 0.0128), (x, -0.0010, z), frame_mi, 0.0006, 2)  # the firewall's, seen up close
    else: b.box((0.0142, 0.0016, 0.0128), (x, -0.0010, z), frame_mi, 0.0003)
    b.box((0.0118, 0.0030, 0.0084), (x, -0.0014, z - 0.0008), hole_mi)
    b.box((0.0060, 0.0030, 0.0022), (x, -0.0014, z - 0.0058), hole_mi)
    if gold_mi is not None: pins(b, x, z - 0.0008 + 0.0022, gold_mi)

def sfp_module(b, x, z, mod_mi, tab_mi, hole_mi):
    """An optical module pushed into its cage: its metal body, the two fibre holes, the pull tab folded down."""
    b.box((0.0128, 0.0050, 0.0086), (x, -0.0040, z), mod_mi, 0.0004)
    for dx in (-0.0032, 0.0032): b.box((0.0042, 0.0006, 0.0042), (x + dx, -0.0066, z + 0.0004), hole_mi)
    b.box((0.0118, 0.0010, 0.0030), (x, -0.0068, z - 0.0040), tab_mi, 0.0003)
    b.box((0.0090, 0.0060, 0.0010), (x, -0.0096, z - 0.0052), tab_mi, 0.0003)

# ---- Firewall (1U): orange band with the status screen, console, 8 ports (WAN framed), 2 SFP+ ------------------
fwb = B('fw', ['bezel', 'plastic', 'hole', 'shield', 'lens', 'label', 'grille', 'accent', 'lcd', 'gold', 'module', 'tab', 'brush'])
fwb.box((W_BODY, 0.32, H - 0.0006), (0, 0.162, H / 2), 0, 0.001)
fwb.box((W_BODY - 0.004, 0.003, H - 0.004), (0, 0.0005, H / 2), 1, 0.0008)
ears(fwb, H)
BAND = 0.118
# Up close, nothing should read as a bare box: rounded band, bezel, keys and lenses, and small parts
# (screws, a reset pinhole, key marks, rings) that break the big flat surfaces.
fwb.cross = lambda x, y, z, s=0.0026: [fwb.box(d, (x, y, z), 2) for d in ((s, 0.0006, s * 0.22), (s * 0.22, 0.0006, s))]
fwb.rbox((BAND, 0.0012, H - 0.006), (-W_BODY / 2 + 0.003 + BAND / 2, -0.0012, H / 2), 7, 0.0022, 3)
LX = -W_BODY / 2 + 0.091
fwb.rbox((0.053, 0.0012, 0.0200), (LX, -0.0020, H / 2 + 0.002), 1, 0.0024, 3)    # the screen's bezel
fwb.rbox((0.0470, 0.0006, 0.0150), (LX, -0.0025, H / 2 + 0.002), 2, 0.0012, 2)   # a dark well around the glass
fwb.box((0.045, 0.0008, 0.0135), (LX, -0.0026, H / 2 + 0.002), 8)
empty('anchor_lcd', (LX, -0.0031, H / 2 + 0.002), r)
# The screen's four keys, under it: rounded caps in a recess, each with its small mark.
fwb.rbox((0.0450, 0.0006, 0.0056), (LX, -0.0016, 0.0072), 2, 0.0024, 3)
for i, dx in enumerate((-0.0165, -0.0055, 0.0055, 0.0165)):
    fwb.rbox((0.0088, 0.0022, 0.0040), (LX + dx, -0.0022, 0.0072), 1, 0.0016, 3)
    if i == 3: fwb.rcyl(0.0007, 0.0004, (LX + dx, -0.0034, 0.0072), 5, 8)          # OK: a dot
    else: fwb.box((0.0026 if i != 1 else 0.0008, 0.0004, 0.0008 if i != 1 else 0.0026), (LX + dx, -0.0034, 0.0072), 5)
fwb.box((0.0008, 0.0014, H - 0.006), (-W_BODY / 2 + 0.003 + BAND + 0.0004, -0.0012, H / 2), 1)
# Two screws hold the band.
for zs in (0.0062, H - 0.0062):
    fwb.rcyl(0.0019, 0.0010, (-W_BODY / 2 + 0.0085, -0.0020, zs), 3, 12)
    fwb.cross(-W_BODY / 2 + 0.0085, -0.0026, zs, 0.0020)
# Top and bottom lips of the front (the cover's edge), a touch darker.
for zl in (0.0012, H - 0.0012): fwb.box((W_BODY - 0.004, 0.0014, 0.0012), (0, -0.0010, zl), 6)
x0 = -W_BODY / 2 + 0.016
for i, name in enumerate(('sys', 'alarm', 'ha')):
    zl = 0.031 - i * 0.0085
    fwb.rcyl(0.0024, 0.0006, (x0, -0.0021, zl), 1, 16)                              # the lens's ring (in front of the band's face)
    fwb.rcyl(0.0016, 0.0016, (x0, -0.0017, zl), 4, 16)                              # the round lens
    fwb.rbox((0.0085, 0.0003, 0.0014), (x0 + 0.0085, -0.0019, zl), 5, 0.0005, 2)
    empty(f'led_{name}', (x0, -0.0021, zl), r)
# The power button: a metal ring and a stepped cap (its light in the middle), and under it a reset pinhole.
fwb.rcyl(0.0050, 0.0008, (x0 + 0.026, -0.0021, 0.0222), 3, 24)
fwb.rcyl(0.0036, 0.0016, (x0 + 0.026, -0.0026, 0.0222), 0, 24)
fwb.rcyl(0.0029, 0.0006, (x0 + 0.026, -0.0036, 0.0222), 0, 24)                  # its stepped face, the light in the middle
empty('led_power', (x0 + 0.026, -0.0039, 0.0222), r)
fwb.rcyl(0.0016, 0.0006, (x0 + 0.026, -0.0021, 0.0090), 3, 12)
fwb.rcyl(0.0008, 0.0006, (x0 + 0.026, -0.0022, 0.0090), 2, 8)
PORTS = []
xc = -W_BODY / 2 + BAND + 0.014
rj45(fwb, xc, 0.0222, 3, 2, 9, True)
fwb.box((0.0125, 0.0012, 0.0052), (xc + 0.019, -0.0012, 0.0222), 2, 0.0003)
fwb.box((0.0108, 0.0006, 0.0018), (xc + 0.019, -0.0019, 0.0230), 3)              # the USB port's tongue
for block in range(2):
    for k in range(4):
        x = -0.052 + block * 0.072 + k * 0.0158
        rj45(fwb, x, 0.0222, 3, 2, 9, True)
        fwb.box((0.0020, 0.0003, 0.0012), (x, -0.0011, 0.0118), 5)                 # the port's number mark
        empty(f'led_link_{len(PORTS):02d}', (x - 0.0048, -0.0021, 0.0276), r)
        empty(f'led_act_{len(PORTS):02d}', (x + 0.0048, -0.0021, 0.0276), r)
        PORTS.append((x, 0.0222))
    fwb.box((0.060, 0.0003, 0.0014), (-0.052 + block * 0.072 + 0.0237, -0.0011, 0.0355), 5)
wx, wz = PORTS[0]
for dx, dz, sx, sz in ((0, 0.0075, 0.0170, 0.0012), (0, -0.0075, 0.0170, 0.0012), (-0.0079, 0, 0.0012, 0.0162), (0.0079, 0, 0.0012, 0.0162)):
    fwb.box((sx, 0.0010, sz), (wx + dx, -0.0011, wz + dz), 7)
for k in range(2):
    xs = 0.105 + k * 0.0175
    fwb.rbox((0.0150, 0.0016, 0.0112), (xs, -0.0010, 0.0222), 3, 0.0006, 2)
    fwb.box((0.0132, 0.0030, 0.0090), (xs, -0.0014, 0.0222), 2)
    empty(f'led_sfp_{k}', (xs, -0.0021, 0.0300), r)
    if k == 0: sfp_module(fwb, xs, 0.0222, 10, 11, 2)                                # one fibre uplink in place
    else: fwb.box((0.0122, 0.0040, 0.0080), (xs, -0.0030, 0.0222), 12, 0.0006)     # a dust plug in the other
# The vent area, framed.
for zl in (0.0075, H - 0.0075): fwb.box((W_BODY / 2 - 0.012 - 0.142, 0.0010, 0.0008), ((0.142 + W_BODY / 2 - 0.012) / 2, -0.0013, zl), 6)
vents(fwb, 0.145, W_BODY / 2 - 0.012, 0.010, H - 0.010, 6)
for zs in (0.0080, H - 0.0080):
    fwb.rcyl(0.0019, 0.0010, (W_BODY / 2 - 0.0060, -0.0012, zs), 3, 12)
    fwb.cross(W_BODY / 2 - 0.0060, -0.0018, zs, 0.0020)
fwb.build(r, smooth_angle=0.6)
for i in (0, 1, 2, 4):
    x, z = PORTS[i]
    empty(f'anchor_port_{i}', (x, -0.004, z - 0.0006), r)

# ---- Switch (1U), after the photo: port LEDs at the left, 24 ports in 3 blocks of 2x4, 4 SFP -------------------
SW_Z = 5 * U
sw = B('switch', ['bezel', 'plastic', 'hole', 'silver', 'label', 'lens', 'sfp', 'gold', 'module', 'tab', 'ledg', 'grille'])
sw.box((W_BODY, 0.30, H - 0.0006), (0, 0.152, H / 2), 0, 0.001)
sw.box((W_BODY - 0.006, 0.003, H - 0.005), (0, 0.0005, H / 2), 1, 0.0008)
ears(sw, H)
for row in range(2):
    for k in range(12):
        lx = -W_BODY / 2 + 0.024 + k * 0.0048; lz = 0.026 - row * 0.008
        sw.box((0.0022, 0.0010, 0.0022), (lx, -0.0012, lz), 5, 0.0002)
        empty(f'led_port_{row + 2 * k:02d}', (lx, -0.0019, SW_Z + lz), r)
for i, name in enumerate(('pwr', 'sys')):
    sw.box((0.0022, 0.0010, 0.0022), (-W_BODY / 2 + 0.012, -0.0012, 0.026 - i * 0.008), 5, 0.0002)
    empty(f'led_sw_{name}', (-W_BODY / 2 + 0.012, -0.0019, SW_Z + 0.026 - i * 0.008), r)
sw.box((0.058, 0.0003, 0.0010), (-W_BODY / 2 + 0.050, -0.0011, 0.0335), 4)
sw.box((0.058, 0.0003, 0.0010), (-W_BODY / 2 + 0.050, -0.0011, 0.0105), 4)
# A thin silver frame around the LED field, as on the photo.
fx0, fx1, fz0, fz1 = -W_BODY / 2 + 0.007, -W_BODY / 2 + 0.081, 0.0145, 0.0295
for zf in (fz0, fz1): sw.box((fx1 - fx0, 0.0008, 0.0007), ((fx0 + fx1) / 2, -0.0012, zf), 3)
for xf in (fx0, fx1): sw.box((0.0007, 0.0008, fz1 - fz0), (xf, -0.0012, (fz0 + fz1) / 2), 3)
sw.box((0.0007, 0.0008, fz1 - fz0), (-W_BODY / 2 + 0.018, -0.0012, (fz0 + fz1) / 2), 3)
sw.cyl(0.0018, 0.002, (-W_BODY / 2 + 0.090, -0.0013, 0.033), 2, axis='Y', segments=10)    # reset
sw.box((0.0050, 0.0016, 0.0030), (-W_BODY / 2 + 0.090, -0.0014, 0.0120), 1, 0.0004)       # LED mode key
# The console port (RJ45) and a USB port, between the LED field and the first block.
rj45(sw, -0.1035, H / 2 + 0.003, 3, 2, 7)
sw.box((0.0125, 0.0012, 0.0052), (-0.1035, -0.0012, 0.0085), 2, 0.0003)
sw.box((0.0108, 0.0006, 0.0018), (-0.1035, -0.0019, 0.0093), 3)
# Ventilation slots at the right end, past the SFP cages.
for i in range(5): sw.box((0.0012, 0.0008, 0.028), (W_BODY / 2 - 0.0125 + i * 0.0022 - 0.0044, -0.0012, H / 2), 2)
SW_PORTS = []
for block in range(3):
    bx = -0.083 + block * 0.0715
    sw.box((0.0665, 0.0016, 0.0330), (bx + 0.0237, -0.0008, H / 2), 3, 0.0004)              # silver block frame
    for k in range(4):
        for zm in (0.0412, 0.0032): sw.box((0.0022, 0.0003, 0.0011), (bx + k * 0.0158, -0.0010, zm), 4)   # port number marks
        for row in (0, 1):
            x = bx + k * 0.0158; z = H / 2 + (0.0076 if row == 0 else -0.0076)
            flip = 1 if row == 1 else -1
            sw.box((0.0130, 0.0026, 0.0092), (x, -0.0016, z - flip * 0.0006 * -1), 2)
            sw.box((0.0056, 0.0026, 0.0020), (x, -0.0016, z + flip * 0.0054), 2)
            pins(sw, x, z + flip * 0.0006 + (-0.0034 if flip > 0 else 0.0034) + (0.0012 if flip > 0 else -0.0012), 7, down=flip > 0)
            SW_PORTS.append((block * 8 + k * 2 + row, x, z))
for k in range(4):
    xs = 0.140 + k * 0.0168
    sw.box((0.0150, 0.0016, 0.0112), (xs, -0.0010, H / 2), 6, 0.0003)
    sw.box((0.0132, 0.0030, 0.0090), (xs, -0.0014, H / 2), 2)
    sw.box((0.0022, 0.0008, 0.0016), (xs - 0.004, -0.0012, H / 2 + 0.0078), 10 if k < 2 else 5)   # its link LED
    sw.box((0.0022, 0.0008, 0.0016), (xs + 0.004, -0.0012, H / 2 + 0.0078), 5)
    if k < 2: sfp_module(sw, xs, H / 2, 8, 9, 2)                                       # two fibre uplinks
sw.build(r, smooth_angle=0.6).location = (0, 0, SW_Z)
for n, x, z in SW_PORTS:
    empty(f'anchor_sw_{n:02d}', (x, -0.004, SW_Z + z), r)

# ---- Patch panel (1U): 24 keystones in two groups, a label strip above each ----------------------------------
pp = B('patch', ['bezel', 'plastic', 'hole', 'shield', 'label'])
pp.box((FULL, 0.003, H - 0.001), (0, 0.0005, H / 2), 0, 0.0006)
pp.box((W_BODY, 0.09, H - 0.004), (0, 0.047, H / 2), 1)
PP = []
for k in range(24):
    x = -0.19 + k * 0.0165 + (0.006 if k >= 12 else 0)
    pp.box((0.0130, 0.0012, 0.0118), (x, -0.0012, H / 2 - 0.003), 3, 0.0003)
    pp.box((0.0112, 0.0030, 0.0080), (x, -0.0016, H / 2 - 0.0038), 2)
    pp.box((0.0120, 0.0003, 0.0040), (x, -0.0011, H / 2 + 0.0095), 4)
    PP.append(x)
for side in (-1, 1):
    pp.cyl(0.0033, 0.002, (side * (W_BODY / 2 + W_EAR / 2), -0.0016, H / 2), 3, axis='Y', segments=12)
patch = pp.build(r, smooth_angle=0.6)
# The switch's top row goes up to the panel at U7, its bottom row down to the one at U3: no cord crosses another.
for i, zu in enumerate((7, 3)):
    if i == 0: patch.location = (0, 0, zu * U)
    else: instance(patch, 'patch_1', (0, 0, zu * U), r)
    for k, x in enumerate(PP):
        empty(f'anchor_pp_{i}_{k:02d}', (x, -0.004, zu * U + H / 2 - 0.0038), r)

# ---- Cable managers: a finger panel (two combs of rounded fingers), a brush panel, a vented blank ------------------
# The cords run up between the fingers, one slot per switch port column (the same x as the scene code's
# SW_COLUMNS), and sideways in the open band between the two combs.
rg = B('rings', ['plastic', 'bezel'])
rg.box((FULL, 0.003, H - 0.001), (0, 0.0005, H / 2), 0, 0.0006)
SLOTS = [-0.083 + (c // 4) * 0.0715 + (c % 4) * 0.0158 for c in range(12)]
FINGERS = []
for x in [s - 0.0079 for s in SLOTS] + [SLOTS[-1] + 0.0079]:
    if all(abs(x - f) > 0.004 for f in FINGERS): FINGERS.append(x)
x = min(FINGERS) - 0.0158
while x > -0.13: FINGERS.append(x); x -= 0.0158
x = max(FINGERS) + 0.0158
while x < 0.13: FINGERS.append(x); x += 0.0158
FD = 0.064  # how far the fingers reach out (the cords run within)
for x in FINGERS:
    for zc, nub in ((H - 0.0068, -1), (0.0068, 1)):
        rg.rbox((0.0040, FD, 0.0100), (x, -FD / 2, zc), 1, 0.0016, 2)
        rg.box((0.0052, 0.0034, 0.0024), (x, -FD + 0.0017, zc + nub * 0.0058), 1)   # the hook at its tip
for zc in (H - 0.0016, 0.0016):   # the two rails the fingers stand on
    rg.rbox((FULL - 0.01, 0.010, 0.0028), (0, -0.005, zc), 0, 0.0012, 2)
rings = rg.build(r, smooth_angle=0.6)
br = B('brush', ['bezel', 'brush'])
br.box((FULL, 0.003, H - 0.001), (0, 0.0005, H / 2), 0, 0.0006)
br.box((W_BODY - 0.03, 0.004, 0.012), (0, -0.0008, H / 2), 1, 0.0004)
brush = br.build(r, smooth_angle=0.6)
bl = B('blank', ['bezel', 'hole'])
bl.box((FULL, 0.003, H - 0.001), (0, 0.0005, H / 2), 0, 0.0006)
for row in (-0.0045, 0.0045):
    for i in range(30):
        bl.box((0.0068, 0.0008, 0.0016), (-0.16 + i * 0.011 + (0.0055 if row > 0 else 0), -0.0012, H / 2 + row), 1)
blank = bl.build(r, smooth_angle=0.6)

# ---- 1U server: ten 2.5" bays, power button and LED ------------------------------------------------------------
s1 = B('server1', ['bezel', 'plastic', 'hole', 'handle', 'latch', 'grille', 'ledg', 'ledb'])
s1.box((W_BODY, 0.7, H - 0.0006), (0, 0.352, H / 2), 0, 0.001)
ears(s1, H)
for k in range(10):
    x = -W_BODY / 2 + 0.0298 + k * 0.0205
    s1.box((0.0190, 0.0030, 0.034), (x, -0.0010, H / 2), 1, 0.0005)
    s1.box((0.0150, 0.0012, 0.012), (x, -0.0028, H / 2 - 0.008), 5, 0.0003)
    s1.box((0.0050, 0.0018, 0.003), (x + 0.004, -0.0030, H / 2 + 0.0135), 4, 0.0003)
    if k % 3 != 2: s1.box((0.0016, 0.0010, 0.0016), (x - 0.006, -0.0032, H / 2 + 0.0135), 6)
vents(s1, 0.10, W_BODY / 2 - 0.05, 0.009, H - 0.009, 5)
s1.box((0.0034, 0.0010, 0.0034), (W_BODY / 2 - 0.02, -0.0030, H / 2), 7)
s1.cyl(0.0040, 0.0022, (W_BODY / 2 - 0.032, -0.0020, H / 2), 3, axis='Y', segments=18, bevel=0.0003)
server1 = s1.build(r, smooth_angle=0.6)

# ---- 2U server: twelve 3.5" caddies (3 x 4) ---------------------------------------------------------------------
s2 = B('server2', ['bezel', 'plastic', 'hole', 'handle', 'latch', 'grille', 'ledg', 'ledb'])
s2.box((W_BODY, 0.7, H2 - 0.0006), (0, 0.352, H2 / 2), 0, 0.001)
ears(s2, H2)
for rr in range(3):
    for cc in range(4):
        x = -W_BODY / 2 + 0.0055 + 0.1035 / 2 + cc * 0.105; z = 0.0048 + 0.0131 + (2 - rr) * 0.0273
        s2.box((0.1035, 0.005, 0.0262), (x, 0.0015, z), 1, 0.0005)
        s2.box((0.050, 0.0016, 0.019), (x - 0.010, -0.0006, z), 5, 0.0004)
        s2.box((0.031, 0.0035, 0.0195), (x + 0.0345, -0.0016, z), 3, 0.0012)
        s2.box((0.0055, 0.0028, 0.0125), (x + 0.0478, -0.0022, z), 4, 0.0007)
        s2.box((0.0030, 0.0010, 0.0020), (x - 0.0445, -0.0020, z + 0.0055), 6 if (rr + cc) % 4 else 7)
server2 = s2.build(r, smooth_angle=0.6)

# ---- 2U storage: eight bays standing on edge, a status bar --------------------------------------------------------
na = B('nas', ['bezel', 'plastic', 'hole', 'handle', 'ledg', 'ledb', 'white'])
na.box((W_BODY, 0.6, H2 - 0.0006), (0, 0.302, H2 / 2), 0, 0.001)
ears(na, H2)
for k in range(8):
    x = -W_BODY / 2 + 0.07 + k * 0.0405
    na.box((0.038, 0.004, 0.076), (x, 0.0005, H2 / 2), 1, 0.0006)
    na.box((0.030, 0.0016, 0.060), (x, -0.0014, H2 / 2 - 0.002), 3, 0.0004)
    na.box((0.0026, 0.0010, 0.0026), (x - 0.012, -0.0026, H2 - 0.0085), 4)
na.box((0.044, 0.0016, 0.07), (-W_BODY / 2 + 0.03, -0.0010, H2 / 2), 6, 0.0006)
for i in range(4): na.box((0.0028, 0.0010, 0.0028), (-W_BODY / 2 + 0.03, -0.0020, H2 - 0.015 - i * 0.008), 4 if i else 5)
nas = na.build(r, smooth_angle=0.6)

# ---- 2U UPS: front panel with a small screen and buttons, vents ---------------------------------------------------
up = B('ups', ['bezel', 'plastic', 'grille', 'lcd', 'label', 'ledg', 'white'])
up.box((W_BODY, 0.6, H2 - 0.0006), (0, 0.302, H2 / 2), 0, 0.001)
ears(up, H2)
up.box((W_BODY - 0.006, 0.006, H2 - 0.006), (0, -0.0010, H2 / 2), 1, 0.002)
vents(up, -W_BODY / 2 + 0.03, 0.06, 0.012, H2 - 0.012, 2, 0.008)
up.box((0.07, 0.0015, 0.032), (0.12, -0.0045, H2 / 2 + 0.008), 6, 0.0008)
up.box((0.058, 0.0010, 0.022), (0.12, -0.0055, H2 / 2 + 0.008), 3)
for i in range(4): up.cyl(0.0035, 0.002, (0.096 + i * 0.016, -0.0050, H2 / 2 - 0.022), 4, axis='Y', segments=14)
up.box((0.0030, 0.0010, 0.0030), (0.175, -0.0055, H2 / 2 + 0.02), 5)
ups = up.build(r, smooth_angle=0.6)

# ---- KVM drawer (1U): handle and a closed lid ----------------------------------------------------------------------
kv = B('kvm', ['bezel', 'plastic', 'handle', 'ledg'])
kv.box((W_BODY, 0.6, H - 0.0006), (0, 0.302, H / 2), 0, 0.001)
ears(kv, H)
kv.box((W_BODY - 0.006, 0.004, H - 0.008), (0, -0.0010, H / 2), 1, 0.002)
kv.box((0.18, 0.012, 0.008), (0, -0.010, H / 2 - 0.004), 2, 0.003)
kv.box((0.0026, 0.0010, 0.0026), (W_BODY / 2 - 0.02, -0.0035, H / 2 + 0.008), 3)
kvm = kv.build(r, smooth_angle=0.6)

# ---- Shelf (1U) with the operator's box sitting on it (where the line from outside arrives) ----------------------
sh = B('shelf', ['bezel', 'white', 'ledg', 'hole'])
sh.box((FULL, 0.003, 0.012), (0, 0.0005, 0.006), 0, 0.0006)
sh.box((W_BODY, 0.45, 0.003), (0, 0.225, 0.0015), 0)
sh.box((0.19, 0.14, 0.034), (-0.09, 0.08, 0.003 + 0.017), 1, 0.004)
for i in range(4): sh.box((0.0022, 0.0010, 0.0022), (-0.16 + i * 0.008, 0.0095, 0.025), 2)
sh.box((0.012, 0.0012, 0.009), (-0.03, 0.0095, 0.016), 3)
shelf = sh.build(r, smooth_angle=0.6)
empty('anchor_ont', (-0.03, 0.006, -2 * U + 0.016), r)

# ---- The units of each rack, from the bottom (positions in U, relative to the firewall's) ---------------------------
KIND = {'ups': ups, 'server1': server1, 'server2': server2, 'nas': nas, 'kvm': kvm, 'shelf': shelf,
        'rings': rings, 'brush': brush, 'blank': blank}
BOTTOM, TOP = -30, 12
CENTER = [('ups', -30), ('ups', -28), ('blank', -26), ('server2', -25), ('server2', -23), ('blank', -21), ('nas', -20),
          ('nas', -18), ('blank', -16), ('server1', -15), ('server1', -14), ('server1', -13), ('blank', -12),
          ('server2', -11), ('server2', -9), ('kvm', -7), ('blank', -6), ('server1', -5), ('server1', -4), ('rings', -3),
          ('shelf', -2), ('blank', -1), ('rings', 1), ('blank', 2), ('rings', 4), ('rings', 6),
          ('blank', 8), ('brush', 9), ('blank', 10), ('blank', 11)]   # the patch panels at 3 and 7
SIDE_L = [('ups', -30), ('blank', -28), ('nas', -27), ('nas', -25), ('nas', -23), ('blank', -21), ('server2', -20),
          ('server2', -18), ('server2', -16), ('blank', -14), ('server1', -13), ('server1', -12), ('server1', -11),
          ('server1', -10), ('blank', -9), ('server2', -8), ('server2', -6), ('blank', -4), ('server1', -3),
          ('server1', -2), ('server1', -1), ('server1', 0), ('blank', 1), ('kvm', 2), ('blank', 3), ('server2', 4),
          ('blank', 6), ('brush', 7), ('blank', 8), ('blank', 9), ('blank', 10), ('blank', 11)]
SIDE_R = [('ups', -30), ('ups', -28), ('blank', -26), ('server2', -25), ('server2', -23), ('server2', -21),
          ('blank', -19), ('nas', -18), ('blank', -16), ('server1', -15), ('server1', -14), ('blank', -13),
          ('server2', -12), ('server2', -10), ('server2', -8), ('blank', -6), ('server1', -5), ('server1', -4),
          ('server1', -3), ('blank', -2), ('nas', -1), ('blank', 1), ('server1', 2), ('server1', 3), ('blank', 4),
          ('blank', 5), ('brush', 6), ('blank', 7), ('blank', 8), ('blank', 9), ('blank', 10), ('blank', 11)]
placed = {k: 0 for k in KIND}
for rx, units in ((0.0, CENTER), (-RACK_PITCH, SIDE_L), (RACK_PITCH, SIDE_R)):
    for kind, u in units:
        src = KIND[kind]
        if placed[kind] == 0: src.location = (rx, 0, u * U)
        else: instance(src, f'{kind}_{placed[kind]}', (rx, 0, u * U), r)
        placed[kind] += 1

# ---- The racks: front posts with square holes, rear posts, closed sides, top, plinth ------------------------------
rk = B('rack', ['rack', 'hole', 'panel'])
z0, z1 = BOTTOM * U - 0.004, TOP * U + 0.004
for side in (-1, 1):
    xp = side * (W_BODY / 2 + 0.0075 + POST_W / 2)
    rk.box((POST_W, 0.0025, z1 - z0), (xp, 0.0035, (z1 + z0) / 2), 0, 0.0004)
    rk.box((0.0025, 0.05, z1 - z0), (side * (W_BODY / 2 + 0.0075 + POST_W), 0.028, (z1 + z0) / 2), 0, 0.0004)
    rk.box((POST_W, 0.0025, z1 - z0), (xp, 0.75, (z1 + z0) / 2), 0, 0.0004)
    k = 0; z = z0 + 0.0063
    while z < z1 - 0.005:
        if -14 * U < z < 14 * U:   # the square holes, where the camera comes close
            rk.box((0.0095, 0.0006, 0.0095), (xp + side * 0.006, 0.0021, z), 1)
        z += 0.015875 if k % 3 != 2 else 0.0127; k += 1
    rk.box((0.012, RACK_D, z1 - z0 + 0.1), (side * (RACK_W / 2 - 0.006), RACK_D / 2 - 0.04, (z1 + z0) / 2 + 0.01), 2, 0.002)
    rk.box((0.03, 0.03, z1 - z0 + 0.1), (side * (RACK_W / 2 - 0.015), -0.035, (z1 + z0) / 2 + 0.01), 0, 0.003)
rk.box((RACK_W, RACK_D, 0.03), (0, RACK_D / 2 - 0.04, z1 + 0.075), 2, 0.003)
rk.box((RACK_W, 0.03, 0.06), (0, -0.035, z1 + 0.045), 0, 0.003)
rk.box((RACK_W, RACK_D, 0.08), (0, RACK_D / 2 - 0.04, z0 - 0.06), 0, 0.003)
rk.box((RACK_W - 0.04, 0.01, 0.06), (0, -0.045, z0 - 0.06), 1, 0.002)
rack = rk.build(r, smooth_angle=0.6)
for k, rx in enumerate((-RACK_PITCH, RACK_PITCH)):
    instance(rack, f'rack_{k}', (rx, 0, 0), r)
empty('anchor_floor', (0, 0, z0 - 0.1), r)

print(export('firewall'))
preview('firewall', target=(0.0, 0, 0.12), dist=1.1, elev=0.05, azim=-0.25, led=0.0018, lens=40, light=0.6)
