/** Generate PWA icons from SVG templates using sharp. */
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { mkdirSync, writeFileSync } from 'fs';
import sharp from 'sharp';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const iconsDir = join(__dirname, '..', 'public', 'icons');

// Create icons directory if it doesn't exist
mkdirSync(iconsDir, { recursive: true });

// SVG icon template (Bocma logo)
function createIconSvg(size) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <defs>
    <linearGradient id="grad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" style="stop-color:#FFC107;stop-opacity:1" />
      <stop offset="100%" style="stop-color:#FF9800;stop-opacity:1" />
    </linearGradient>
  </defs>
  <rect width="${size}" height="${size}" rx="${Math.round(size * 0.125)}" fill="url(#grad)"/>
  <text x="50%" y="48%" text-anchor="middle" dominant-baseline="central" font-family="Segoe UI, Arial, sans-serif" font-size="${Math.round(size * 0.35)}" fill="#3D2C1E" font-weight="700">B</text>
  <text x="50%" y="78%" text-anchor="middle" dominant-baseline="central" font-family="Segoe UI, Arial, sans-serif" font-size="${Math.round(size * 0.16)}" fill="#3D2C1E" opacity="0.7">Bocma</text>
</svg>`;
}

async function generate() {
  const sizes = [192, 512];

  for (const size of sizes) {
    const svg = createIconSvg(size);
    const buffer = await sharp(Buffer.from(svg))
      .resize({ width: size, height: size })
      .png()
      .toBuffer();

    const filePath = join(iconsDir, `icon-${size}x${size}.png`);
    writeFileSync(filePath, buffer);
    console.log(`Generated icon-${size}x${size}.png (${buffer.length} bytes)`);
  }

  console.log('All icons generated!');
}

generate().catch(console.error);
