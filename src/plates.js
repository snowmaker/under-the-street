// Original pen-and-wash plates for the field notebook. Drawings use a shared
// ink, a translucent wash, and two line densities for cast and form shadows.
const ink = '#233d45',
  paper = '#f6f2e6',
  wash = '#c3cfc7',
  shade = 'url(#plateShade)',
  fine = 'url(#plateLines)';
const zinc = '#819591',
  sand = '#c5aa7d',
  blue = '#659bb6',
  gold = '#e9b73f',
  clay = '#b46748';
const repeat = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join('');
const stroke = (d, fill = 'none', w = 1.65, c = ink) =>
  '<path d="' + d + '" fill="' + fill + '" stroke="' + c + '" stroke-width="' + w + '"/>';
const mark = (d, w = 0.95, c = ink) => stroke(d, 'none', w, c);
const body = (d, c, shadow, w = 2) => stroke(d, c, w) + (shadow ? stroke(shadow, fine, 0) : '');
const oval = (x, y, a, b, c = paper, w = 1.55, col = ink) =>
  '<ellipse cx="' +
  x +
  '" cy="' +
  y +
  '" rx="' +
  a +
  '" ry="' +
  b +
  '" fill="' +
  c +
  '" stroke="' +
  col +
  '" stroke-width="' +
  w +
  '"/>';
const dot = (x, y, r = 1.3, c = ink) => oval(x, y, r, r, c, 0);
const group = (str, t, op = 1) => '<g transform="' + t + '" opacity="' + op + '">' + str + '</g>';
const at = (x, y, str, a = 0) => group(str, 'translate(' + x + ' ' + y + ') rotate(' + a + ')');
const draw = (d, c) => stroke(d, c, 0);
const stagger = (i, k) => Math.cos(i * k) * 2;
const shadow = (x, y, w, h = 4) => oval(x, y, w, h, shade, 0);
const turn = (x, y, deg, str) => group(str, 'rotate(' + deg + ' ' + x + ' ' + y + ')');
const pebbles = (x, y, n) =>
  repeat(n, (i) =>
    at(
      x + 7.7 * i + stagger(i, 23.89),
      y + stagger(i, 1.451) * 3.11,
      i % 3 === 0 ? stroke('M-3 0l1-3 4 1 1 3-5 1Z', wash, 1) : dot(0, 0, i % 2 ? 0.85 : 1.45),
      i * 25,
    ),
  );
const flange = (x, y, r, h, c, open = false) => {
  const a = h * 0.36;
  return at(
    x,
    y,
    stroke('M0 -' + h + 'h' + r + 'a' + a + ' ' + h + ' 0 0 1 0 ' + h * 2 + 'H0Z', c) +
      oval(0, 0, a, h, open ? c : shade) +
      (open
        ? oval(0, 0, a * 0.74, h * 0.728, ink, 1) + oval(1.42, 1.7, a * 0.56, h * 0.53, shade, 0.8, '#627879')
        : '') +
      repeat(8, (i) => {
        const t = ((i + 0.5) * Math.PI) / 4;
        return oval(Math.cos(t) * a * 0.834, Math.sin(t) * h * 0.856, 1.15, 1.8, paper, 0.96);
      }) +
      mark('M3 -' + (h - 2.3) + 'h' + (r - 2.8) + 'm.2 ' + (2 * h - 4.6) + 'H2.4', 0.93),
    0,
  );
};

