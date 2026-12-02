'use strict';

/** Local images for builds with no network (demo site, component library, starter gallery). */

const { escapeHtml } = require('./html');

/** A plain PNG. */
async function placeholderImage() {
  const sharp = require('sharp');
  return sharp({
    create: { width: 1800, height: 900, channels: 3, background: { r: 31, g: 111, b: 58 } },
  })
    .png()
    .toBuffer();
}

/** A JPEG of one color with a label, standing in for a photo the site owner will replace. */
async function placeholderPhoto({ color = '#556b2f', label = '', width = 1600, height = 1000 } = {}) {
  const sharp = require('sharp');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
<rect width="100%" height="100%" fill="${escapeHtml(color)}"/>
<text x="50%" y="50%" fill="rgba(255,255,255,0.85)" font-family="Helvetica, Arial, sans-serif" font-size="${Math.round(height / 12)}" text-anchor="middle" dominant-baseline="middle">${escapeHtml(label)}</text>
</svg>`;
  return sharp(Buffer.from(svg)).jpeg({ quality: 80 }).toBuffer();
}

/**
 * The images a starter package names in starter.json: { file: bytes }. A photo the package ships
 * (`images/<file>`, in pkg.photos) is used as it is, or cropped to `size`; else a placeholder.
 */
async function starterImages(pkg, size = {}) {
  const sharp = require('sharp');
  const images = {};
  for (const [file, spec] of Object.entries(pkg.manifest.images || {})) {
    const photo = pkg.photos?.[file];
    if (!photo) images[file] = await placeholderPhoto({ ...spec, ...size });
    else images[file] = size.width ? await sharp(photo).resize(size.width, size.height, { fit: 'cover' }).jpeg({ quality: 75 }).toBuffer() : photo;
  }
  return images;
}

module.exports = { placeholderImage, placeholderPhoto, starterImages };
