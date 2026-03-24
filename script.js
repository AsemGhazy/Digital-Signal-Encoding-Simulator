// ----------------------- Encoding Functions -----------------------

function encodeNRZL(bits) {
  return bits.map(b => { const l = b ? 1 : -1; return [l, l]; });
}

function encodeNRZI(bits) {
  let lv = 1;
  return bits.map(b => { if (b) lv = -lv; return [lv, lv]; });
}

function bipolar(bits, zero) {
  let p = 1;
  return bits.map(b => {
    if (b === zero) return [0, 0];
    const v = p; p = -p; return [v, v];
  });
}
const encodeAMI           = bits => bipolar(bits, 0);
const encodePseudoternary = bits => bipolar(bits, 1);

function encodeManchester(bits) {
  return bits.map(b => b ? [-1, 1] : [1, -1]);
}

function encodeDiffManchester(bits) {
  let h = 1;
  return bits.map(b => {
    if (!b) h = -h;
    const pair = [h, -h]; h = -h; return pair;
  });
}

function encodeB8ZS(bits) {
  const out = []; let p = 1, i = 0;
  while (i < bits.length) {
    if (i + 7 < bits.length && bits.slice(i, i + 8).every(b => !b)) {
      const lp = -p;
      (lp === 1 ? [0,0,0,1,-1,0,-1,1] : [0,0,0,-1,1,0,1,-1])
        .forEach(v => out.push([v, v]));
      p = lp; i += 8;
    } else {
      if (!bits[i]) out.push([0, 0]);
      else { out.push([p, p]); p = -p; }
      i++;
    }
  }
  return out;
}

function encodeHDB3(bits) {
  const out = new Array(bits.length).fill(0);
  let p = 1, lp = 0, cnt = 0, i = 0;
  while (i < bits.length) {
    if (i + 3 < bits.length && bits.slice(i, i + 4).every(b => !b)) {
      const V = lp;
      if (cnt % 2 === 1) { out[i+3] = V; }
      else               { out[i] = -V; out[i+3] = V; }
      lp = V; p = -V; cnt = 0; i += 4;
    } else {
      if (bits[i]) { out[i] = p; lp = p; p = -p; cnt++; }
      i++;
    }
  }
  return out.map(v => [v, v]);
}
//-------------------------------------------------------------------------------
const C = {
  bg: '#13161e', grid: '#1e2130', zero: '#5a5a6e',
  zeroLine: '#252836', axis: '#2e3248', label: '#5a5e72',
  pos: '#3a8fc7', neg: '#c0392b',
};

function yOf(lv, hi, mid, lo) { return lv === 1 ? hi : lv === -1 ? lo : mid; }
function colorOf(lv) { return lv === 1 ? C.pos : lv === -1 ? C.neg : C.zero; }

function drawWaveform(canvas, segs, bits) {
  const dpr = window.devicePixelRatio || 1;
  const W = canvas.clientWidth || 800, H = canvas.clientHeight || 140;
  canvas.width = W * dpr; canvas.height = H * dpr;
  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);

  const PL = 38, PR = 12, PT = 16, PB = 26;
  const pw = W - PL - PR, ph = H - PT - PB;
  const mid = PT + ph / 2, hi = PT + ph * .08, lo = PT + ph * .92;

  ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = C.grid; ctx.lineWidth = .5;
  [hi, mid, lo].forEach(y => { ctx.beginPath(); ctx.moveTo(PL,y); ctx.lineTo(W-PR,y); ctx.stroke(); });

  ctx.font = '9px Share Tech Mono,monospace'; ctx.textAlign = 'right';
  [['+V', hi, C.pos], ['0', mid, C.label], ['−V', lo, C.neg]]
    .forEach(([t, y, c]) => { ctx.fillStyle = c; ctx.fillText(t, PL-4, y+3); });

  ctx.strokeStyle = C.zeroLine; ctx.lineWidth = .8; ctx.setLineDash([4,5]);
  ctx.beginPath(); ctx.moveTo(PL, mid); ctx.lineTo(W-PR, mid); ctx.stroke();
  ctx.setLineDash([]);

  const n = bits.length, bw = pw / n, hw = bw / 2;

  ctx.strokeStyle = C.grid; ctx.lineWidth = .5;
  for (let b = 1; b < n; b++) {
    const x = PL + b * bw;
    ctx.beginPath(); ctx.moveTo(x, PT); ctx.lineTo(x, PT+ph); ctx.stroke();
  }

  const pts = [];
  for (let b = 0; b < n; b++) {
    pts.push({ x: PL + b*bw,    lv: segs[b][0] });
    pts.push({ x: PL + b*bw+hw, lv: segs[b][1] });
  }
  pts.push({ x: PL + n*bw, lv: pts[pts.length-1].lv });

  ctx.lineWidth = 2.5;
  for (let i = 0; i < pts.length - 1; i++) {
    const { x, lv } = pts[i], nx = pts[i+1].x, nlv = pts[i+1].lv;
    const y1 = yOf(lv, hi, mid, lo), y2 = yOf(nlv, hi, mid, lo);
    ctx.strokeStyle = colorOf(lv);
    ctx.beginPath(); ctx.moveTo(x, y1); ctx.lineTo(nx, y1); ctx.stroke();
    if (y1 !== y2) {
      ctx.strokeStyle = C.zero;
      ctx.beginPath(); ctx.moveTo(nx, y1); ctx.lineTo(nx, y2); ctx.stroke();
    }
  }

  ctx.font = '9px Share Tech Mono,monospace'; ctx.textAlign = 'center';
  for (let b = 0; b < n; b++) {
    ctx.fillStyle = bits[b] ? C.pos : C.neg;
    ctx.fillText(bits[b], PL + b*bw + hw, H-7);
  }

  ctx.strokeStyle = C.axis; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(PL, PT+ph); ctx.lineTo(W-PR, PT+ph); ctx.stroke();
}