function pipe(id) {
  const steam = id === 'steam',
    gas = id === 'gas';
  const c = gas ? gold : steam ? '#d6d5c3' : blue;
  const barrel =
    stroke('M61 60H267C282 60 283 119 267 119H61Z', c, 2) +
    stroke('M62 97H277l-3 14-7 8H62Z', fine, 0) +
    mark('M64 107H202m3 0h65M64 116H266M64 66H272', 0.82) +
    mark('M73 71H139m4 0H161m36 0H269', 3.4, paper) +
    flange(240, 89.5, 10, 34, c) +
    flange(234, 89.5, 6, 34, c) +
    flange(60, 89.5, 9, 34, c, true);
  if (steam) {
    const seams = repeat(7, (i) =>
      at(84 + i * 21, 0, mark('M0 60C12 68 16 105 0 119M3 60C15 68 19 105 3 119', 0.9)),
    );
    const wisps = repeat(3, (i) =>
      at(
        124 + 19 * i,
        i === 1 ? -11 : 1,
        mark('M9 69C-6 54 20 43 8 27Q-2 17 5 10', 1.8) + mark('M13 54Q21 47 17 36M3 28L0 22', 0.78),
      ),
    );
    return (
      shadow(172, 129, 115) +
      at(0, 8, barrel + seams + stroke('M87 61l8 0C110 64 110 119 95 119H86Q106 89 87 61Z', gold), -2) +
      at(9, -1, wisps) +
      mark('M115 42l-7-5m13-2l-3-11m66 19l9-6', 1.3)
    );
  }
  const gate =
    stroke('M131 77l6-28h43l10 27-3 23q-6 16-30 13t-27-14Z', c, 2) +
    draw('M136 89Q158 107 188 81L183 104Q158 125 132 100Z', fine) +
    oval(159.5, 84, 19, 17, c) +
    oval(159.5, 84, 14, 12, fine, 1.06) +
    repeat(6, (i) => turn(159.5, 84, i * 60, oval(159.5, 68.8, 1.1, 1.3, ink, 0.5))) +
    stroke('M131 44v12c8 7 49 7 57 0V44Z', c) +
    oval(159.5, 44, 28.5, 6, c) +
    stroke('M143 45v-7q20-6 32 0v7q-16 5-32 0Z', zinc) +
    oval(159, 38, 16, 3.3, paper) +
    stroke('M154 37V14h10v23q-5 3-10 0Z', zinc) +
    repeat(4, (i) => mark('M154 ' + (25 + 3 * i) + 'l10-3', 0.8));
  const handwheel =
    oval(159, 17, 41, 10.5, c, 2) +
    oval(159, 17, 35, 7.4, paper, 1) +
    mark('M126 16l65 3m-15-8-34 12m3-12 29 12', 2.6) +
    oval(159, 16, 8.1, 3.7, c) +
    stroke('M155 16v-6h8v6Z', paper, 1.16);
  if (!gas) {
    const cap =
      stroke('M144 11h30V27l-12 4-18-4Z', zinc) +
      stroke('M144 11l9-6h20l2 6-12 6Z', wash) +
      stroke('M144 11l19 6v14l-19-4Z', fine) +
      mark('M122 7h18m38 0h21M100 23h36m45 0h32m4-2h13', 1.06);
    const drop = stroke('M0-9Q-9 3-4 6Q1 10 5 4Q7 0 0-9Z', blue, 1.4) + mark('M-1 0l-1 3', 1.75, paper);
    return shadow(157, 130, 109) + at(0, 13, barrel + gate + cap, -3) + at(31, 116, drop) + at(42, 131, drop);
  }
  return (
    shadow(164, 129, 116) +
    at(-3, 6, barrel + gate + handwheel, -2) +
    mark('M139 45h-28L87 21H63m149 40 25-26h40', 0.8) +
    dot(62, 21, 2) +
    dot(277, 35, 2)
  );
}

