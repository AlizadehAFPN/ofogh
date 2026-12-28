/** Draws the app's icons from one picture, a sun halfway behind the ridge: `yarn brand`. */
import { mkdirSync } from 'node:fs';
import sharp from 'sharp';

const root = new URL('..', import.meta.url).pathname;
const at = (path) => decodeURIComponent(root) + path;
mkdirSync(at('assets/images'), { recursive: true });
mkdirSync(at('public'), { recursive: true });

const SIZE = 1024;
const RIDGE = 610;
const SUN = { x: 512, y: 560, r: 188 };

const defs = `<defs>
  <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#3A2A66"/><stop offset="0.3" stop-color="#C2453F"/><stop offset="0.52" stop-color="#FF8F4A"/><stop offset="0.66" stop-color="#FFCB74"/>
  </linearGradient>
  <radialGradient id="glow"><stop offset="0" stop-color="#FFF0BF" stop-opacity="0.85"/><stop offset="0.42" stop-color="#FFE3A6" stop-opacity="0.4"/><stop offset="1" stop-color="#FFE3A6" stop-opacity="0"/></radialGradient>
  <linearGradient id="far" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9A3A4E"/><stop offset="1" stop-color="#5B2450"/></linearGradient>
</defs>`;
const sky = `<rect width="1024" height="1024" fill="url(#sky)"/>`;
const sun = `<circle cx="${SUN.x}" cy="${SUN.y}" r="470" fill="url(#glow)"/><circle cx="${SUN.x}" cy="${SUN.y}" r="${SUN.r}" fill="#FFF3CC"/>`;
const farHills = `M0 ${RIDGE + 28} C170 ${RIDGE - 58} 300 ${RIDGE - 34} 452 ${RIDGE + 34} S790 ${RIDGE + 70} 1024 ${RIDGE - 26} V1024 H0Z`;
const nearHills = `M0 ${RIDGE + 170} C210 ${RIDGE + 206} 330 ${RIDGE + 92} 540 ${RIDGE + 112} S860 ${RIDGE + 236} 1024 ${RIDGE + 150} V1024 H0Z`;
const hills = `<path d="${farHills}" fill="url(#far)"/><path d="${nearHills}" fill="#1B1434"/>`;

const svg = (body, clip = '') => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${SIZE} ${SIZE}" width="${SIZE}" height="${SIZE}">${defs}${clip}${body}</svg>`);
const scene = sky + sun + hills;
const rounded = (r) => svg(`<g clip-path="url(#c)">${scene}</g>`, `<clipPath id="c"><rect width="1024" height="1024" rx="${r}"/></clipPath>`);
/** Android moves the front and back layers apart and may cut to a circle, so what matters is drawn smaller. */
const small = (body) => `<g transform="translate(512 512) scale(0.72) translate(-512 -540)">${body}</g>`;
/** The same hills, going on past both edges. */
const farOn = `<path d="M-400 ${RIDGE + 10} C-260 ${RIDGE - 30} -100 ${RIDGE + 82} 0 ${RIDGE + 28} C170 ${RIDGE - 58} 300 ${RIDGE - 34} 452 ${RIDGE + 34} S790 ${RIDGE + 70} 1024 ${RIDGE - 26} S1300 ${RIDGE + 40} 1424 ${RIDGE} V1500 H-400Z" fill="#8A3350"/>`;
const nearOn = `<path d="M-400 ${RIDGE + 150} C-250 ${RIDGE + 90} -110 ${RIDGE + 144} 0 ${RIDGE + 170} C210 ${RIDGE + 206} 330 ${RIDGE + 92} 540 ${RIDGE + 112} S860 ${RIDGE + 236} 1024 ${RIDGE + 150} S1300 ${RIDGE + 170} 1424 ${RIDGE + 120} V1500 H-400Z" fill="#1B1434"/>`;

const png = (source, size, path, flat = false) => {
  const image = sharp(source).resize(size, size);
  return (flat ? image.flatten({ background: '#1B1434' }).removeAlpha() : image).png({ compressionLevel: 9 }).toFile(at(path));
};

await Promise.all([
  png(svg(scene), 1024, 'assets/images/icon.png', true),
  png(svg(`<g clip-path="url(#c)">${scene}</g>`, '<clipPath id="c"><circle cx="512" cy="512" r="500"/></clipPath>'), 720, 'assets/images/splash-icon.png'),
  png(svg(sky), 512, 'assets/images/android-icon-background.png', true),
  png(svg(small(sun + farOn + nearOn)), 512, 'assets/images/android-icon-foreground.png'),
  png(svg(small(`<mask id="m"><rect x="-400" y="-400" width="2000" height="${RIDGE + 380}" fill="#fff"/><path d="${farHills}" fill="#000" stroke="#000" stroke-width="44"/></mask><circle cx="512" cy="${SUN.y}" r="${SUN.r}" fill="#fff" mask="url(#m)"/><path d="M190 ${RIDGE + 22} C290 ${RIDGE - 34} 360 ${RIDGE} 452 ${RIDGE + 34} S720 ${RIDGE + 60} 850 ${RIDGE + 20} C800 ${RIDGE + 170} 680 ${RIDGE + 260} 512 ${RIDGE + 260} S230 ${RIDGE + 170} 190 ${RIDGE + 22}Z" fill="#fff"/>`)), 432, 'assets/images/android-icon-monochrome.png'),
  png(rounded(230), 96, 'assets/images/favicon.png'),
  png(rounded(230), 192, 'public/icon-192.png'),
  png(rounded(230), 512, 'public/icon-512.png'),
  png(svg(scene), 512, 'public/icon-maskable.png', true),
  png(svg(scene), 180, 'public/apple-touch-icon.png', true),
]);
