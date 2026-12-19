// Liquid glass: builds a displacement map per surface that bends its edges like a lens.
// SVG filters inside backdrop-filter are Chromium only, and so is this page.

const NS = 'http://www.w3.org/2000/svg';
const REST = 96; // refraction at rest (px)
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const defs = document.createElementNS(NS, 'svg');
defs.setAttribute('class', 'icons');
defs.setAttribute('aria-hidden', 'true');
document.body.append(defs);
const surfaces = [];

function svg(tag, attrs, parent) {
  const node = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  parent.append(node);
  return node;
}

// Red = horizontal, green = vertical shift; 128 = none.
function lensMap(w, h, radius) {
  const canvas = new OffscreenCanvas(w, h);
  const ctx = canvas.getContext('2d');
  const image = ctx.createImageData(w, h);
  const r = Math.min(radius, w / 2, h / 2);
  const bevel = Math.min(34, w / 2, h / 2);
  for (let y = 0, i = 0; y < h; y++) {
    for (let x = 0; x < w; x++, i += 4) {
      const px = x + 0.5 - w / 2;
      const py = y + 0.5 - h / 2;
      const qx = Math.abs(px) - (w / 2 - r);
      const qy = Math.abs(py) - (h / 2 - r);
      const corner = qx > 0 && qy > 0;
      const len = Math.hypot(qx, qy) || 1;
      const depth = r - (corner ? len : Math.max(qx, qy));
      const t = Math.min(1, Math.max(0, 1 - depth / bevel));
      const bend = 1 - Math.sqrt(1 - t * t); // circular bevel
      const nx = corner ? qx / len : qx > qy ? 1 : 0;
      const ny = corner ? qy / len : qx > qy ? 0 : 1;
      image.data[i] = 128 - Math.sign(px) * nx * bend * 127;
      image.data[i + 1] = 128 - Math.sign(py) * ny * bend * 127;
      image.data[i + 2] = 128;
      image.data[i + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
  return canvas.convertToBlob().then((blob) => new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.readAsDataURL(blob);
  }));
}

class Surface {
  constructor(node, index) {
    this.node = node;
    this.value = REST;
    this.speed = 0;
    this.size = '';
    const id = `glass-${index}`;
    this.filter = svg('filter', { id, filterUnits: 'userSpaceOnUse', primitiveUnits: 'userSpaceOnUse', 'color-interpolation-filters': 'sRGB', x: 0, y: 0 }, defs);
    this.image = svg('feImage', { x: 0, y: 0, preserveAspectRatio: 'none', result: 'map' }, this.filter);
    this.shift = svg('feDisplacementMap', { in: 'SourceGraphic', in2: 'map', scale: REST, xChannelSelector: 'R', yChannelSelector: 'G' }, this.filter);
    this.css = `blur(2.5px) url(#${id}) saturate(1.5)`;
    new ResizeObserver(() => this.resize()).observe(node, { box: 'border-box' });
    node.addEventListener('pointerenter', () => this.ripple(5));
    node.addEventListener('pointerdown', () => this.ripple(-9));
  }
  async resize() {
    const w = this.node.offsetWidth;
    const h = this.node.offsetHeight;
    const size = `${w}x${h}`;
    if (!w || !h || size === this.size) return;
    const first = !this.size;
    this.size = size;
    for (const n of [this.filter, this.image]) { n.setAttribute('width', w); n.setAttribute('height', h); }
    // The old map stretches during a size animation; a new one is built once it settles
    if (!first) await new Promise((r) => setTimeout(r, 90));
    if (size !== this.size) return;
    const map = await lensMap(w, h, parseFloat(getComputedStyle(this.node).borderTopLeftRadius));
    if (size !== this.size) return;
    this.image.setAttribute('href', map);
    this.node.style.backdropFilter = this.css;
  }
  // A spring that wobbles like jelly when touched, then settles
  ripple(push) {
    if (calm.matches) return;
    const idle = !this.speed;
    this.speed += push;
    if (idle) requestAnimationFrame(() => this.step());
  }
  step() {
    this.speed = (this.speed + (REST - this.value) * 0.035) * 0.93;
    this.value += this.speed;
    const done = Math.abs(this.speed) < 0.05 && Math.abs(REST - this.value) < 0.3;
    if (done) { this.value = REST; this.speed = 0; }
    this.shift.setAttribute('scale', this.value.toFixed(2));
    if (!done) requestAnimationFrame(() => this.step());
  }
}

export function glass(selector) {
  for (const node of document.querySelectorAll(selector)) {
    node.classList.add('glass');
    surfaces.push(new Surface(node, surfaces.length));
  }
  // The light follows the pointer: rim highlight and a soft glow on the surface
  let queued = false;
  addEventListener('pointermove', (e) => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      const boxes = surfaces.map(({ node }) => node.getBoundingClientRect());
      surfaces.forEach(({ node }, i) => {
        const b = boxes[i];
        const x = e.clientX - b.x;
        const y = e.clientY - b.y;
        node.style.setProperty('--mx', `${x.toFixed()}px`);
        node.style.setProperty('--my', `${y.toFixed()}px`);
        node.style.setProperty('--light', `${(Math.atan2(y - b.height / 2, x - b.width / 2) * 180 / Math.PI + 90).toFixed()}deg`);
      });
    });
  }, { passive: true });
}