function electric() {
  const face =
    stroke('M64 52l129 10v66L64 118Z', wash, 2) +
    draw('M65 52l127 10v9L65 61Z', fine) +
    repeat(3, (i) =>
      repeat(2, (j) =>
        at(
          88 + i * 40,
          73 + 3 * i + j * 27,
          oval(0, 0, 13, 11.6, zinc) +
            oval(0.1, 0.3, 9.78, 9.04, ink) +
            oval(-1, 2, 6.47, 5.37, '#bb4e3c', 1.2) +
            repeat(4, (k) => dot(-3 + k * 1.47, 2 + (k % 2) * 1.7, 0.92, paper)),
        ),
      ),
    );
  return (
    shadow(178, 120, 104, 9) +
    stroke('M64 52l90-37 129 11v64l-90 38V62Z', zinc, 2) +
    draw('M193 62l90-36v64l-90 38Z', shade) +
    stroke('M64 52l90-37 129 11-90 36Z', wash, 2) +
    stroke('M117 30l9-4 129 11-9 4Z', '#d15a42', 1.1) +
    mark('M205 67l63-26m-57 65 56-21m-69-20V117m3-46v28M112 48l37-17m-26 17 15-7m71 10 9-3') +
    face +
    pebbles(217, 126, 10) +
    pebbles(72, 128, 5) +
    mark('M201 34l20-22h45', 1.1) +
    dot(268, 12, 2)
  );
}

function conduit(dead) {
  const c = dead ? '#998971' : '#dc8545';
  const jacket =
    stroke('M118 42h151c15 0 15 55 0 55H118Z', c, 2) +
    draw('M117 77h160v10l-8 10H117Z', shade) +
    mark('M119 49h150M116 91h156', 0.85) +
    mark('M134 54h67m6 0h60', 3, paper) +
    oval(118, 69, 14.5, 27.5, c) +
    oval(118, 69, 10.3, 23.6, ink) +
    repeat(dead ? 4 : 2, (i) => at(235 + i * 6, 0, mark('M0 42c16 5 16 50 0 55', 1.4)));
  const wires = repeat(dead ? 8 : 10, (i) => {
    const endY = 14 + 11.18 * i;
    const endX = 23 + 32 * (1 + 0.93 * Math.sin(i * 7.65)) * 0.5;
    const lead = 'M118 ' + (54 + i * 3.4) + 'C89 ' + (54 + i * 2.3) + ' 82 ' + endY + ' ' + endX + ' ' + endY;
    const col = dead ? '#796449' : ['#45869c', '#edb442', '#d86b3c', '#98af7b', '#eee5cb'][i % 5];
    return mark(lead, 4) + mark(lead, 2.18, col) + mark('M' + endX + ' ' + endY + 'h-7', 1.22);
  });
  const crack =
    stroke('M179 42l-6 8 12 9-22 6 6 9-4 7 9 16h32l-3-10 8-5-17-9 6-10-9-5 14-16Z', paper, 0) +
    mark(
      'M179 42l-6 8 12 9-22 6 6 9-4 7 9 16m32 0-3-10 8-5-17-9 6-10-9-5 14-16M175 70l17-1m-18 8 22 1m-20 8 24 2',
      1.7,
    ) +
    mark('M185 39l-6-12m11 11 3-19m7 18 8-9', 1.2);
  return (
    shadow(180, 115, 117, 7) + at(20, 18, jacket + wires + (dead ? crack : ''), -5) + pebbles(188, 124, 12)
  );
}

