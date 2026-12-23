// Turns the photo into a grid of shade indexes (0 = brightest, 6 = darkest, -1 = background).
import sharp from "sharp";

export async function photoGrid(file, cells = 40, block = 10) {
  const size = cells * block;
  const white = { r: 255, g: 255, b: 255 };
  const trimmed = await sharp(file).flatten({ background: white }).trim({ background: white, threshold: 12 }).toBuffer();
  const { data } = await sharp(trimmed)
    .resize(size, size, { fit: "contain", background: white })
    .greyscale()
    .toColourspace("b-w")
    .raw()
    .toBuffer({ resolveWithObject: true });

  // Background = near-white pixels connected to the border; the cat's outline stops the fill.
  const bg = new Uint8Array(size * size);
  const stack = [];
  const visit = (i) => {
    if (!bg[i] && data[i] >= 249) {
      bg[i] = 1;
      stack.push(i);
    }
  };
  for (let k = 0; k < size; k++) [k, (size - 1) * size + k, k * size, k * size + size - 1].forEach(visit);
  while (stack.length) {
    const i = stack.pop();
    const x = i % size;
    if (x > 0) visit(i - 1);
    if (x < size - 1) visit(i + 1);
    if (i >= size) visit(i - size);
    if (i < size * (size - 1)) visit(i + size);
  }

  const lum = [];
  for (let cy = 0; cy < cells; cy++) {
    for (let cx = 0; cx < cells; cx++) {
      let sum = 0;
      let count = 0;
      for (let y = cy * block; y < (cy + 1) * block; y++)
        for (let x = cx * block; x < (cx + 1) * block; x++)
          if (!bg[y * size + x]) {
            sum += data[y * size + x];
            count++;
          }
      lum.push(count >= block * block * 0.4 ? sum / count : null);
    }
  }

  const seen = lum.filter((v) => v !== null).sort((a, b) => a - b);
  const lo = seen[Math.floor(seen.length * 0.02)];
  const hi = seen[Math.floor(seen.length * 0.98)];
  return lum.map((v) => {
    if (v === null) return -1;
    const bright = Math.min(1, Math.max(0, (v - lo) / (hi - lo || 1)));
    return Math.round((1 - bright) * 6);
  });
}
