# A generic mid-tower computer (no brand), for the workstation scene. Real sizes in metres.
# Front = -Y (becomes +Z in three.js). LEDs are empties (led_*): the scene code lights them.
reset()

M = {
    'case': mat('case', '#1C2124', 0.75, 0.38),    # painted steel
    'front': mat('front', '#121618', 0.0, 0.55),   # plastic front panel
    'mesh': mat('mesh', '#262D30', 0.6, 0.5),
    'button': mat('button', '#3A4347', 0.8, 0.3),
    'hole': mat('hole', '#030505', 0.0, 0.9),
    'lens': mat('lens', '#1B2326', 0.0, 0.15),
    'rubber': mat('rubber', '#0B0D0E', 0.0, 0.85),
    'shield': mat('shield', '#8E989C', 1.0, 0.32),
}
B = lambda name, keys: Builder(name, [M[k] for k in keys])

net = root('tower_root')

# ---- A generic mid-tower computer, under the desk ------------------------------
TW, TH, TD = 0.205, 0.45, 0.43
tower = empty('tower', (0, 0, 0), net)
tw = B('tower_body', ['case', 'front', 'mesh', 'button', 'hole', 'lens', 'rubber', 'shield'])
tw.box((TW, TD, TH - 0.012), (0, TD / 2, TH / 2 + 0.006), 0, 0.004)                 # steel case
tw.box((TW + 0.002, 0.018, TH - 0.004), (0, -0.002, TH / 2 + 0.006), 1, 0.006)       # front panel
tw.box((TW - 0.036, 0.004, TH - 0.12), (0, -0.0115, TH / 2 - 0.02), 2, 0.002)       # mesh intake
row = 0
z = 0.06
while z < TH - 0.10:                                                               # mesh holes
    x = -TW / 2 + 0.03 + (0.008 if row % 2 else 0)
    while x < TW / 2 - 0.028:
        tw.box((0.0090, 0.0016, 0.0090), (x, -0.0136, z), 4)
        x += 0.016
    z += 0.016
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

print(export('tower'))
preview('tower', target=(0.0, 0, 0.25), dist=1.3, elev=0.2, azim=-0.5, led=0.0018, lens=50, light=0.5)