function sewer() {
  const arch = 'M108 54C108 1 218 1 218 54Q218 78 191 119Q185 131 163 131Q141 131 135 119Q108 78 108 54Z';
  const hole = 'M125 55C125 21 201 21 201 55Q201 77 179 111Q166 127 148 111Q125 77 125 55Z';
  return (
    shadow(175, 130, 80) +
    stroke('M162 13q90-9 94 35 0 30-30 68l-50 14Z', clay, 2) +
    draw('M199 25L234 21Q286 52 226 116L172 130Z', shade) +
    repeat(7, (i) => mark('M211 ' + (41 + i * 13) + 'l' + (43 - Math.max(0, i - 1) * 5) + ' -9')) +
    stroke(arch, clay, 2) +
    draw(arch, fine) +
    repeat(11, (i) => turn(163, 58, -90 + i * 18, mark('M163 13v19', 1.25))) +
    repeat(6, (i) => {
      const y = 66 + i * 11.15,
        x = 108 + (i === 0 ? 1 : i * 4.76);
      return mark('M' + x + ' ' + y + 'l17-5M' + (326 - x) + ' ' + y + 'l-17-5', 1.2);
    }) +
    stroke(hole, ink, 1.32) +
    stroke('M137 90Q162 95 189 90Q182 113 165 118Q149 115 137 90Z', '#50928a', 1.1) +
    mark('M140 96l17 1m11 1h8m-23 7h20m-17 5h7', 1.8, paper) +
    mark('M84 16h14m-14 115h14m-8-113v111m-4-108 4-4 4 4m-8 104 4 5 4-5', 1.02) +
    pebbles(227, 126, 8) +
    pebbles(98, 134, 5)
  );
}

function hydrant() {
  const c = '#d5d8c7';
  const stem =
    stroke('M139 114l6-10V44Q142 21 164 14H181Q201 20 198 44V104l6 10Z', c, 2) +
    draw('M179 15Q206 19 197 48v53l7 14h-21l-2-11V44Z', shade) +
    mark('M153 50v48m6-47v47m16-46v50m7-50v47', 1.1) +
    stroke('M165 17V9h14v9q-8 4-14-1Z', zinc) +
    oval(172, 9, 7, 2.39, c) +
    stroke('M141 35q33 10 61 0v10q-34 11-61 0Z', blue) +
    stroke('M136 106q33 9 72 0v13q-36 12-72 0Z', c, 2) +
    repeat(6, (i) => oval(143 + i * 11.7, 112 + 4 * Math.sin(0.63 * i), 1.37, 2, zinc, 1));
  const cap =
    stroke('M139 57h13v30h-13Z', blue) +
    oval(138, 72, 10.6, 16.2, c, 1.9) +
    oval(137, 72, 8, 12, shade, 1.23) +
    stroke('M133 67l7 1v9l-7-1Z', zinc);
  const chain = repeat(12, (i) => oval(137 + 2.9 * i, 82 + 14 * Math.sin(i * 0.285), 1.9, 2.8, 'none', 1.25));
  return (
    shadow(171, 128, 53) +
    stem +
    cap +
    group(cap, 'translate(343 0) scale(-1 1)') +
    chain +
    oval(172, 75, 16.5, 18, c) +
    oval(172, 75, 12, 13, fine) +
    stroke('M165 72l7-6 8 6-3 9h-9Z', zinc) +
    pebbles(100, 125, 6) +
    pebbles(218, 126, 4)
  );
}

function cistern() {
  const bricks = repeat(32, (i) => {
    const pt = (a, b) =>
      [169 + a * Math.sin((i * Math.PI) / 16), 32 + b * Math.cos((i * Math.PI) / 16)].join(' ');
    return mark('M' + pt(83, 16) + 'L' + pt(101, 22), 1.15);
  });
  const shell =
    stroke('M68 32L81 111Q152 151 258 112L270 32Z', wash, 2) +
    draw('M188 55l80-24-10 81-73 18Z', shade) +
    stroke('M82 39l9 66q34 20 78 18V56Z', ink, 1.7) +
    stroke('M86 76q30 17 83 16v31q-59-2-78-18Z', blue) +
    mark('M92 83l15 7m5 3 35 4m-6 5 12 1m-53-6 29 7', 1.34, paper) +
    stroke('M68 32C68 2 270 2 270 32S68 63 68 32Z', clay, 1.7) +
    oval(169, 32, 83, 16.1, paper) +
    bricks +
    oval(169, 33, 13, 4, zinc) +
    stroke('M167 39h6v75h-6Z', blue) +
    mark('M187 82L224 120H284', 1) +
    dot(285, 120, 1.99);
  return shadow(169, 130, 100, 5) + shell + pebbles(48, 117, 5);
}

