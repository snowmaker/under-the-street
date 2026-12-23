// Window interiors, storefront lettering and the painted garden all live on
// one locally drawn atlas. Keys are in cells, with a thin gutter for mipmaps.
import * as T from 'three';
import { canvas, texture, TAU, PI, v, HALF } from './geometry.js';
import { mkrng } from './simulation.js';

const dim = 2048,
  cell = 256;
export function tile(index, cols = 1, rows = 1) {
  const x = (index % 8) * cell,
    y = Math.floor(index / 8) * cell;
  return [(cols * cell - 6) / dim, (rows * cell - 6) / dim, (x + 3) / dim, 1 - (y + rows * cell - 3) / dim];
}
function windowInterior(g, t, n, F, r) {
  const night = F.dark || F.dusk || F.hill;
  const lit = F.hill ? n % 5 === 0 || n === 2 : night && n % 4 !== 1 && n !== 3;
  const dawn = F.hill;
  const light = lit
    ? n % 3 === 1
      ? '#ffd398'
      : n % 3 === 0
        ? '#ffe3b4'
        : '#eecd99'
    : night
      ? '#334050'
      : dawn
        ? '#8d9ca2'
        : '#93aaac';
  const shade = lit ? '#734326' : night ? '#0a101b' : '#1a2a34';
  const grad = g.createLinearGradient(0, 0, t * 0.26, t);
  grad.addColorStop(0, light);
  grad.addColorStop(0.54, lit ? '#d49b60' : night ? '#141b28' : '#526370');
  grad.addColorStop(1, shade);
  g.fillStyle = grad;
  g.fillRect(0, 0, t, t);
  // Reflections of the facing row vary by window, including its skyline.
  for (let i = 0; i < 5; i++) {
    g.fillStyle = lit ? '#8d603859' : night ? '#070a1266' : '#1728317e';
    const x = i * 54,
      y = t * (0.18 + r() * 0.45);
    g.fillRect(x, y, 55, t - y);
    g.fillRect(x - 3, y - 5, 63, 6);
    for (let j = 0; j < 5; j++)
      for (let a = 0; a < 3; a++) {
        g.fillStyle = lit ? '#86462c33' : r() < 0.2 ? '#f5cd702c' : '#0b161e33';
        g.fillRect(x + 5 + 16 * a, y + 10 + 26 * j, 10, 17);
      }
  }
  if (lit) {
    g.fillStyle = '#fffbd4';
    g.fillRect(18 + r() * 88, 23 + r() * 41, 51 + r() * 89, 6);
    g.fillStyle = 'rgba(72,40,20,.48)';
    g.fillRect(32 + r() * 120, 68, 19, 171);
    g.fillRect(3, 197, 250, 11);
  }
  if (n % 3 === 0 || n === 7) {
    const k = 2 + Math.floor(r() * 12);
    for (let i = 0; i < k; i++) {
      g.fillStyle = lit ? 'rgba(93,49,17,.37)' : 'rgba(204,194,168,.61)';
      g.fillRect(7, i * 13, 243, 9);
      g.fillStyle = 'rgba(0,0,0,.17)';
      g.fillRect(7, i * 13 + 9, 243, 4);
    }
  } else if (n % 4 === 2) {
    for (let j = 0; j < 9; j++) {
      g.fillStyle = j % 2 ? 'rgba(244,220,179,.25)' : 'rgba(238,233,204,.41)';
      for (let a = 0; a < 2; a++) g.fillRect(a ? 244 - j * 8 : 4 + j * 8, 0, 8, 256);
    }
  }
  // Glazing trim, cast top shade and interior mullions.
  g.fillStyle = 'rgba(9,15,20,.55)';
  g.fillRect(0, 0, t, 17);
  g.fillRect(0, 0, 12, t);
  g.fillRect(t - 7, 0, 7, t);
  g.fillStyle = night ? '#22242b' : '#6d726b';
  g.fillRect(4, t * 0.535, t, 7);
  if (n % 4 < 3) g.fillRect(t / 2 - 3, 0, 6, t);
  g.fillStyle = 'rgba(255,245,209,.26)';
  g.fillRect(6, 17, 3, 223);
}

