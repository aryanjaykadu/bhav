/* Liquid Glass refraction for the navigation layer (tab bar), Apple-style.
 * A displacement map bends the backdrop at the rounded rim with slight chromatic split.
 * Chromium only (SVG filters inside backdrop-filter); elsewhere the frosted fallback stays.
 * Applied to at most a couple of elements, so it costs nothing on scroll. */
const ok = /Chrome|Edg\//.test(navigator.userAgent) && CSS.supports("backdrop-filter", "url(#x)");
const cache = new Map();

function map(w, h, r, bezel) {
  const c = Object.assign(document.createElement("canvas"), { width: w, height: h });
  const g = c.getContext("2d"), img = g.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const qx = Math.abs(x + .5 - w / 2) - (w / 2 - r), qy = Math.abs(y + .5 - h / 2) - (h / 2 - r);
    const ox = Math.max(qx, 0), oy = Math.max(qy, 0);
    const depth = -(Math.min(Math.max(qx, qy), 0) + Math.hypot(ox, oy) - r);
    let dx = 0, dy = 0;
    if (depth > 0 && depth < bezel) {
      let nx, ny;
      if (qx > 0 && qy > 0) { const l = Math.hypot(ox, oy) || 1; nx = ox / l; ny = oy / l; } else if (qx > qy) { nx = 1; ny = 0; } else { nx = 0; ny = 1; }
      nx *= Math.sign(x + .5 - w / 2) || 1; ny *= Math.sign(y + .5 - h / 2) || 1;
      const k = Math.pow(1 - depth / bezel, 2.4);
      dx = -nx * k; dy = -ny * k;
    }
    const i = (y * w + x) * 4;
    img.data[i] = 128 + dx * 127; img.data[i + 1] = 128 + dy * 127; img.data[i + 2] = 128; img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return c.toDataURL();
}

function filter(w, h, r) {
  const key = `${w}x${h}r${r}`;
  if (cache.has(key)) return cache.get(key);
  const id = "lg" + cache.size, s = 46;
  const f = document.createElementNS("http://www.w3.org/2000/svg", "filter");
  f.id = id;
  f.setAttribute("x", "0"); f.setAttribute("y", "0"); f.setAttribute("width", "100%"); f.setAttribute("height", "100%");
  f.setAttribute("filterUnits", "userSpaceOnUse"); f.setAttribute("color-interpolation-filters", "sRGB");
  f.innerHTML = `<feImage href="${map(w, h, r, Math.min(22, h / 2.6))}" x="0" y="0" width="${w}" height="${h}" preserveAspectRatio="none" result="m"/>
    <feGaussianBlur in="SourceGraphic" stdDeviation="7" result="b"/>
    <feDisplacementMap in="b" in2="m" scale="${s}" xChannelSelector="R" yChannelSelector="G" result="r0"/>
    <feDisplacementMap in="b" in2="m" scale="${s * .9}" xChannelSelector="R" yChannelSelector="G" result="g0"/>
    <feDisplacementMap in="b" in2="m" scale="${s * .8}" xChannelSelector="R" yChannelSelector="G" result="b0"/>
    <feColorMatrix in="r0" values="1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0" result="r1"/>
    <feColorMatrix in="g0" values="0 0 0 0 0 0 1 0 0 0 0 0 0 0 0 0 0 0 1 0" result="g1"/>
    <feColorMatrix in="b0" values="0 0 0 0 0 0 0 0 0 0 0 0 1 0 0 0 0 0 1 0" result="b1"/>
    <feBlend in="r1" in2="g1" mode="screen" result="rg"/><feBlend in="rg" in2="b1" mode="screen"/>`;
  document.getElementById("glass-defs").appendChild(f);
  cache.set(key, id);
  return id;
}

export function refract() {
  const full = document.documentElement.dataset.glass === "full";
  document.querySelectorAll(".refract").forEach(el => {
    const b = el.getBoundingClientRect();
    if (!ok || !full || b.width < 10 || getComputedStyle(el).display === "none") { el.style.backdropFilter = ""; return; }
    const id = filter(Math.round(b.width), Math.round(b.height), parseFloat(getComputedStyle(el).borderTopLeftRadius) || 20);
    el.style.backdropFilter = `url(#${id}) saturate(1.8) brightness(1.04)`;
  });
}