function vault() {
  const u =
    stroke('M86 26H249V117H86Z', ink, 2) +
    stroke('M86 34v81h163V34h-14v68H100V34Z', wash) +
    draw('M86 34v81h163V34h-14v68H100V34Z', shade);
  const slot =
    stroke('M37 24l126-1 1 17H37Zm138 0h129v16H175Z', zinc, 2) +
    mark('M36 28h127m13 0h128m-265 6h124m14 0h124', 1.06) +
    stroke('M157 4h22v11l-5 3v49l-5 7-7-7V18l-5-3Z', sand) +
    stroke('M163 60h13q2 14-7 15-9-2-6-15Z', gold, 1.3);
  const pulley = at(
    211,
    80,
    oval(0, 0, 21, 21, zinc) +
      oval(0, 0, 16, 16, ink) +
      repeat(6, (i) => turn(0, 0, i * 60, mark('M0 3V-15', 3, zinc))) +
      oval(0, 0, 5, 5, sand),
  );
  return (
    shadow(167, 120, 100, 6) +
    u +
    pulley +
    slot +
    mark('M45 58H292', 6.4) +
    repeat(58, (i) => mark('M' + (46 + 4.22 * i) + ' 60l3-4', 1.35, paper)) +
    mark('M52 71h24l-6-3m6 3-6 3m198-3h23l-6-3m6 3-6 3', 1.45) +
    pebbles(68, 126, 10) +
    pebbles(220, 126, 8)
  );
}

function ship() {
  const hull = 'M37 73Q110 88 247 77L301 62Q282 100 254 112C211 124 141 120 89 117Q72 116 55 105Z';
  const rig =
    mark('M97 79L93 14M174 82L171 6M230 80l3-61M265 73l58-25', 3.2) +
    mark('M60 36h66m-71 22h73m8-31h67m-76 25h83m1-15h47m-51 20h52', 2) +
    mark(
      'M42 77L93 18 175 68 171 9 236 68 232 23 295 63M93 18L170 9 232 23 320 48M93 19L126 84M172 9L122 79M233 23L198 81M170 9L95 70M300 61l-66-3M50 68l43-32 58 38',
      1.01,
    ) +
    repeat(4, (i) =>
      mark(
        'M94 40L' + (77 + i * 10) + ' 82M171 32L' + (148 + i * 14) + ' 80M233 43L' + (217 + i * 10) + ' 78',
        0.88,
      ),
    );
  const cabin =
    stroke('M44 77V63h39v15l44 1v-9h45v13h68v-9h24V89Z', sand) +
    repeat(5, (i) => stroke('M' + (48 + i * 7) + ' 67h4v4h-4Z', ink, 0.8));
  const keel =
    stroke(hull, '#b78052', 2.12) +
    draw('M52 95Q191 118 285 86Q247 138 87 117Q68 113 52 95Z', shade) +
    repeat(5, (i) =>
      mark(
        'M' +
          (42 + 4 * i) +
          ' ' +
          (81 + 6 * i) +
          'Q172 ' +
          (102 + i * 5) +
          ' ' +
          (293 - 6 * i) +
          ' ' +
          (72 + 8 * i),
        i === 0 ? 2.5 : 1.15,
      ),
    ) +
    repeat(20, (i) => dot(75 + 9 * i, 88 + 3 * Math.sin(i * 0.192), 1.32)) +
    mark('M36 73Q193 96 300 62', 2.7) +
    mark('M42 77Q182 98 297 66', 1.48, paper);
  const sea = mark(
    'M18 111h44m-23 5h35m-4 4h26m7 7h76m-64 5h40m29-9h49m18-6h49m-23-9h39m-33 5h21m-67 11h29m-207-1h28',
    1.14,
  );
  return rig + cabin + keel + sea + stroke('M172 7l23 1-8 4 7 5-22-1Z', clay, 1.14);
}