function mural(g, w, h, r) {
  g.save();
  g.scale(w / 1024, h / 512);
  const shape = (col, poly) => {
    g.fillStyle = col;
    g.beginPath();
    for (const [x, y] of poly) g.lineTo(x, y);
    g.closePath();
    g.fill();
  };
  function ellipse(col, x, y, rx, ry = rx, rot = 0) {
    g.fillStyle = col;
    g.beginPath();
    g.ellipse(x, y, rx, ry, rot, 0, TAU);
    g.fill();
  }
  g.fillStyle = '#d29859';
  g.fillRect(0, 0, 1024, 512);
  ellipse('#f0c876', 560, 225, 224, 224);
  ellipse('#cf6544', 560, 225, 168, 168);
  for (let j = 0; j < 32; j++) {
    const a = (TAU * j) / 32,
      x = Math.cos(a),
      y = Math.sin(a);
    shape(j % 2 ? '#c77944' : '#e4af65', [
      [560 + x * 224, 225 + y * 224],
      [560 + x * 700, 225 + y * 700],
      [560 + Math.cos(a + 0.14) * 700, 225 + Math.sin(a + 0.14) * 700],
    ]);
  }
  for (let j = 0; j < 6; j++) {
    const p = [[0, 512]];
    for (let k = 0; k <= 48; k++) {
      const t = k / 48,
        y = 213 + 42 * j + 65 * Math.sin(8 * t + j * 0.85) + 32 * Math.sin(13 * t - 4 * j);
      p.push([t * 1024, y]);
    }
    p.push([1024, 512]);
    shape(['#794649', '#e3ab64', '#616849', '#409291', '#226167', '#143f42'][j], p);
  }
  function leaf(x, y, a, L, col) {
    g.save();
    g.translate(x, y);
    g.rotate(a);
    g.fillStyle = col;
    g.beginPath();
    g.moveTo(0, 0);
    g.bezierCurveTo(-0.4 * L, -0.38 * L, -0.24 * L, -0.82 * L, 0, -L);
    g.bezierCurveTo(0.095 * L, -0.46 * L, 0.43 * L, -0.33 * L, 0, 0);
    g.fill();
    shape('#b9a959', [
      [0, -L],
      [2, 0],
      [-4, 0],
    ]);
    g.restore();
  }
  for (let i = 0; i < 49; i++)
    leaf(r() * 1024, 557, r() * 2 - 1, 95 + 202 * r(), ['#216667', '#163d47', '#43806f'][i % 3]);
  function poppy(x, y, sc) {
    for (let i = 0; i < 7; i++) {
      const a = (i * TAU) / 7;
      ellipse(
        i % 2 ? '#bb4232' : '#e06e30',
        x + 48 * sc * Math.cos(a),
        y + 48 * sc * Math.sin(a),
        54 * sc,
        39 * sc,
        a,
      );
      ellipse('#f49833', x + 30 * sc * Math.cos(a), y + 30 * sc * Math.sin(a), 28 * sc, 19 * sc, a);
    }
    ellipse('#5e3c2f', x, y, 23 * sc);
    ellipse('#ffd779', x, y, 13 * sc);
  }
  for (let p of [
    [93, 343, 1.02],
    [33, 467, 0.78],
    [228, 461, 0.74],
    [962, 303, 0.94],
    [833, 405, 0.89],
    [638, 499, 0.53],
  ])
    poppy(...p);
  // Monarch, painted in broad brush shapes.
  g.save();
  g.translate(368, 176);
  g.rotate(-0.26);
  for (let side of [-1, 1]) {
    g.save();
    g.scale(side, 1);
    const wing = 'M0,0 Q66,-96 167,-119 Q194,-50 139,-2 Q117,18 81,14 Q154,50 91,106 Q41,132 9,37 Z';
    g.fillStyle = '#202d32';
    g.fill(new Path2D(wing));
    for (let [x, y, rx, ry, a] of [
      [82, -51, 77, 23, -0.62],
      [76, -16, 53, 12, -0.18],
      [57, 60, 44, 21, 0.99],
      [92, 40, 25, 12, 0.74],
    ]) {
      ellipse('#e37c31', x, y, rx, ry, a);
    }
    for (let j = 0; j < 10; j++) ellipse('#f8dda2', 161 - 37 * (j / 10) ** 2, -86 + j * 9, 4);
    g.restore();
  }
  ellipse('#1e2826', 0, 10, 11, 76);
  g.restore();
  for (let i = 0; i < 16000; i++) {
    g.fillStyle = r() < 0.5 ? 'rgba(55,32,15,.12)' : 'rgba(252,238,210,.19)';
    g.fillRect(1024 * r(), 512 * r(), r() * 4 + 1, r() * 3);
  }
  g.restore();
}
export function makeAtlas(F, paintSigns) {
  const r = mkrng(5489),
    c = canvas(dim, dim, (g) => {
      g.fillStyle = '#272931';
      g.fillRect(0, 0, dim, dim);
      function draw(index, w, h, fn) {
        const x = (index % 8) * cell,
          y = Math.floor(index / 8) * cell;
        g.save();
        g.translate(x, y);
        g.beginPath();
        g.rect(0, 0, w * cell, h * cell);
        g.clip();
        fn(g, w * cell, h * cell);
        g.restore();
      }
      for (let i = 0; i < 16; i++) draw(i, 1, 1, (g, w) => windowInterior(g, w, i, F, r));
      if (!F.dark) draw(16, 4, 2, (g, w, h) => mural(g, w, h, r));
      // Hand-lettered commercial signs. No real operators or business logos.
      const lines = [
        ['PANADERÍA', 'bread · coffee', '#704337', '#efe2b5'],
        ['FLORERÍA', 'flores frescas', '#1d5956', '#fbdcb8'],
        ['REPAIRS', 'auto · marine', '#363e40', '#d6c477'],
        ['WAREHOUSE', 'freight depot', '#323837', '#d7d0bf'],
        ['TEA HOUSE', 'fine teas', '#6a1d21', '#ffe39b'],
        ['NIGHT MARKET', 'open late', '#0c4b48', '#eddbbd'],
        ['NOODLES', 'dumplings', '#582422', '#ffb589'],
        ['BAKERY', 'fresh daily', '#124347', '#ffd872'],
        ['MARKET', 'groceries', '#154f48', '#fff8df'],
        ['LAUNDRY', 'wash & fold', '#314660', '#eee6d4'],
        ['CABLE CAR', 'Powell & Hyde', '#162724', '#fff3c8'],
        ['SLOW', 'road work', '#e78a2e', '#292421'],
      ];
      lines.forEach(([name, tag, bg, ink], i) => {
        const index = i < 2 ? 20 + i * 2 : i < 4 ? 28 + (i - 2) * 2 : 32 + (i - 4) * 2;
        draw(index, 2, 1, (g, w, h) => {
          g.fillStyle = bg;
          g.fillRect(0, 0, w, h);
          g.strokeStyle = ink;
          g.lineWidth = 6;
          g.strokeRect(12, 12, w - 24, h - 24);
          g.fillStyle = ink;
          g.textAlign = 'center';
          g.textBaseline = 'middle';
          g.font = '900 84px Arial, sans-serif';
          g.fillText(name, w / 2, h * 0.397, w * 0.86);
          g.font = 'bold 38px monospace';
          g.fillText(tag.toUpperCase(), w / 2, h * 0.753, w * 0.82);
        });
      });
      paintSigns?.(draw);
      // Dense variations in office glazing for distant towers.
      for (let t = 0; t < 4; t++)
        draw(48 + 2 * t, 2, 2, (g, w, h) => {
          const rows = 13,
            cols = 10;
          for (let j = 0; j < rows; j++)
            for (let i = 0; i < cols; i++) {
              const ww = w / cols,
                hh = h / rows,
                x = i * ww,
                y = j * hh;
              const on = r() < (t % 2 ? 0.4 : 0.58);
              g.fillStyle = ['#1d242b', '#282b2a', '#2c3338', '#1b2226'][t];
              g.fillRect(x, y, ww + 1, hh + 1);
              g.fillStyle = on
                ? ['#ffd69f', '#e9dabc', '#b9cde1', '#f4c685'][Math.floor(r() * 4)]
                : '#0a1119';
              g.globalAlpha = on ? 0.35 + r() * 0.64 : 0.32 + r() * 0.66;
              g.fillRect(x + 4, y + 5, ww - 5, hh - 11);
              g.globalAlpha = 1;
              if (on && r() < 0.8) {
                g.fillStyle = '#ffffff8a';
                g.fillRect(x + 9, y + 7, r() * 11 + 8, 1.72);
                g.fillStyle = '#0f192743';
                g.fillRect(x + 5 + r() * 19, y + 12, 13, r() * 17 + 9);
              }
            }
        });
    });
  const tex = texture(c, { aniso: 8 });
  const material = new T.MeshBasicMaterial({ map: tex, vertexColors: true });
  if (F.sunset || F.key === 'mission') dayWindows(material, F);
  return material;
}

