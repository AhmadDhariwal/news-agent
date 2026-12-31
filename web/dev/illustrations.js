// Original vector scenes for the offline edition. All coordinates use a 1200-unit canvas.
const repeat = (n, draw) => Array.from({ length: n }, (_, i) => draw(i)).join('');
const path = (d, color) => `<path fill="${color}" d="${d}"/>`;
const rect = (x, y, w, h, color, r = 0) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${color}"/>`;
const ink = '#112e39',
  green = '#28756b',
  paper = '#ffefc5',
  red = '#d25939';
const train = [
  path('M0 255Q180 197 400 250L900 280 1200 200V460H0Z', '#508e89'),
  path('M0 257L390 276 1200 277V460H0Z', '#80b6a6'),
  repeat(27, (i) =>
    rect((i * 223) % 1130, 282 + ((i * 11) % 142), 24 + (i % 6) * 16, 2, '#bad2ad'),
  ),
  path('M0 155Q120 144 380 275L0 330ZM1200 175Q1040 190 820 270L1200 307Z', green),
  repeat(11, (i) => path(`M${i * 120 - 10} 253h120v170h-8v-86a52 52 0 0 0-104 0v86h-8z`, ink)),
  rect(0, 248, 1200, 13, ink),
  rect(0, 263, 1200, 4, '#e49656'),
  repeat(
    5,
    (i) =>
      `<g transform="translate(${i * 162 - 88} 202)">${rect(0, 0, 159, 44, ink, 6)}${rect(0, 4, 159, 31, paper)}${rect(0, 29, 159, 9, red)}${repeat(9, (j) => rect(j * 17 + 5, 10, 12, 13, ink, 2))}</g>`,
  ),
  path('M722 246v-46h109q29 3 55 40v6z', ink),
  path('M722 239v-35h107q18 2 47 31v4z', red),
  path('M803 209h30l16 13h-46Z', ink),
  rect(725, 218, 68, 5, paper),
  rect(862, 230, 7, 5, paper),
  path('M0 292L240 405 1200 450H0ZM1200 278L914 410H1200Z', ink),
  repeat(19, (i) => {
    const x = i < 10 ? i * 13 : 1200 - (i - 10) * 13;
    const y = 235 + Math.cos(i * 3) * 45;
    return path(`M${x} ${y}l-24 118h48z`, ink);
  }),
].join('');
const scenes = {
  train,
  library: repeat(
    4,
    (i) =>
      `<g transform="translate(0 ${i * 340 + 125})">${rect(0, 0, 1200, 340, ink)}${repeat(
        14,
        (j) => {
          const h = 155 + ((j * 71 + i * 37) % 139),
            x = j * 86;
          return (
            rect(x, 310 - h, 79, h, [green, paper, red, '#e6a343'][(i + j) % 4], 6) +
            rect(x + 8, 330 - h, 63, 8, ink) +
            rect(x + 8, 279, 63, 4, ink)
          );
        },
      )}${rect(0, 310, 1200, 30, '#af673d')}</g>`,
  ),
  ferry:
    rect(0, 320, 1200, 500, '#357c86') +
    repeat(39, (i) => rect((i * 199) % 1170, 335 + i * 8, 78, 4, '#8ebfb3')) +
    rect(365, 237, 435, 135, paper) +
    rect(446, 170, 212, 84, paper) +
    rect(689, 158, 57, 79, red) +
    repeat(8, (i) => rect(390 + i * 52, 265, 34, 44, ink)) +
    path('M210 349H960L856 454H340Z', ink) +
    path('M300 422H884L856 454H340Z', red),
  solar:
    rect(0, 310, 1200, 600, green) +
    repeat(
      4,
      (i) =>
        `<g transform="translate(${i * 320 - 60} 214) skewX(-15)">${rect(0, 0, 300, 358, ink)}${repeat(24, (j) => rect((j % 4) * 74 + 4, Math.floor(j / 4) * 59 + 4, 70, 54, '#4d899d'))}</g>`,
    ),
  lake:
    rect(0, 340, 1200, 600, '#459799') +
    repeat(
      5,
      (i) =>
        `<g transform="translate(${i * 260 - 120} ${150 + (i % 3) * 120})">${path('M0 0Q90 -12 137 67Q210 7 270 24Q174 50 138 105Z', paper)}</g>`,
    ),
  market:
    rect(0, 320, 1200, 640, ink) +
    repeat(12, (i) => rect(i * 100, 70, 100, 390, i % 2 ? paper : red, 48)) +
    repeat(
      55,
      (i) =>
        `<circle cx="${(i % 11) * 116}" cy="${530 + Math.floor(i / 11) * 91}" r="54" fill="${[red, '#efae40', green][i % 3]}"/>`,
    ),
  cinema:
    rect(0, 0, 1200, 900, ink) +
    rect(160, 80, 880, 535, paper) +
    path('M529 200L763 347 529 485Z', red) +
    repeat(10, (i) => rect(i * 125, 698, 118, 210, red, 55)),
  dam:
    rect(0, 330, 1200, 570, green) +
    path('M120 300H1080L1010 760H190Z', paper) +
    repeat(6, (i) => rect(230 + i * 130, 360, 70, 400, i % 2 ? '#80b6a6' : '#4d899d', 6)) +
    rect(100, 280, 1000, 34, ink) +
    repeat(11, (i) => rect(130 + i * 92, 244, 10, 40, ink)) +
    path('M0 740H1200V900H0Z', '#357c86') +
    repeat(24, (i) => rect((i * 211) % 1150, 770 + (i % 6) * 20, 70, 4, '#8ebfb3')),
  mountain:
    path('M-60 900L330 250 560 560 780 180 1260 900Z', '#508e89') +
    path('M330 250L236 407 300 380 350 430 402 372 446 406Z', paper) +
    path('M780 180L640 420 724 380 790 440 850 376 944 426Z', paper) +
    path('M0 720Q320 640 640 730T1200 700V900H0Z', ink) +
    repeat(15, (i) => path(`M${i * 86 + 10} 640l-30 130h60z`, green)),
  field:
    rect(0, 340, 1200, 560, '#e6a343') +
    repeat(13, (i) => path(`M600 330L${i * 200 - 660} 900h90Z`, i % 2 ? '#28756b' : '#af673d')) +
    rect(860, 230, 150, 120, red) +
    path('M840 236L935 160 1030 236Z', ink) +
    rect(912, 280, 46, 70, paper),
  clinic:
    rect(0, 620, 1200, 280, ink) +
    rect(210, 210, 780, 470, paper) +
    rect(210, 180, 780, 44, green) +
    rect(560, 260, 80, 200, red) +
    rect(500, 320, 200, 80, red) +
    repeat(4, (i) => rect(260 + i * 190, 500, 110, 90, '#4d899d', 6)) +
    rect(540, 520, 120, 160, ink),
  city:
    repeat(12, (i) =>
      rect(i * 104 - 10, 220 + ((i * 97) % 190), 96, 700, [ink, green, '#805957'][i % 3]),
    ) +
    repeat(12, (i) =>
      repeat(10, (j) =>
        (i * 7 + j * 5) % 4
          ? rect(i * 104 + 8 + (j % 2) * 34, 440 + Math.floor(j / 2) * 62, 20, 30, paper)
          : '',
      ),
    ) +
    rect(0, 780, 1200, 120, '#112e39'),
  stadium:
    rect(0, 300, 1200, 600, green) +
    path('M0 260Q600 420 1200 260V400Q600 540 0 400Z', ink) +
    repeat(46, (i) => {
      const x = i * 27 - 8;
      return `<circle cx="${x}" cy="${372 + Math.sin((x / 1200) * Math.PI) * 74 - (i % 3) * 22}" r="9" fill="${[red, paper, '#efae40'][i % 3]}"/>`;
    }) +
    '<ellipse cx="600" cy="690" rx="480" ry="150" fill="#508e89"/>' +
    rect(540, 610, 120, 170, '#ffdd9b') +
    repeat(3, (i) => rect(582 + i * 14, 596, 6, 46, ink)),
};
// The ending b or c is the same scene in other colours, so that a long page does not repeat itself.
const variants = {
  b: ['hue-rotate(38deg) saturate(.85)', 'translate(1200 0) scale(-1 1)'],
  c: ['hue-rotate(-32deg) saturate(.8)', 'translate(-150 -90) scale(1.25)'],
};
export function illustration(name) {
  const [filter, transform] = (!Object.hasOwn(scenes, name) && variants[name.at(-1)]) || [];
  if (filter) name = name.slice(0, -1);
  if (!Object.hasOwn(scenes, name)) return null;
  const heights = { train: 420, library: 1485, ferry: 675 };
  const height = heights[name] ?? 900;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="${height}" viewBox="0 0 1200 ${height}">
  <defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="#e68b61"/><stop offset="1" stop-color="#ffdd9b"/></linearGradient></defs>
  <g${filter ? ` style="filter:${filter}" transform="${transform}"` : ''}>
  ${rect(0, 0, 1200, height, 'url(#sky)')}
  <circle cx="793" cy="128" r="81" fill="#fff1bc"/>
  ${path('M0 130L240 84 550 204 676 145 872 212 1100 90 1200 110V370H0Z', '#cb7655')}
  ${path('M0 104L309 210 475 146 717 243 942 159 1200 108V360H0Z', '#805957')}
  ${scenes[name]}</g></svg>`;
}
export function illustrated(item) {
  const match = item.image_url?.match(/^https:\/\/example\.org\/pic\/([a-z]+)$/);
  if (!match) return item;
  return { ...item, image_url: '/api/pictures/' + match[1] };
}