function shoe() {
  const shape =
    'M125 107Q107 63 138 32Q173 1 203 31Q240 66 213 112L205 125L186 115L194 95Q213 40 168 39Q131 44 146 94L155 116L133 124Z';
  return (
    shadow(161, 122, 71, 6) +
    at(
      0,
      6,
      at(4, 6, stroke(shape, zinc, 2)) +
        stroke(shape, '#b99c78', 1.91) +
        draw(
          'M124 102Q105 57 148 25Q124 58 137 108L143 118L133 124ZM191 106Q222 43 177 40Q230 33 200 111Z',
          shade,
        ) +
        mark('M132 100Q113 33 169 28Q221 28 206 98M137 94Q119 43 158 33M184 34Q220 46 202 93', 1.15) +
        [137, 206]
          .map((x, s) =>
            repeat(5, (i) =>
              at(
                x + (s ? 1 : -1) * [0, 4, 4, 2, -5][i],
                97 - 13 * i,
                stroke('M-2 -3h4v6h-4Z', ink, 1.1),
                s ? 12 : -12,
              ),
            ),
          )
          .join('') +
        mark('M124 104l22-8m-18 15 22-8m41 0 23 9m-20-17 24 9', 1.66),
      -4,
    ) +
    pebbles(98, 127, 7) +
    pebbles(212, 120, 6)
  );
}

function flask(champagne) {
  const c = champagne ? '#628762' : '#92bcb2';
  const bottle = champagne
    ? 'M76 45Q64 44 64 53V91Q64 100 76 99H170C218 99 201 83 251 81L272 80V64L249 63C213 62 219 45 170 45Z'
    : 'M78 46Q69 46 69 55V88Q69 97 78 97H200Q209 97 214 90L227 83L267 81V62L227 60L214 53Q209 46 200 46Z';
  const glass =
    stroke(bottle, c, 2) +
    draw(
      champagne
        ? 'M64 84H180Q211 84 217 77L261 76L251 81C201 83 218 99 170 99H76Q64 99 64 91Z'
        : 'M69 85H193L223 77H260L220 83L206 96H78Q69 96 69 88Z',
      shade,
    ) +
    mark('M79 53h100m7 1 11 2M80 58h35m110 8l31 2', 3, paper) +
    mark('M81 91h92M75 54v36m4-30v23', 1.044) +
    stroke('M260 58h10v27h-10q-4-15 0-27Z', c) +
    (champagne
      ? stroke('M247 57l24 2 8 5V79l-8 6-24 3 3-11-3-7Z', gold) +
        draw('M250 74h29l-7 11-25 3Z', fine) +
        mark('M264 59l-3 27m7-26-2 25m-14-22 9 3m-12 8 8-2') +
        stroke('M219 60l15 3v19l-15 2-8-1 6-7-2-8Z', sand) +
        oval(161, 72, 19, 16, sand) +
        oval(161, 72, 16, 13, fine) +
        mark('M154 76l6-10 8 11h-14m2-5h8', 1.5)
      : stroke('M113 61H181L187 68V79L181 84H113L106 77V68Z', 'none', 1.23) +
        mark('M112 71l66 1m-52 5h36', 1.33, paper) +
        repeat(11, (i) => dot(119 + 5 * i, 68, 0.82)));
  return shadow(159, 126, 80) + turn(172, 74, -18, glass) + pebbles(62, 124, 5) + pebbles(190, 116, 8);
}