// Glazing occupies just the top two rows of the sheet. Trace an
// inexpensive reflection across the road onto a run of low roofs and
// trolley wires. Sashes, lettering and the mural are opaque.
function dayWindows(material, F) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.windowSky = { value: new T.Color(F.fog ? 0xbaccd2 : F.rain ? 0x9aacba : 0x9ac2e1) };
    const code = 'varying vec3 facadePoint, facadeN;\n';
    shader.vertexShader =
      code +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      facadePoint=(modelMatrix*vec4(position,1.)).xyz;
      facadeN=mat3(modelMatrix)*normal;
    `,
      );
    shader.fragmentShader =
      code +
      'uniform vec3 windowSky;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      if(vMapUv.y>.75){
        vec3 incident=normalize(facadePoint-cameraPosition),n=normalize(facadeN);
        vec3 ray=reflect(incident,n);
        float facing=abs(dot(n,incident));
        float spread=min(168.,58./max(.15,abs(ray.x)));
        vec2 farWall=facadePoint.zy+spread*ray.zy;
        float at=farWall.x/24.6;
        float lot=floor(at);
        float kind=fract(34.7481*sin(5.73*lot+3.31));
        float roof=19.3+floor(kind*2.)*8.+kind*2.366;
        float glass=smoothstep(0.,.14,fract(at))*smoothstep(0.,.14,1.-fract(at));
        float silhouette=smoothstep(roof-.57,roof+.47,farWall.y+glass*.72);
        float sky=max(silhouette,smoothstep(.38,.78,ray.y))*.96;
        float m=length(fwidth(farWall));
        // A single span runs along the near house front. Fade fine
        // wires before they fall below a pixel.
        vec2 span=facadePoint.zy+ray.zy*(11./max(.14,abs(ray.x)));
        float height=span.y+1.73*cos(span.x*.092);
        float wire=min(abs(height-24.25),abs(height-25.82));
        float width=max(fwidth(height),.134);
        sky*=1.-(.44/(1.+width))*(1.-smoothstep(0.,width,wire));
        vec3 haze=mix(vec3(.067,.082,.088),windowSky,sky);
        haze=mix(haze,windowSky*.657,smoothstep(1.,8.,m)*.41);
        float amount=.092+.39*pow(1.-facing,3.);
        diffuseColor.rgb=mix(diffuseColor.rgb,haze,amount);
      }
    `,
      );
  };
}
