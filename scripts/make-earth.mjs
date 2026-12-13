// Converts the NASA maps (assets-src/textures) into the WebP the site loads.
// Day: Blue Marble Next Generation, topography and bathymetry (NASA Earth Observatory).
// Night: Black Marble 2016 (NASA Earth Observatory).
// Relief: GEBCO_08 elevation, as published with Blue Marble (NASA Earth Observatory).
// Clouds: Blue Marble 2002 cloud map (NASA Earth Observatory, Terra MODIS).
import sharp from 'sharp';
const src = (f) => `assets-src/textures/${f}`;
const report = (file, info) => console.log(file, Math.round(info.size / 1024), 'Ko');

for (const [name, out, quality] of [['earth-day.jpg', 'earth-day', 72], ['earth-night.jpg', 'earth-night', 70]]) {
  for (const [size, w] of [['4k', 4096], ['2k', 2048]]) {
    const file = `public/textures/${out}-${size}.webp`;
    report(file, await sharp(src(name)).resize(w, w / 2).webp({ quality, effort: 6 }).toFile(file));
  }
}

// Relief: red = height of the land (0 at sea level), green = land (1) or water (0). It is soft
// anyway, so one 2k map serves both tiers.
for (const [size, w] of [['2k', 2048]]) {
  const h = w / 2;
  const elev = await sharp(src('earth-elevation.jpg')).greyscale().resize(w, h).blur(w / 1600).raw().toBuffer(); // softened: 8-bit steps would show as terraces
  const land = await sharp(src('earth-elevation.jpg')).greyscale().resize(w, h).threshold(6).blur(1.2).raw().toBuffer();
  const rgb = Buffer.alloc(w * h * 3);
  for (let i = 0; i < w * h; i++) { rgb[i * 3] = elev[i]; rgb[i * 3 + 1] = land[i]; }
  const file = `public/textures/earth-relief-${size}.webp`;
  report(file, await sharp(rgb, { raw: { width: w, height: h, channels: 3 } }).webp({ nearLossless: true, quality: 60, effort: 6 }).toFile(file)); // lossy blocks would show as streaks in the light
}

const clouds = 'public/textures/earth-clouds-2k.webp';
report(clouds, await sharp(src('earth-clouds.jpg')).greyscale().resize(2048, 1024).webp({ quality: 62, effort: 6 }).toFile(clouds));