function rubble(granite) {
  const color = granite ? '#abb0a8' : clay;
  const block = (x, y, t, n) =>
    at(
      x,
      y,
      body('M0 0L51-24l88 10 2 33-50 25-89-11Z', color, 'M1 9l89 10 49-25v23L91 44 1 33Z') +
        stroke('M0 0L51-24l88 10-49 25Z', granite ? '#d9d4c3' : '#d9936d', 1.3) +
        draw('M90 11l49-25 2 33-51 25Z', shade) +
        mark('M90 11l1 32M5 4l78 10m-74 13 37 4m52-20 35-18M55-20l42 6', 1.02) +
        repeat(28, (i) =>
          dot(11 + ((i * 19.7) % 72), 6 + ((i * 2.46 + n) % 20) + (7 * i) / 28, 0.44 + (i % 3) * 0.23),
        ) +
        (granite
          ? repeat(26, (i) => dot(54 + ((i * 21.3) % 45), -17 + ((i * 4.33) % 20), (i % 3) * 0.34 + 0.43))
          : mark('M34-9l41 6m1 2 11-7m-50-4 49 5', 1.24)),
      t,
    );
  const fused =
    stroke(
      'M103 75l20-4 4 1 6-5 27 2 4-4 21-1 4 3 6-1 8 9-21 4-21-1-7 3-9-1-11 7-3-3-19-1Z',
      '#733d2e',
      1.4,
    ) + mark('M114 77l24-3m6 2 33-5', 0.92, paper);
  return (
    shadow(170, 130, 100) +
    block(117, 83, 1, 1) +
    block(61, 73, -2, 2) +
    (granite ? block(123, 43, 3, 3) : block(93, 47, -4, 3) + fused) +
    pebbles(77, 118, 8) +
    pebbles(209, 130, 9)
  );
}
function rail() {
  const section =
    'M75 54h39q6 0 6 7v9q0 6-6 6h-9l-3 6v21l29 10v9H57v-9l29-10V82l-3-6H73q-5 0-5-5v-9q0-8 7-8Z';
  return (
    shadow(170, 116, 111, 9) +
    at(161, -42, stroke(section, wash, 1.7)) +
    stroke('M70 56L235 12h41l5 5v16l-18 5v23l28 10v9l-160 42-25-50Z', zinc, 2) +
    stroke('M71 55l163-43h42l-158 43Z', wash) +
    stroke('M119 60l161-42v14L117 77Z', fine) +
    stroke('M103 80l160-43v24l-160 42Z', shade) +
    stroke('M102 103l161-42 28 10-160 42Z', wash) +
    mark('M128 65L270 27M121 104l139-37m-117 42 135-35', 1.11) +
    stroke(section, '#a3a6a0', 2.06) +
    draw(section, fine) +
    mark('M72 62H116M63 117H124M97 79v22', 1.48, paper) +
    repeat(4, (i) => oval(137 + 32 * i, 80 - 8.65 * i, 3.52, 3.54, ink)) +
    pebbles(157, 129, 12) +
    pebbles(72, 134, 7)
  );
}
export function plate(id) {
  const shapes = {
    gas: () => pipe('gas'),
    steam: () => pipe('steam'),
    water: () => pipe('water'),
    fiber: () => conduit(false),
    deadduct: () => conduit(true),
    electric,
    sewer,
    cistern,
    vault,
    awss: hydrant,
    ship,
    horseshoe: shoe,
    soda: () => flask(false),
    champagne: () => flask(true),
    brick: () => rubble(false),
    granite: () => rubble(true),
    rail,
  };
  const pattern = (name, opacity, spacing) =>
    '<pattern id="' +
    name +
    '" width="' +
    spacing +
    '" height="' +
    spacing +
    '" patternUnits="userSpaceOnUse" patternTransform="rotate(36)"><path d="M0 0V' +
    spacing +
    '" stroke="' +
    ink +
    '" stroke-opacity="' +
    opacity +
    '" stroke-width="2.2"/></pattern>';
  return (
    '<svg class="plate" viewBox="0 0 340 144" aria-hidden="true" stroke-linecap="round" stroke-linejoin="round"><defs>' +
    pattern('plateShade', 0.65, 3.6) +
    pattern('plateLines', 0.44, 5.22) +
    '</defs>' +
    shapes[id]() +
    '</svg>'
  );
}
