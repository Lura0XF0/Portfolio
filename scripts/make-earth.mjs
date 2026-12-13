// Converts the NASA maps (assets-src/textures) into the WebP the site loads.
// Day: Blue Marble Next Generation, topography and bathymetry (NASA Earth Observatory).
// Night: Black Marble 2016 (NASA Earth Observatory).
import sharp from 'sharp';
const jobs = [
  ['earth-day.jpg', 'earth-day', 72],
  ['earth-night.jpg', 'earth-night', 70],
];
for (const [src, out, quality] of jobs) {
  for (const [size, w] of [['4k', 4096], ['2k', 2048]]) {
    const file = `public/textures/${out}-${size}.webp`;
    const info = await sharp(`assets-src/textures/${src}`).resize(w, w / 2).webp({ quality, effort: 6 }).toFile(file);
    console.log(file, Math.round(info.size / 1024), 'Ko');
  }
}