//-------------------------------------------------------------------------------
const ENCODINGS = [
  { id: 'nrzl',           name: 'NRZ-L',                desc: 'Non-Return to Zero – Level',            fn: encodeNRZL           },
  { id: 'nrzi',           name: 'NRZ-I',                desc: 'Non-Return to Zero – Inverted on 1s',   fn: encodeNRZI           },
  { id: 'ami',            name: 'AMI',                  desc: 'Bipolar – Alternate Mark Inversion',    fn: encodeAMI            },
  { id: 'pseudo',         name: 'Pseudoternary',        desc: 'Bipolar – Inverse of AMI',              fn: encodePseudoternary  },
  { id: 'manchester',     name: 'Manchester',           desc: 'Biphase – IEEE 802.3',                  fn: encodeManchester     },
  { id: 'diffmanchester', name: 'Differential Manchester', desc: 'Biphase Differential – IEEE 802.5', fn: encodeDiffManchester },
  { id: 'b8zs',           name: 'B8ZS',                desc: 'Bipolar with 8-Zeros Substitution',     fn: encodeB8ZS           },
  { id: 'hdb3',           name: 'HDB3',                desc: 'High Density Bipolar 3 Zeros',          fn: encodeHDB3           },
];
//-------------------------------------------------------------------------------
function generateEncodings(bitString) {
  const bits = bitString.split('').map(Number);
  const output = document.getElementById('output');
  output.innerHTML = '';
  const grid = document.createElement('div');
  grid.className = 'encodings-grid';
  output.appendChild(grid);

  ENCODINGS.forEach((enc, idx) => {
    const card = document.createElement('div');
    card.className = 'enc-card'; card.id = 'card-' + enc.id;
    card.innerHTML = `
      <div class="enc-card-header">
        <span class="enc-name">${enc.name}</span>
        <span class="enc-desc">${enc.desc}</span>
      </div>
      <div class="enc-canvas-wrap">
        <canvas style="width:100%;height:130px;display:block"></canvas>
      </div>
      <div class="bit-strip">
        ${bits.map(b => `<div class="bit-cell ${b?'one':'zero'}">${b}</div>`).join('')}
      </div>`;
    grid.appendChild(card);

    const segs = enc.fn(bits);
    setTimeout(() => requestAnimationFrame(() => {
      card.classList.add('visible');
      drawWaveform(card.querySelector('canvas'), segs, bits);
    }), idx * 70);
  });
}

function redrawAll(bitString) {
  if (!bitString) return;
  const bits = bitString.split('').map(Number);
  ENCODINGS.forEach(enc => {
    const canvas = document.querySelector(`#card-${enc.id} canvas`);
    if (canvas) drawWaveform(canvas, enc.fn(bits), bits);
  });
}

document.addEventListener('DOMContentLoaded', () => {
  const input = document.getElementById('bitInput');
  const btn   = document.getElementById('btnGenerate');
  const err   = document.getElementById('errorMsg');
  let lastBits = '';

  function tryGenerate() {
    const val = input.value.trim();
    const ok  = /^[01]{8}$/.test(val);
    input.classList.toggle('error', !ok);
    err.classList.toggle('visible', !ok);
    if (!ok) return;
    lastBits = val;
    generateEncodings(val);
  }

  btn.addEventListener('click', tryGenerate);
  input.addEventListener('keydown', e => e.key === 'Enter' && tryGenerate());
  input.addEventListener('input', () => {
    input.classList.remove('error'); err.classList.remove('visible');
  });

  let t;
  window.addEventListener('resize', () => { clearTimeout(t); t = setTimeout(() => redrawAll(lastBits), 120); });

  input.value = '10110011';
  tryGenerate();
});