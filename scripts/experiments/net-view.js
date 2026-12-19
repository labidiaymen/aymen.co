// A small network drawn as it runs, shared by the walker and the city.
//
// Left, what it reads. Middle, its hidden units. Right, what it decides. A
// circle is filled orange when its value is positive and blue when it is
// negative, stronger the further from zero. A line is a weight times the
// value it carries: the signal that actually flows, in the same colours.

const POS = [255, 90, 31], NEG = [74, 143, 224];

function tint(v, a = 1) {
  const c = v >= 0 ? POS : NEG, k = Math.min(1, Math.abs(v));
  // From the panel's grey to the full colour.
  const g = [70, 74, 78];
  return `rgba(${g.map((x, i) => Math.round(x + (c[i] - x) * k)).join(",")},${a})`;
}

const font = (narrow) => `500 ${narrow ? 9 : 11}px ui-monospace, SFMono-Regular, Menlo, monospace`;

/** spec: the network's sizes, its labels, and the word over its outputs. */
export function makeNetView(canvas, spec) {
  const { IN_LABELS, OUT_LABELS } = spec;
  const ctx = canvas.getContext("2d");
  let w = 0, h = 0, dpr = 1, layout = null;

  function resize() {
    dpr = Math.min(devicePixelRatio || 1, 2);
    w = canvas.clientWidth; h = canvas.clientHeight;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    const narrow = w < 520;
    // Room for the longest label on each side, measured in the label font.
    ctx.font = font(narrow);
    const r0 = narrow ? 4 : 5.5, pad = r0 + 12;
    const inW = Math.max(...IN_LABELS.map((t) => ctx.measureText(t).width)) + pad;
    const outW = Math.max(...OUT_LABELS.map((t) => ctx.measureText(t).width)) + pad;
    const top = 28, bottom = 12;
    const col = (n, x) => Array.from({ length: n }, (_, i) => [x, top + (n === 1 ? 0.5 : i / (n - 1)) * (h - top - bottom)]);
    layout = {
      narrow,
      inp: col(spec.INPUTS, inW),
      hid: col(spec.HIDDEN, w / 2),
      out: col(spec.OUTPUTS, w - outW),
      r: r0,
    };
  }
  new ResizeObserver(resize).observe(canvas);
  resize();

  function draw(genome, probe) {
    if (!layout || !w) return;
    const { inp, hid, out, r, narrow } = layout;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.lineCap = "round";
    // The genome is laid out per hidden unit: its bias, then one weight per
    // input. Then per output: its bias, then one weight per hidden unit.
    let k = 0;
    for (let j = 0; j < spec.HIDDEN; j++) {
      k++;
      for (let i = 0; i < spec.INPUTS; i++) line(inp[i], hid[j], genome[k++] * probe.input[i]);
    }
    for (let o = 0; o < spec.OUTPUTS; o++) {
      k++;
      for (let j = 0; j < spec.HIDDEN; j++) line(hid[j], out[o], genome[k++] * probe.hidden[j]);
    }
    inp.forEach((p, i) => dot(p, probe.input[i]));
    hid.forEach((p, j) => dot(p, probe.hidden[j]));
    out.forEach((p, o) => dot(p, probe.out[o]));

    ctx.font = font(narrow);
    ctx.fillStyle = "rgba(232,226,216,.62)";
    ctx.textBaseline = "middle";
    ctx.textAlign = "right";
    inp.forEach(([x, y], i) => ctx.fillText(IN_LABELS[i], x - r - 6, y));
    ctx.textAlign = "left";
    out.forEach(([x, y], o) => ctx.fillText(OUT_LABELS[o], x + r + 6, y));
    ctx.textAlign = "center";
    ctx.fillStyle = "rgba(232,226,216,.4)";
    ctx.fillText("reads", inp[0][0], 11);
    ctx.fillText(spec.HIDDEN + " hidden units", hid[0][0], 11);
    ctx.fillText(spec.verb, out[0][0], 11);
  }

  function line(a, b, v) {
    const m = Math.min(1, Math.abs(v));
    if (m < 0.04) return;
    ctx.strokeStyle = tint(v, 0.12 + m * 0.6);
    ctx.lineWidth = 0.5 + m * 2;
    ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
  }

  function dot([x, y], v) {
    ctx.beginPath(); ctx.arc(x, y, layout.r + 1.5, 0, Math.PI * 2);
    ctx.fillStyle = "#141618"; ctx.fill();
    ctx.beginPath(); ctx.arc(x, y, layout.r, 0, Math.PI * 2);
    ctx.fillStyle = tint(v); ctx.fill();
  }

  return { draw };
}
