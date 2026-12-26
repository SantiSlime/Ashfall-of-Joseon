import { fillRoundRect, makeAlphaSpriteTex, makeCanvasPair, makeGlowSpriteTex, makeRng } from './core.js';

export function buildOrganicTextures() {
  // 9. Woven Joseon Silk & Ramie Hanbok Cloth with Gureum-mun Cloud & Lotus Brocade Damask
  const clothPair = makeCanvasPair(
    256,
    (g, b, s) => {
      g.fillStyle = '#ece8e0';
      g.fillRect(0, 0, s, s);
      b.fillStyle = '#808080';
      b.fillRect(0, 0, s, s);
      // Fine warp/weft silk threads + subtle diagonal damask twill
      for (let i = 0; i < s; i += 3) {
        g.fillStyle = i % 6 === 0 ? 'rgba(255,255,255,0.16)' : 'rgba(0,0,0,0.07)';
        g.fillRect(i, 0, 1.4, s);
        g.fillRect(0, i, s, 1.4);
        b.fillStyle = i % 6 === 0 ? '#a8a8a8' : '#666666';
        b.fillRect(i, 0, 1.4, s);
        b.fillRect(0, i, s, 1.4);
      }
      g.strokeStyle = 'rgba(255,255,255,0.06)';
      g.lineWidth = 1;
      for (let d = -s; d < s * 2; d += 12) {
        g.beginPath();
        g.moveTo(d, 0);
        g.lineTo(d - s, s);
        g.stroke();
      }
      // Delicate Joseon Gureum-mun (auspicious cloud & 6-petal lotus medallion) woven damask
      for (let row = 0; row < 4; row++) {
        for (let col = 0; col < 4; col++) {
          const cx = col * 64 + (row % 2 === 1 ? 32 : 0) + 16;
          const cy = row * 64 + 32;
          for (const ox of [cx, cx - s, cx + s]) {
            // Outer delicate ring
            g.strokeStyle = 'rgba(255,255,255,0.16)';
            g.lineWidth = 1.6;
            b.strokeStyle = '#c8c8c8';
            b.lineWidth = 1.8;
            g.beginPath();
            g.arc(ox, cy, 17, 0, Math.PI * 2);
            g.stroke();
            b.beginPath();
            b.arc(ox, cy, 17, 0, Math.PI * 2);
            b.stroke();
            // 6 lotus petals inside medallion
            for (let p = 0; p < 6; p++) {
              const ang = (p / 6) * Math.PI * 2;
              const px = ox + Math.cos(ang) * 7.5;
              const py = cy + Math.sin(ang) * 7.5;
              g.fillStyle = 'rgba(255,252,244,0.12)';
              g.beginPath();
              g.arc(px, py, 4.4, 0, Math.PI * 2);
              g.fill();
              b.fillStyle = '#bababa';
              b.beginPath();
              b.arc(px, py, 4.2, 0, Math.PI * 2);
              b.fill();
            }
            // Subtle cloud-scroll curls flanking each medallion
            g.strokeStyle = 'rgba(255,255,255,0.12)';
            g.lineWidth = 1.3;
            g.beginPath();
            g.arc(ox + 22, cy - 8, 5, Math.PI * 0.2, Math.PI * 1.65);
            g.stroke();
            g.beginPath();
            g.arc(ox - 22, cy + 8, 5, Math.PI * 1.2, Math.PI * 2.65);
            g.stroke();
          }
        }
      }
    },
    3,
    3,
    { strength: 1.75, minR: 0.50, maxR: 0.86 }
  );

  // 10. Joseon Mountain Tiger Striped Fur Texture (organic tawny fur + dark stripes)
  const tigerFurPair = makeCanvasPair(
    256,
    (g, b, s) => {
      const rng = makeRng(909);
      const gr = g.createLinearGradient(0, 0, 0, s);
      gr.addColorStop(0, '#c86d28');
      gr.addColorStop(0.65, '#df8838');
      gr.addColorStop(1, '#ecd6b4');
      g.fillStyle = gr;
      g.fillRect(0, 0, s, s);
      b.fillStyle = '#808080';
      b.fillRect(0, 0, s, s);

      // Organic jagged dark tiger stripes
      for (let x = 14; x < s; x += 28) {
        g.strokeStyle = '#1b110c';
        g.lineWidth = 7 + rng() * 5;
        g.beginPath();
        g.moveTo(x, 0);
        g.quadraticCurveTo(x + (rng() - 0.5) * 18, s * 0.45, x + (rng() - 0.5) * 14, s * 0.85);
        g.stroke();
      }
      // Fine hair strokes
      for (let i = 0; i < 1200; i++) {
        const x = rng() * s;
        const y = rng() * s;
        g.fillStyle = i % 2 ? 'rgba(255,220,170,0.16)' : 'rgba(24,14,8,0.18)';
        g.fillRect(x, y, 2, 7);
        b.fillStyle = i % 2 ? '#a8a8a8' : '#585858';
        b.fillRect(x, y, 2, 7);
      }
    },
    1,
    1,
    { strength: 1.8, minR: 0.72, maxR: 0.94 }
  );


  // 13. Painted Kohaku/Sanke River Koi Calico Scale Texture (pearl white + vermilion saddles + sumi spots)
  const koiCalicoPair = makeCanvasPair(
    256,
    (g, b, s) => {
      const rng = makeRng(1313);
      // Pearlescent ivory carp body
      const gr = g.createLinearGradient(0, 0, 0, s);
      gr.addColorStop(0, '#fff9ee');
      gr.addColorStop(0.5, '#f6ebd4');
      gr.addColorStop(1, '#fffaf2');
      g.fillStyle = gr;
      g.fillRect(0, 0, s, s);
      b.fillStyle = '#808080';
      b.fillRect(0, 0, s, s);

      // Vibrant vermilion-orange Kohaku dorsal blotches
      g.fillStyle = '#eb4b1f';
      const blotches = [
        [s * 0.28, s * 0.28, 44, 30, 0.25],
        [s * 0.62, s * 0.42, 52, 34, -0.18],
        [s * 0.44, s * 0.72, 38, 28, 0.14],
        [s * 0.84, s * 0.24, 28, 22, -0.22]
      ];
      for (const [cx, cy, rx, ry, rot] of blotches) {
        g.beginPath();
        g.ellipse(cx, cy, rx, ry, rot, 0, Math.PI * 2);
        g.fill();
      }
      // Deep sumi-ink Sanke spots
      g.fillStyle = '#1b1716';
      for (let i = 0; i < 6; i++) {
        g.beginPath();
        g.ellipse(24 + rng() * (s - 48), 24 + rng() * (s - 48), 9 + rng() * 8, 7 + rng() * 6, rng() * 3, 0, Math.PI * 2);
        g.fill();
      }
      // Delicate translucent overlapping anime fish scales
      g.strokeStyle = 'rgba(255, 255, 255, 0.34)';
      g.lineWidth = 1.4;
      b.strokeStyle = '#bcbcbc';
      b.lineWidth = 1.6;
      for (let y = 0; y < s; y += 14) {
        const off = ((y / 14) % 2) * 8;
        for (let x = -8; x < s + 16; x += 16) {
          g.beginPath();
          g.arc(x + off, y, 8, 0, Math.PI);
          g.stroke();
          b.beginPath();
          b.arc(x + off, y, 8, 0, Math.PI);
          b.stroke();
        }
      }
    },
    1,
    1,
    { strength: 1.4, minR: 0.18, maxR: 0.42 }
  );

  // 14. Layered Snowy Crane Plumage Texture
  const craneFeatherPair = makeCanvasPair(
    256,
    (g, b, s) => {
      const gr = g.createLinearGradient(0, 0, 0, s);
      gr.addColorStop(0, '#ffffff');
      gr.addColorStop(0.75, '#eef3f7');
      gr.addColorStop(1, '#dce5ee');
      g.fillStyle = gr;
      g.fillRect(0, 0, s, s);
      b.fillStyle = '#888888';
      b.fillRect(0, 0, s, s);

      for (let y = 0; y < s; y += 16) {
        const off = ((y / 16) % 2) * 10;
        for (let x = -10; x < s + 20; x += 20) {
          g.strokeStyle = 'rgba(130, 154, 178, 0.28)';
          g.lineWidth = 1.5;
          g.beginPath();
          g.arc(x + off, y, 10, 0.1 * Math.PI, 0.9 * Math.PI);
          g.stroke();
          b.strokeStyle = '#bababa';
          b.lineWidth = 1.8;
          b.beginPath();
          b.arc(x + off, y, 10, 0.1 * Math.PI, 0.9 * Math.PI);
          b.stroke();
        }
      }
    },
    1,
    1,
    { strength: 1.3, minR: 0.56, maxR: 0.84 }
  );

  // 15. Korean Mountain Roe Deer Tawny Dappled Fur Texture
  const deerCoatPair = makeCanvasPair(
    256,
    (g, b, s) => {
      const rng = makeRng(1515);
      const gr = g.createLinearGradient(0, 0, 0, s);
      gr.addColorStop(0, '#9c6334');
      gr.addColorStop(0.55, '#b87d48');
      gr.addColorStop(1, '#e8d7bc');
      g.fillStyle = gr;
      g.fillRect(0, 0, s, s);
      b.fillStyle = '#808080';
      b.fillRect(0, 0, s, s);

      // Subtle soft cream fawn dapples along the upper flanks
      g.fillStyle = 'rgba(248, 236, 214, 0.52)';
      for (let i = 0; i < 16; i++) {
        g.beginPath();
        g.ellipse(20 + rng() * (s - 40), 22 + rng() * (s * 0.45), 6 + rng() * 4, 4 + rng() * 3, 0, 0, Math.PI * 2);
        g.fill();
      }
      // Fine fur grain
      for (let i = 0; i < 800; i++) {
        const x = rng() * s;
        const y = rng() * s;
        g.fillStyle = i % 2 ? 'rgba(255,235,205,0.14)' : 'rgba(65,36,16,0.14)';
        g.fillRect(x, y, 2, 6);
        b.fillStyle = i % 2 ? '#9c9c9c' : '#646464';
        b.fillRect(x, y, 2, 6);
      }
    },
    1,
    1,
    { strength: 1.4, minR: 0.68, maxR: 0.92 }
  );


  // 17. Hand-Loomed Striped Joseon Market Awning Canvas (with gilded brocade trim band)
  const awningStripePair = makeCanvasPair(
    256,
    (g, b, s) => {
      g.fillStyle = '#f3e5c8';
      g.fillRect(0, 0, s, s);
      b.fillStyle = '#808080';
      b.fillRect(0, 0, s, s);
      // Alternating broad linen & woven stripe bands (white base tints cleanly via material color!)
      const stripes = 8;
      const sw = s / stripes;
      for (let i = 0; i < stripes; i++) {
        g.fillStyle = i % 2 === 0 ? '#ffffff' : '#d2c2a8';
        g.fillRect(i * sw, 0, sw, s);
        // Thin decorative stitching stripe along seam
        g.fillStyle = 'rgba(235, 198, 116, 0.65)';
        g.fillRect(i * sw, 0, 2, s);
        b.fillStyle = i % 2 === 0 ? '#989898' : '#707070';
        b.fillRect(i * sw, 0, sw, s);
      }
      // Fine cross-woven linen thread grid
      for (let y = 0; y < s; y += 4) {
        g.fillStyle = 'rgba(0,0,0,0.05)';
        g.fillRect(0, y, s, 1);
        b.fillStyle = y % 8 === 0 ? '#909090' : '#747474';
        b.fillRect(0, y, s, 1);
      }
      // Decorative lower eave border stripe
      g.fillStyle = '#e5be69';
      g.fillRect(0, s - 22, s, 7);
      g.fillStyle = '#f9efe0';
      g.fillRect(0, s - 13, s, 4);
    },
    1,
    1,
    { strength: 1.5, minR: 0.68, maxR: 0.92 }
  );

  // 18. Mulberry Cloth Merchant Shop Banner (Calligraphic Emblem + Vermilion Dojang Stamp)
  const shopBannerPair = makeCanvasPair(
    256,
    (g, b, s) => {
      const gr = g.createLinearGradient(0, 0, 0, s);
      gr.addColorStop(0, '#f4e6c8');
      gr.addColorStop(1, '#dfd0ae');
      g.fillStyle = gr;
      g.fillRect(0, 0, s, s);
      b.fillStyle = '#828282';
      b.fillRect(0, 0, s, s);
      // Ink frame
      g.strokeStyle = '#382a1e';
      g.lineWidth = 10;
      g.strokeRect(14, 14, s - 28, s - 28);
      g.strokeStyle = '#a83226';
      g.lineWidth = 3;
      g.strokeRect(24, 24, s - 48, s - 48);
      // Bold Sumukhwa calligraphic brush strokes (stylized Joseon market crest)
      g.fillStyle = '#1c1714';
      g.fillRect(58, 56, 140, 14);
      g.fillRect(118, 42, 20, 128);
      g.beginPath();
      g.arc(128, 118, 44, 0, Math.PI * 2);
      g.lineWidth = 14;
      g.strokeStyle = '#1c1714';
      g.stroke();
      g.fillRect(68, 174, 120, 12);
      // Vermilion Dojang square seal at lower right
      g.fillStyle = '#be2e24';
      g.fillRect(166, 196, 36, 36);
      g.strokeStyle = '#f6dfcb';
      g.lineWidth = 3;
      g.strokeRect(171, 201, 26, 26);
      // Woven cloth grain
      for (let y = 0; y < s; y += 5) {
        g.fillStyle = 'rgba(70,50,30,0.06)';
        g.fillRect(0, y, s, 1);
        b.fillStyle = y % 10 === 0 ? '#909090' : '#767676';
        b.fillRect(0, y, s, 1);
      }
    },
    1,
    1,
    { strength: 1.2, minR: 0.72, maxR: 0.94 }
  );


  // 20. Deeply Fissured Korean Red Pine (Sonamu / 소나무) Plated Bark
  const barkPair = makeCanvasPair(
    256,
    (g, b, s) => {
      const rng = makeRng(2020);
      // Warm reddish-brown cinnamon inner bark base
      g.fillStyle = '#4e2f20';
      g.fillRect(0, 0, s, s);
      b.fillStyle = '#2a2a2a';
      b.fillRect(0, 0, s, s);

      // Interlocking vertical bark plates with dark shadow fissures
      const cols = 10;
      const colW = s / cols;
      for (let c = 0; c < cols; c++) {
        let y = -16 + rng() * 16;
        while (y < s + 20) {
          const h = 34 + rng() * 52;
          const w = colW * (0.76 + rng() * 0.2);
          const px = c * colW + (colW - w) * 0.5 + (rng() - 0.5) * 3;
          const warmR = 96 + Math.round(rng() * 44);
          const warmG = 58 + Math.round(rng() * 28);
          const warmB = 38 + Math.round(rng() * 18);
          const gr = g.createLinearGradient(px, y, px + w, y + h);
          gr.addColorStop(0, `rgb(${warmR + 18},${warmG + 12},${warmB + 6})`);
          gr.addColorStop(0.55, `rgb(${warmR},${warmG},${warmB})`);
          gr.addColorStop(1, `rgb(${warmR - 26},${warmG - 18},${warmB - 14})`);
          g.fillStyle = gr;
          fillRoundRect(g, px, y, w, h - 4, 4);

          const bv = 165 + Math.round(rng() * 68);
          b.fillStyle = `rgb(${bv},${bv},${bv})`;
          fillRoundRect(b, px + 1, y + 1, w - 2, h - 6, 4);

          // Horizontal peeling scale flecks on each pine plate
          for (let f = 0; f < 5; f++) {
            g.fillStyle = f % 2 ? 'rgba(22,12,8,0.28)' : 'rgba(182,128,84,0.22)';
            g.fillRect(px + 2, y + 5 + rng() * Math.max(4, h - 12), Math.max(4, w - 4), 2);
          }
          y += h;
        }
      }
      // Delicate jade-green lichen & mountain moss patches tucked in fissures
      for (let m = 0; m < 18; m++) {
        g.fillStyle = `rgba(82, 112, 64, ${0.18 + rng() * 0.22})`;
        g.beginPath();
        g.arc(rng() * s, rng() * s, 5 + rng() * 10, 0, Math.PI * 2);
        g.fill();
      }
    },
    2,
    4,
    { strength: 3.4, minR: 0.72, maxR: 0.96 }
  );


  const glowSpriteTex = makeGlowSpriteTex();

  // 22. Painted Botanical Korean Red Pine Needle Fan Card (alpha-cutout silhouette for airy hero canopies)
  const leafCardPine = makeAlphaSpriteTex(256, (g, s) => {
    const rng = makeRng(2201);
    const cx = s * 0.5;
    const cy = s * 0.54;
    // Clustered needle fans radiating from 5 sub-twigs
    const hubs = [
      [cx, cy, 62],
      [cx - 48, cy - 18, 48],
      [cx + 50, cy - 16, 48],
      [cx - 26, cy - 52, 44],
      [cx + 30, cy - 48, 44],
      [cx, cy + 28, 42]
    ];
    for (const [hx, hy, rad] of hubs) {
      for (let i = 0; i < 42; i++) {
        const a = (i / 42) * Math.PI * 2 + (rng() - 0.5) * 0.16;
        const len = rad * (0.68 + rng() * 0.42);
        const shade = Math.round(rng() * 34);
        g.strokeStyle = `rgba(${34 + shade}, ${76 + shade}, ${44 + Math.round(shade * 0.6)}, 0.96)`;
        g.lineWidth = 2.6 + rng() * 1.8;
        g.lineCap = 'round';
        g.beginPath();
        g.moveTo(hx, hy);
        g.lineTo(hx + Math.cos(a) * len, hy + Math.sin(a) * len);
        g.stroke();
      }
      // Sunlit tip highlights on upper needles
      for (let i = 0; i < 16; i++) {
        const a = -Math.PI * 0.9 + rng() * Math.PI * 0.8;
        const len = rad * (0.55 + rng() * 0.35);
        g.strokeStyle = 'rgba(112, 168, 86, 0.82)';
        g.lineWidth = 2.0;
        g.beginPath();
        g.moveTo(hx + Math.cos(a) * len * 0.4, hy + Math.sin(a) * len * 0.4);
        g.lineTo(hx + Math.cos(a) * len, hy + Math.sin(a) * len);
        g.stroke();
      }
    }
  });

  // 23. Painted Joseon Cherry Blossom & Petal Cluster Card (alpha-cutout sakura sprays)
  const leafCardBlossom = makeAlphaSpriteTex(256, (g, s) => {
    const rng = makeRng(2301);
    const drawSakura = (x, y, r, rot) => {
      g.save();
      g.translate(x, y);
      g.rotate(rot);
      for (let p = 0; p < 5; p++) {
        const a = (p / 5) * Math.PI * 2;
        g.save();
        g.rotate(a);
        const gr = g.createLinearGradient(0, 0, 0, -r);
        gr.addColorStop(0, '#f38db0');
        gr.addColorStop(0.55, '#fcc8dc');
        gr.addColorStop(1, '#fff2f7');
        g.fillStyle = gr;
        g.beginPath();
        g.moveTo(0, -r * 0.12);
        g.quadraticCurveTo(-r * 0.42, -r * 0.55, -r * 0.14, -r);
        g.lineTo(0, -r * 0.84);
        g.lineTo(r * 0.14, -r);
        g.quadraticCurveTo(r * 0.42, -r * 0.55, 0, -r * 0.12);
        g.closePath();
        g.fill();
        g.restore();
      }
      g.fillStyle = '#e05784';
      g.beginPath();
      g.arc(0, 0, r * 0.16, 0, Math.PI * 2);
      g.fill();
      g.restore();
    };
    // Soft pink blossom cloud core + crisp outer 5-petal flowers
    for (let i = 0; i < 24; i++) {
      const a = rng() * Math.PI * 2;
      const dist = Math.sqrt(rng()) * 78;
      const bx = s * 0.5 + Math.cos(a) * dist;
      const by = s * 0.5 + Math.sin(a) * dist;
      drawSakura(bx, by, 18 + rng() * 16, rng() * Math.PI * 2);
    }
  });

  // 24. Painted Lanceolate Joseon Bamboo Frond Cluster Card
  const leafCardBamboo = makeAlphaSpriteTex(256, (g, s) => {
    const rng = makeRng(2401);
    const cx = s * 0.5;
    const cy = s * 0.56;
    for (let i = 0; i < 34; i++) {
      const a = (i / 34) * Math.PI * 2 + (rng() - 0.5) * 0.25;
      const len = 58 + rng() * 48;
      const w = 8 + rng() * 5;
      const ox = cx + (rng() - 0.5) * 44;
      const oy = cy + (rng() - 0.5) * 44;
      g.save();
      g.translate(ox, oy);
      g.rotate(a);
      const gr = g.createLinearGradient(0, 0, len, 0);
      gr.addColorStop(0, '#2a5a32');
      gr.addColorStop(0.55, '#4b8f4c');
      gr.addColorStop(1, '#8cc866');
      g.fillStyle = gr;
      g.beginPath();
      g.moveTo(0, 0);
      g.quadraticCurveTo(len * 0.42, -w, len, 0);
      g.quadraticCurveTo(len * 0.42, w, 0, 0);
      g.closePath();
      g.fill();
      g.restore();
    }
  });

  // 25. Persistent Combat Ground Decal: Blue Dragon Celadon Frost Crystal Rune
  const decalFrost = makeAlphaSpriteTex(256, (g, s) => {
    const c = s * 0.5;
    const gr = g.createRadialGradient(c, c, 6, c, c, c * 0.94);
    gr.addColorStop(0, 'rgba(186, 255, 245, 0.85)');
    gr.addColorStop(0.42, 'rgba(92, 224, 200, 0.48)');
    gr.addColorStop(0.78, 'rgba(42, 130, 140, 0.16)');
    gr.addColorStop(1, 'rgba(20, 70, 90, 0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, s, s);
    g.strokeStyle = 'rgba(224, 255, 252, 0.92)';
    g.lineCap = 'round';
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      g.lineWidth = i % 2 === 0 ? 3.2 : 2.0;
      g.beginPath();
      g.moveTo(c, c);
      g.lineTo(c + Math.cos(a) * 104, c + Math.sin(a) * 104);
      g.stroke();
      // Crystalline side barbs
      for (const frac of [0.46, 0.72]) {
        const px = c + Math.cos(a) * 104 * frac;
        const py = c + Math.sin(a) * 104 * frac;
        for (const side of [-0.62, 0.62]) {
          g.beginPath();
          g.moveTo(px, py);
          g.lineTo(px + Math.cos(a + side) * 22, py + Math.sin(a + side) * 22);
          g.stroke();
        }
      }
    }
    g.lineWidth = 2.2;
    g.beginPath();
    g.arc(c, c, 54, 0, Math.PI * 2);
    g.stroke();
  });

  // 26. Persistent Combat Ground Decal: White Tiger / Kiln Charred Cinder Scorch Ring
  const decalScorch = makeAlphaSpriteTex(256, (g, s) => {
    const rng = makeRng(2601);
    const c = s * 0.5;
    const gr = g.createRadialGradient(c, c, 8, c, c, c * 0.94);
    gr.addColorStop(0, 'rgba(18, 10, 8, 0.94)');
    gr.addColorStop(0.54, 'rgba(34, 16, 12, 0.72)');
    gr.addColorStop(0.82, 'rgba(20, 12, 10, 0.25)');
    gr.addColorStop(1, 'rgba(12, 8, 8, 0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, s, s);
    // Glowing volcanic ember fissures radiating from center
    for (let i = 0; i < 12; i++) {
      let x = c;
      let y = c;
      let a = (i / 12) * Math.PI * 2 + (rng() - 0.5) * 0.25;
      g.strokeStyle = i % 2 === 0 ? 'rgba(255, 134, 52, 0.94)' : 'rgba(251, 191, 36, 0.82)';
      g.lineWidth = 3.2;
      g.beginPath();
      g.moveTo(x, y);
      for (let st = 0; st < 5; st++) {
        a += (rng() - 0.5) * 0.55;
        x += Math.cos(a) * (15 + rng() * 8);
        y += Math.sin(a) * (15 + rng() * 8);
        g.lineTo(x, y);
      }
      g.stroke();
    }
  });

  // 27. Persistent Combat Ground Decal: Shattered Flagstone Impact Crack Ring
  const decalCrack = makeAlphaSpriteTex(256, (g, s) => {
    const rng = makeRng(2701);
    const c = s * 0.5;
    const gr = g.createRadialGradient(c, c, 4, c, c, c * 0.88);
    gr.addColorStop(0, 'rgba(24, 20, 16, 0.74)');
    gr.addColorStop(0.65, 'rgba(24, 20, 16, 0.26)');
    gr.addColorStop(1, 'rgba(24, 20, 16, 0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, s, s);
    for (let i = 0; i < 11; i++) {
      let x = c;
      let y = c;
      let a = (i / 11) * Math.PI * 2 + (rng() - 0.5) * 0.22;
      g.strokeStyle = 'rgba(14, 11, 10, 0.94)';
      g.lineWidth = 3.6;
      g.beginPath();
      g.moveTo(x, y);
      for (let st = 0; st < 5; st++) {
        a += (rng() - 0.5) * 0.45;
        x += Math.cos(a) * 19;
        y += Math.sin(a) * 19;
        g.lineTo(x, y);
      }
      g.stroke();
      g.strokeStyle = 'rgba(246, 213, 142, 0.42)';
      g.lineWidth = 1.4;
      g.stroke();
    }
  });

  // 28. Sumukhwa Calligraphy Dry-Brush Weapon Slash Ribbon Texture (streaked bristle fibers along U + sharp leading edge!)
  const brushSlash = makeAlphaSpriteTex(256, (g, s) => {
    const rng = makeRng(2801);
    // Horizontal tapered wash core (V = radial blade width, U = arc sweep progression)
    for (let b = 0; b < 36; b++) {
      const yBase = s * (0.14 + (b / 35) * 0.72);
      const thickness = 3 + rng() * 9;
      const startX = rng() * s * 0.12;
      const endX = s * (0.78 + rng() * 0.22);
      const gr = g.createLinearGradient(startX, yBase, endX, yBase);
      const isInkStreak = b % 5 === 0 || b < 4 || b > 31;
      const lum = isInkStreak ? 38 : 235 + Math.round(rng() * 20);
      const peakAlpha = isInkStreak ? 0.72 : 0.88;
      gr.addColorStop(0, `rgba(${lum},${lum},${lum},0)`);
      gr.addColorStop(0.18, `rgba(${lum},${lum},${lum},${peakAlpha * 0.75})`);
      gr.addColorStop(0.68, `rgba(${lum},${lum},${lum},${peakAlpha})`);
      gr.addColorStop(0.92, `rgba(${lum},${lum},${lum},${peakAlpha * 0.55})`);
      gr.addColorStop(1, `rgba(${lum},${lum},${lum},0)`);
      g.strokeStyle = gr;
      g.lineWidth = thickness;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(startX, yBase + (rng() - 0.5) * 6);
      g.quadraticCurveTo(s * 0.52, yBase + (rng() - 0.5) * 14, endX, yBase + (rng() - 0.5) * 8);
      g.stroke();
    }
    // Razor-bright outer crescent rim highlight along V ~ 0.82
    const edgeGr = g.createLinearGradient(0, 0, s, 0);
    edgeGr.addColorStop(0, 'rgba(255,255,255,0)');
    edgeGr.addColorStop(0.25, 'rgba(255,255,255,0.95)');
    edgeGr.addColorStop(0.82, 'rgba(255,255,255,1.0)');
    edgeGr.addColorStop(1, 'rgba(255,255,255,0)');
    g.strokeStyle = edgeGr;
    g.lineWidth = 7;
    g.beginPath();
    g.moveTo(s * 0.04, s * 0.80);
    g.quadraticCurveTo(s * 0.52, s * 0.86, s * 0.97, s * 0.78);
    g.stroke();
  });

  // 29. Sumukhwa Ink-Splatter & Calligraphy Burst Sprite (for heavy combat impacts & Boss Executions!)
  const brushInkSplatter = makeAlphaSpriteTex(256, (g, s) => {
    const rng = makeRng(2901);
    const c = s * 0.5;
    // Center ragged brush stamp
    const coreGr = g.createRadialGradient(c, c, 4, c, c, 54);
    coreGr.addColorStop(0, 'rgba(20, 16, 15, 0.96)');
    coreGr.addColorStop(0.65, 'rgba(28, 22, 20, 0.82)');
    coreGr.addColorStop(1, 'rgba(20, 16, 15, 0)');
    g.fillStyle = coreGr;
    g.beginPath();
    g.arc(c, c, 54, 0, Math.PI * 2);
    g.fill();
    // Dynamic flung calligraphy streaks & droplets
    for (let i = 0; i < 28; i++) {
      const ang = (i / 28) * Math.PI * 2 + (rng() - 0.5) * 0.25;
      const r0 = 18 + rng() * 24;
      const r1 = 56 + rng() * 64;
      g.strokeStyle = `rgba(18, 14, 14, ${0.72 + rng() * 0.26})`;
      g.lineWidth = 2.5 + rng() * 6.5;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(c + Math.cos(ang) * r0, c + Math.sin(ang) * r0);
      g.lineTo(c + Math.cos(ang) * r1, c + Math.sin(ang) * r1);
      g.stroke();
      // Flung ink droplet beyond stroke tip
      const dr = r1 + 6 + rng() * 14;
      g.fillStyle = `rgba(16, 12, 12, ${0.78 + rng() * 0.22})`;
      g.beginPath();
      g.ellipse(c + Math.cos(ang) * dr, c + Math.sin(ang) * dr, 3 + rng() * 5, 1.8 + rng() * 3, ang, 0, Math.PI * 2);
      g.fill();
    }
  });

  // 30. Sculpted 512px Hanbok Cloth Fold & Jeogori/Dopo Pleat Normal Map
  const hanbokFoldPair = makeCanvasPair(
    512,
    (g, b, s) => {
      g.fillStyle = '#e8e2d8';
      g.fillRect(0, 0, s, s);
      b.fillStyle = '#808080';
      b.fillRect(0, 0, s, s);
      // Graceful vertical drapery pleats + diagonal Jeogori lapel tension creases
      for (let i = 0; i < 14; i++) {
        const px = (i / 14) * s;
        const w = s / 14;
        const bg = b.createLinearGradient(px, 0, px + w, 0);
        bg.addColorStop(0, '#5a5a5a');
        bg.addColorStop(0.28, '#c8c8c8');
        bg.addColorStop(0.55, '#ececec');
        bg.addColorStop(0.84, '#707070');
        bg.addColorStop(1, '#5a5a5a');
        b.fillStyle = bg;
        b.fillRect(px, 0, w + 1, s);
      }
      // Subtle woven silk cross-grain & diagonal waist-sash gather folds
      for (let y = 0; y < s; y += 6) {
        b.fillStyle = y % 12 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)';
        b.fillRect(0, y, s, 2);
      }
      for (let d = 0; d < 10; d++) {
        const y0 = s * (0.12 + d * 0.085);
        b.strokeStyle = d % 2 === 0 ? 'rgba(245,245,245,0.22)' : 'rgba(35,35,35,0.20)';
        b.lineWidth = 10;
        b.beginPath();
        b.moveTo(0, y0);
        b.quadraticCurveTo(s * 0.5, y0 + 28, s, y0 - 12);
        b.stroke();
      }
    },
    1,
    1,
    { strength: 3.1, minR: 0.56, maxR: 0.78, hiRes: true }
  );

  return {
    bark: barkPair.map,
    barkNormal: barkPair.normalMap,
    barkRough: barkPair.roughnessMap,
    cloth: clothPair.map,
    clothBump: clothPair.bumpMap,
    clothNormal: clothPair.normalMap,
    clothRough: clothPair.roughnessMap,
    hanbokFoldNormal: hanbokFoldPair.normalMap,
    awningStripe: awningStripePair.map,
    awningStripeNormal: awningStripePair.normalMap,
    shopBanner: shopBannerPair.map,
    shopBannerNormal: shopBannerPair.normalMap,
    tigerFur: tigerFurPair.map,
    tigerFurNormal: tigerFurPair.normalMap,
    koiCalico: koiCalicoPair.map,
    koiCalicoNormal: koiCalicoPair.normalMap,
    craneFeather: craneFeatherPair.map,
    craneFeatherNormal: craneFeatherPair.normalMap,
    deerCoat: deerCoatPair.map,
    deerCoatNormal: deerCoatPair.normalMap,
    glow: glowSpriteTex,
    leafCardPine,
    leafCardBlossom,
    leafCardBamboo,
    decalFrost,
    decalScorch,
    decalCrack,
    brushSlash,
    brushInkSplatter
  };
}
