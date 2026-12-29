/* The sky over each strip, in every weather it can have, and the light that comes from it. Seen in the finish shot, when the camera looks back up the strip to the horizon.
     H = FT.sky(R, id, t, land)      t = the strip, land = its country (land.js), for the real far ridges
     H.light(kind)   light, mist and haze of a race in this weather (kinds: weather.js). A clear day changes nothing        H.day(kind, seed)   a new race: other clouds
     H.ready()       paints everything that does not take long           H.work(ms)   grows the clouds in small slices while the race is on
     H.draw(o)       o = { vp, eye, time, win, since, flash, wind }      H.free()
     H.beams(o)      o = { vp, eye, c, env, time, flash, kind, cars }: the light that falls through the eye of the hurricane (rays.js). Nothing in any other weather
     H.eye           null, or { a, w }: where the eye of the hurricane stands (a direction, see below) and half its width in radians. Whatever stands far away (wx.js) can keep out of its way
   Painted once round, 2048 dots for 360 degrees, hard dots and short palettes: stars, moon, veils; the far bank of clouds; the ridges. The colours of the air are a small map (MW x MH), read with
   a dot pattern as offset, so they mix in dots. The near clouds are real blocks in space (clouds.js), walked through for every dot. All of it goes into a picture of half the size and is enlarged with hard dots.
   Slow phones, and those without exact numbers in the picture chip, get the same clouds painted once round instead ("cards"), which then only drift.
   Two storms turn around their middle: the eye of the hurricane and the storm over the tornado (vol.hub, clouds.js). They stand in the sky like a picture on a wall, wherever the camera drives, and turn. The eye goes where the last shot looks.
   Directions: angle 0 = down the strip (+z), a quarter = +x. Heights are tangents: h = up / across, so a row of dots is .176 degrees near the horizon */
(function (g) {
  const FT = g.FT = g.FT || {}; if (!FT.ART || !FT.clouds ) return;
  const { Art, hash, field, rgb } = FT.ART, TAU = Math.PI * 2, RAD = Math.PI / 180, W = 2048, DOT = TAU / W, MW = 64, MH = 32, BACK = 256, BANK = 128, RIM = 64, LINE = 56, CARD = 208, NEAR = 7000, EYE = [0, 12, FT.clouds.ZE || 440];      // LINE: the row of the horizon in the ridges
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, k) => a + (b - a) * k, smooth = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }, mix3 = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
  const BAY = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5], bay = (x, y) => BAY[(y & 3) * 4 + (x & 3)] / 16, ink = c => (255 << 24 | clamp(c[2] + .5 | 0, 0, 255) << 16 | clamp(c[1] + .5 | 0, 0, 255) << 8 | clamp(c[0] + .5 | 0, 0, 255)) >>> 0;
  const SX = new Float32Array(W), CZ = new Float32Array(W); for (let x = 0; x < W; x++) { SX[x] = Math.sin((x + .5) * DOT); CZ[x] = Math.cos((x + .5) * DOT); }
  const calm = () => !!(g.matchMedia && g.matchMedia('(prefers-reduced-motion: reduce)').matches);

  /* ---- the light on the strip. What is missing stays as on a clear day. fog = mist on the strip, far = haze of the country in the finish shot (metres: begins, closes) ---- */
  const HIGH = [-.22, .93, -.28], LIGHT = {
    keystone: {
      clear: { far: [350, 8000] }, fair: { sunC: [.96, .79, .54], sky: [.46, .51, .61], fogC: [.68, .78, .88], far: [320, 7500], shade: .36 }, leaves: { sunC: [1.0, .83, .58], sky: [.43, .49, .61], fogC: [.63, .75, .88], far: [450, 9000] },
      overcast: { sun: HIGH, sunC: [.17, .17, .17], sky: [.70, .72, .76], gnd: [.44, .44, .45], fogC: [.72, .75, .78], fog: [110, 400], far: [220, 5600], shade: .16 },
      fog: { sun: HIGH, sunC: [.16, .15, .14], sky: [.76, .77, .78], gnd: [.54, .54, .54], fogC: [.78, .80, .81], fog: [8, 190], far: [30, 620], shade: .10 },
      drizzle: { sun: HIGH, sunC: [.11, .12, .13], sky: [.63, .67, .72], gnd: [.42, .43, .46], fogC: [.63, .67, .71], fog: [60, 300], far: [110, 3600], shade: .13 },
      rain: { sun: HIGH, sunC: [.07, .08, .09], sky: [.61, .66, .73], gnd: [.38, .40, .44], fogC: [.49, .54, .60], fog: [55, 290], far: [90, 3000], shade: .12 },
      flurries: { sun: HIGH, sunC: [.13, .14, .17], sky: [.71, .75, .83], gnd: [.52, .54, .59], fogC: [.79, .83, .88], fog: [55, 280], far: [80, 2600], shade: .13 },
      tornado: { sun: HIGH, sunC: [.07, .07, .05], sky: [.51, .55, .49], gnd: [.40, .41, .33], fogC: [.71, .71, .53], fog: [60, 330], far: [110, 3600], shade: .13 }
    },
    quaker: {
      clear: { far: [400, 9000] }, fair: { sky: [.47, .50, .71], fogC: [.08, .085, .205], far: [380, 8000] },
      overcast: { sky: [.48, .48, .62], gnd: [.29, .27, .38], fogC: [.125, .118, .185], fog: [85, 330], far: [220, 5500], shade: .38 },
      fog: { sunC: [.52, .50, .46], sky: [.56, .58, .74], gnd: [.34, .34, .46], fogC: [.235, .245, .335], fog: [8, 185], far: [26, 560], shade: .26 },
      drizzle: { sunC: [.54, .51, .46], sky: [.49, .53, .72], fogC: [.115, .125, .205], fog: [55, 280], far: [120, 3600], shade: .32 },
      rain: { sunC: [.48, .48, .47], sky: [.44, .51, .72], gnd: [.26, .27, .42], fogC: [.085, .10, .18], fog: [50, 270], far: [100, 3000], shade: .30 },
      storm: { sunC: [.44, .45, .47], sky: [.40, .48, .70], gnd: [.24, .26, .42], fogC: [.062, .08, .145], fog: [45, 260], far: [90, 3200], shade: .28 },
      tornado: { sunC: [.46, .44, .42], sky: [.41, .44, .62], gnd: [.27, .25, .36], fogC: [.215, .16, .17], fog: [55, 330], far: [110, 3600], shade: .28 }
    },
    moroso: {
      clear: { far: [300, 7000] }, fair: { sunC: [.67, .61, .52], sky: [.47, .51, .57], fogC: [.58, .81, .91], far: [300, 7000], shade: .40 },
      overcast: { sun: [.2, .95, -.2], sunC: [.17, .17, .16], sky: [.72, .75, .77], gnd: [.54, .55, .54], fogC: [.75, .82, .85], fog: [100, 330], far: [200, 5200], shade: .17 },
      sunshower: { sun: [.78, .46, .44], sunC: [1.02, .74, .42], sky: [.46, .50, .60], gnd: [.50, .44, .38], fogC: [.84, .80, .69], fog: [85, 330], far: [160, 4600], shade: .34 },
      rain: { sun: [.2, .95, -.2], sunC: [.07, .08, .09], sky: [.61, .68, .73], gnd: [.40, .44, .46], fogC: [.52, .60, .64], fog: [50, 280], far: [90, 2800], shade: .13 },
      storm: { sun: [.2, .95, -.2], sunC: [.04, .05, .05], sky: [.56, .65, .68], gnd: [.38, .43, .44], fogC: [.42, .54, .53], fog: [45, 270], far: [90, 3000], shade: .12 },
      hurricane: { sun: [.2, .95, -.2], sunC: [.04, .05, .04], sky: [.51, .57, .52], gnd: [.35, .39, .35], fogC: [.37, .43, .40], fog: [40, 270], far: [90, 3000], shade: .12 }
    }
  };
  /* ---- the sky itself. up: colours of the air from the horizon (always the fog's colour) upward: degrees, colour. ink: the clouds from deep shade to full light. vol: the blocks (clouds.js).
     sun: how much of a cloud's light is the sun's own, base and gain cut the range, haze: metres until a cloud has mostly taken the colour of the air, wood and ridge: colour of the ridges and how hazy the three rings are.
     hero clouds [degrees from straight ahead, metres, half width, height in blocks] stand where the finish shot looks. go: metres a second they drift ---- */
  /* The storms that turn. hub: [blocks from the camera to the middle, how much all of it is tipped toward the camera, blocks from the camera up to the lowest layer], turn: radians a second, against the clock seen from above. The rest: clouds.js */
  const EYE_OF = { shape: 'eye', ny: 24, S: 44, y0: 0, near: 7000, hub: [92, .30, 8.4], turn: .04, eye: 21, low: 4, wall: 13, arms: 4, wind: 4.5, ridge: 2, step: 4, lean: .55 }, WHEEL = { shape: 'wheel', ny: 24, S: 44, y0: 0, near: 8600, hub: [70, .05, 11], turn: .055, core: 16, low: 4, grow: 1.33, riser: 2, rim: 124 };
  const HEROES = [[-9, 3400, 11, 10], [13, 4300, 13, 13], [-27, 4700, 12, 10], [31, 3600, 9, 7], [2, 5600, 10, 8]];
  const SKY = {
    keystone: {
      clear: { up: [2, '#a5c7e8', 5, '#8fbae6', 9, '#74a8de', 14, '#5a94d4', 22, '#4480c6', 35, '#346db4', 50, '#2b60a4'], ink: ['#6f88ae', '#8ba4c6', '#adc2da', '#d2deea', '#f0f4f4', '#fffdf2'], vol: { shape: 'heaps', cover: .16, big: [11, 9], hero: HEROES }, veil: .30, wood: '#9a5c34', ridge: [.42, .62, .80] },
      fair: { up: [2, '#a9c8e6', 5, '#94bbe2', 9, '#7aa8d8', 14, '#6094ce', 22, '#4a80c0', 35, '#386eb0', 50, '#2f62a2'], ink: ['#6b809f', '#8599b7', '#a7b8cf', '#ccd8e4', '#eef2f3', '#fffcf0'], vol: { shape: 'heaps', cover: .46, big: [14, 11], hero: HEROES }, veil: .2, wood: '#94603c', ridge: [.46, .66, .82] },
      leaves: { up: [2, '#98bde4', 5, '#7aa9de', 9, '#5b90d2', 14, '#437cc4', 22, '#3069b2', 35, '#24589e', 50, '#1c4c8e'], ink: ['#61799a', '#7d94b3', '#a2b6ce', '#cbd8e5', '#eff3f5', '#fffef8'], vol: { shape: 'torn', cover: .5, big: [13, 7], hero: [[-10, 3000, 13, 6], [12, 3900, 15, 8], [30, 4500, 12, 6], [-30, 4200, 12, 6]] }, veil: .5, wood: '#a65a2c', ridge: [.34, .55, .75], go: 24 },
      overcast: { up: [2, '#c2c8cc', 6, '#b9c0c7', 12, '#a6aeb7', 30, '#98a1ab'], ink: ['#7c858f', '#8b949e', '#9ca5ae', '#afb7be', '#c4cbd0', '#dadfe0'], vol: { shape: 'lid', low: 1, roof: .5, lump: 6, thick: 8, gaps: .20, ny: 20 }, sun: .12, base: .13, gain: 1.7, wood: '#6e5a4a', ridge: [.5, .7, .86] },
      fog: { up: [4, '#cfd3d5', 10, '#d5d8d8', 20, '#dcdedc', 40, '#e2e3de'], ink: ['#c4c9cb', '#cbd0d1', '#d2d6d6', '#dadddc', '#e2e4e1', '#eaebe6'], wood: '#8a8f90', ridge: [1, 1, 1], disc: [113, 9, '#f6f5ec', '#eceee9'] },
      drizzle: { up: [2, '#a7b0b9', 6, '#a0a9b3', 12, '#929ca7', 30, '#86909c'], ink: ['#6d7783', '#7b8591', '#8b95a0', '#9ca5af', '#aeb6be', '#c1c8cd'], vol: { shape: 'lid', low: 0, roof: .5, lump: 5, thick: 10, gaps: .10, ny: 20 }, sun: .1, base: .11, gain: 1.8, wood: '#5e5650', ridge: [.62, .82, .95], rain: .3 },
      rain: { up: [2, '#8a96a3', 6, '#7c8896', 12, '#6c7886', 30, '#606c7a'], ink: ['#48535f', '#56616e', '#66717e', '#77828f', '#8a95a1', '#9fa9b3'], vol: { shape: 'lid', low: 0, roof: .5, lump: 6, thick: 11, gaps: .06, ny: 20 }, sun: .08, base: .10, gain: 1.8, wood: '#454a4e', ridge: [.62, .84, .96], rain: .8 },
      flurries: { up: [2, '#cdd6e1', 6, '#c5cfdb', 12, '#b6c1cf', 30, '#a9b5c4'], ink: ['#929eb0', '#a1adbe', '#b2bdcc', '#c4cdd9', '#d7dee6', '#eaeef2'], vol: { shape: 'lid', low: 1, roof: .5, lump: 5, thick: 8, gaps: .15, ny: 20 }, sun: .12, base: .12, gain: 1.7, wood: '#77767e', ridge: [.62, .82, .94], snow: .8 },
      tornado: { up: [2, '#e4e0a4', 5, '#cfcf98', 9, '#aeb58e', 14, '#8d9a87', 24, '#6f7d7c'], ink: ['#1a2028', '#242c36', '#313b47', '#424e5a', '#56646c', '#70807c', '#94a083', '#c0c292'], dim: '#8f9a80', vol: WHEEL, sun: .8, haze: 17000, wood: '#4c4a38', blue: '#6d7560', slot: 1, ridge: [.42, .66, .86], bolts: 1 }
    },
    quaker: {
      clear: { up: [2, '#17193f', 5, '#15173d', 9, '#111438', 14, '#0d1030', 22, '#0a0c27', 35, '#08091f', 50, '#07081b'], ink: ['#151839', '#1c2047', '#272c58', '#363c6c', '#4b5283', '#69719e'], vol: { shape: 'lid', low: 7, lump: 2, thick: 2, gaps: .66, ny: 14 }, stars: 1, moon: 1, town: 1, wood: '#090c1e', ridge: [.10, .28, .48] },
      fair: { up: [2, '#191b40', 5, '#171a3f', 9, '#13163a', 14, '#0f1232', 22, '#0b0e29', 35, '#090a21', 50, '#08091c'], ink: ['#14173a', '#1d2149', '#2a2f5c', '#3d4374', '#5a6190', '#8088b0'], vol: { shape: 'heaps', cover: .42, big: [12, 7], hero: [[-9, 3500, 12, 6], [13, 4300, 13, 8], [30, 4200, 10, 6], [-29, 4500, 11, 6]] }, stars: 1, moon: 1, town: 1, wood: '#0a0d20', ridge: [.12, .32, .52] },
      overcast: { up: [2, '#22202f', 6, '#201f2d', 12, '#1b1a28', 30, '#161521'], ink: ['#1b1a27', '#272535', '#363246', '#484157', '#5e5369', '#776878'], vol: { shape: 'lid', low: 1, roof: .5, lump: 6, thick: 8, gaps: .16, ny: 20 }, sun: .1, base: .12, gain: 2.1, town: 1.5, lamps: 1.0, wood: '#0b0b14', ridge: [.2, .45, .7] },
      fog: { up: [4, '#3c3f56', 10, '#383b51', 20, '#303348', 40, '#282a3d'], ink: ['#3a3d53', '#3d4057', '#41445b', '#464960', '#4c4f66', '#53566d'], wood: '#2a2c3e', ridge: [1, 1, 1], town: .9, disc: [185, 21.6, '#c9cad2', '#74778e'] },
      drizzle: { up: [2, '#1e2136', 6, '#1b1e31', 12, '#17192b', 30, '#121423'], ink: ['#1a2036', '#242b45', '#313a57', '#414b6b', '#545f80', '#6b7797'], vol: { shape: 'lid', low: 0, roof: .5, lump: 5, thick: 10, gaps: .08, ny: 20 }, sun: .1, base: .11, gain: 2.2, town: 1.1, lamps: .7, wood: '#0a0c18', ridge: [.3, .6, .85], rain: .3 },
      rain: { up: [2, '#181c33', 6, '#15182d', 12, '#111426', 30, '#0d0f1e'], ink: ['#0d1424', '#152036', '#1f2e49', '#2c3f5e', '#3d5374', '#536b8c'], vol: { shape: 'lid', low: 0, roof: .5, lump: 6, thick: 11, gaps: .05, ny: 20 }, sun: .1, base: .10, gain: 2.2, town: .8, lamps: .5, wood: '#080a15', ridge: [.3, .6, .85], rain: .8 },
      storm: { up: [2, '#141a30', 6, '#0f1427', 12, '#0b0f1e', 30, '#080b17'], ink: ['#0c1020', '#121829', '#1a2135', '#262f45', '#36415a', '#4d5973'], vol: { shape: 'shelf', ny: 26, S: 48, y0: 190, near: 5800 }, sun: .22, base: .10, gain: 1.45, haze: 16000, town: .7, wood: '#06080f', blue: '#0c1326', ridge: [.25, .55, .8], rain: 1, bolts: 1 },
      tornado: { up: [2, '#5b413c', 5, '#4a363a', 9, '#352a38', 14, '#231f31', 24, '#181729'], ink: ['#14111b', '#1f1a27', '#2d2535', '#3e3344', '#524454', '#6b5a66', '#8b767c', '#ae9890'], dim: '#30272f', vol: WHEEL, sun: .8, haze: 17000, town: .3, lamps: .2, wood: '#07070e', blue: '#17142a', slot: 1, ridge: [.2, .45, .7], bolts: 1 }
    },
    moroso: {
      clear: { up: [2, '#7ecbee', 5, '#5cb8ec', 9, '#3ba0e4', 14, '#2487d8', 22, '#1770c6', 35, '#105cae', 50, '#0c4c98'], ink: ['#7390b8', '#93aed0', '#b6cbe2', '#d8e5ef', '#f3f7f8', '#ffffff'], vol: { shape: 'heaps', cover: .20, big: [11, 10], ny: 32, S: 48, sea: 1, hero: [[3, 4700, 15, 28], [-17, 5300, 13, 22], [19, 4000, 9, 11], [34, 5000, 13, 20], [-33, 4300, 10, 12]] }, wood: '#2f6e5e', ridge: [.5, .68, .84], palm: 1 },
      fair: { up: [2, '#86cbea', 5, '#66b8e6', 9, '#46a0dc', 14, '#2d88d0', 22, '#1e72be', 35, '#155ea8', 50, '#104e94'], ink: ['#6b84a8', '#8aa2c2', '#aebfd8', '#d2dfea', '#f0f4f6', '#ffffff'], vol: { shape: 'heaps', cover: .5, big: [13, 14], ny: 32, S: 48, sea: 1, hero: [[-4, 4500, 16, 27], [15, 5200, 14, 23], [-21, 3900, 11, 13], [33, 4400, 12, 16], [-37, 5000, 14, 20]] }, wood: '#336a5c', ridge: [.54, .72, .86], palm: 1 },
      overcast: { up: [2, '#c6d6db', 6, '#bccdd4', 12, '#aabcc5', 30, '#9badb7'], ink: ['#82929e', '#94a3ae', '#a7b5be', '#bbc7ce', '#cfd9dd', '#e4ebeb'], vol: { shape: 'lid', low: 1, roof: .5, lump: 6, thick: 8, gaps: .22, ny: 20 }, sun: .12, base: .13, gain: 1.7, wood: '#4c6e66', ridge: [.58, .76, .9], palm: 1 },
      sunshower: { up: [2, '#d3cfba', 5, '#bccdca', 9, '#93bdd4', 14, '#6ba4d0', 22, '#4a88c0', 35, '#3472ac', 50, '#285f98'], ink: ['#646c8c', '#868aa2', '#b3a8a6', '#dfc8a4', '#fae6b2', '#fff8da'], vol: { shape: 'heaps', cover: .5, big: [13, 13], ny: 32, S: 48, hero: [[-5, 4600, 15, 24], [14, 5200, 13, 18], [-24, 4000, 13, 14], [32, 4600, 11, 14]] }, wood: '#4a6a58', ridge: [.55, .74, .88], palm: 1, rain: .35, bow: [304, 13] },
      rain: { up: [2, '#8ea2ab', 6, '#80939c', 12, '#6f828c', 30, '#62747e'], ink: ['#4e5e68', '#5d6d77', '#6d7d87', '#7f8f98', '#93a2aa', '#a9b7bd'], vol: { shape: 'lid', low: 0, roof: .5, lump: 7, thick: 12, gaps: .06, ny: 20 }, sun: .08, base: .10, gain: 1.8, wood: '#46605c', ridge: [.62, .84, .96], palm: 1, rain: 1 },
      storm: { up: [2, '#7c9a94', 5, '#6b8684', 9, '#4b636a', 16, '#36494f', 30, '#28373f'], ink: ['#1b2630', '#25323d', '#32414c', '#42545d', '#566a6e', '#70868a'], vol: { shape: 'shelf', ny: 26, S: 48, y0: 190, near: 5800 }, sun: .22, base: .10, gain: 1.45, haze: 16000, wood: '#33484a', blue: '#4a6470', ridge: [.6, .82, .95], palm: 1, rain: 1, bolts: 1 },
      hurricane: { up: [2, '#5c6b66', 5, '#4a5855', 10, '#384546', 30, '#2a3438'], ink: ['#161d20', '#222c2e', '#313d3e', '#465250', '#66716a', '#969a88', '#cfc7a6', '#fff3cf'], vol: EYE_OF, sun: .8, haze: 13000, eye: { side: .035, sun: [.10, .205] }, wood: '#2f4038', blue: '#46574e', slot: 1, ridge: [.55, .78, .92], palm: 1, rain: .5, bolts: 1 }
    }
  };
  /* The night sky over Salem, Ohio, on 24 July 2026 at 22:15: what stands low enough to be seen, and the bright ones above. Right ascension in hours, declination, brightness (0 = very bright), typed by hand */
  const HOUR = 17.05, LAT = 40.94, MOON = [185, 21.6], STARS = [5.28, 46, .1, 3.41, 49.9, 1.8, 3.14, 41, 2.1, 3.08, 53.5, 2.9, 3.72, 47.8, 3, 2.84, 55.9, 3.8, 2.9, 52.8, 3.9, 3.16, 49.6, 4, 2.74, 49.2, 4.1, .67, 56.5, 2.2, .15, 59.2, 2.3, .95, 60.7, 2.4, 1.43, 60.2, 2.7, 1.91, 63.7, 3.4, .82, 57.8, 3.4, .62, 53.9, 3.7, 2.48, 67.4, 4.5, 2.06, 72.4, 4, 5.06, 60.4, 4, 3.48, 59.9, 4.2, 4.9, 66.3, 4.3, 3.84, 71.3, 4.6, 5.99, 54.3, 3.7, 8.99, 48, 3.1, 9.06, 47.2, 3.6, 10.29, 42.9, 3.5, 10.37, 41.5, 3.1, 11.31, 33.1, 3.5, 11.3, 31.5, 3.8, 9.35, 34.4, 3.1, 8.5, 60.7, 3.4, 9.53, 63.1, 3.7, 9.55, 51.7, 3.2, 9.85, 59, 3.8, 11.06, 61.8, 1.8, 11.03, 56.4, 2.4, 11.9, 53.7, 2.4, 12.26, 57, 3.3, 12.9, 56, 1.8, 13.4, 54.9, 2, 13.79, 49.3, 1.9, 11.16, 44.5, 3, 11.77, 47.8, 3.7, .14, 29.1, 2.1, 1.16, 35.6, 2.1, 2.06, 42.3, 2.1, .66, 30.9, 3.3, 1.63, 48.6, 3.6, 23.03, 42.3, 3.6, 23.63, 46.5, 3.8, .95, 38.5, 3.9, 1.61, 41.4, 4.1, 23.06, 28.1, 2.4, 23.08, 15.2, 2.5, .22, 15.2, 2.8, 22.72, 30.2, 2.9, 22.69, 10.8, 3.4, 22.83, 24.6, 3.5, 21.74, 9.9, 2.4, 22.17, 6.2, 3.5, 10.14, 12, 1.4, 10.33, 19.8, 2, 11.82, 14.6, 2.1, 11.24, 20.5, 2.6, 11.24, 15.4, 3.3, 13.42, -11.2, 1, 12.69, -1.5, 2.7, 13.04, 11, 2.8, 13.58, -.6, 3.4, 12.93, 3.4, 3.4, 12.26, -17.5, 2.6, 12.57, -23.4, 2.7, 12.5, -16.5, 2.9, 13.32, -23.2, 3, 14.11, -26.7, 3.3, 15.28, -9.4, 2.6, 14.85, -16, 2.8, 15.07, -25.3, 3.3, 16.49, -26.4, 1, 17.56, -37.1, 1.6, 17.62, -43, 1.9, 16, -22.6, 2.3, 16.84, -34.3, 2.3, 17.71, -39, 2.4, 16.09, -19.8, 2.6, 16.6, -28.2, 2.8, 16.35, -25.6, 2.9, 15.98, -26.1, 2.9, 16.86, -38, 3, 18.4, -34.4, 1.9, 18.92, -26.3, 2.1, 19.04, -29.9, 2.6, 18.35, -29.8, 2.7, 18.47, -25.4, 2.8, 19.16, -21, 2.9, 18.1, -30.4, 3, 18.29, -36.8, 3.1, 18.76, -27, 3.2, 19.12, -27.7, 3.3, 20.35, -14.8, 3.1, 20.3, -12.5, 3.6, 21.78, -16.1, 2.8, 21.53, -5.6, 2.9, 22.1, -.3, 3, 21.44, -22.4, 3.7, 19.85, 8.9, .8, 14.26, 19.2, 0, 18.62, 38.8, 0, 20.69, 45.3, 1.3];

  /* The programs: "live" walks through the blocks, "flat" has only painted layers, "copy" enlarges the finished picture */
  function kit(gl) {
    const VS = `attribute vec3 aP;uniform vec4 uQ;uniform vec3 uF,uX,uY;varying vec3 vD;void main(){vec2 n=mix(uQ.xy,uQ.zw,aP.xy);vD=uF+uX*n.x+uY*n.y;gl_Position=vec4(aP.xy*2.-1.,0.,1.);}`;
    const FS = `varying vec3 vD;uniform sampler2D uA,uM,uL;uniform vec4 uS,uZ,uW,uT[3];uniform vec3 uTC,uD,uFl;uniform vec4 uB,uK[3];
float bay(vec2 p){vec2 q=mod(floor(p),4.);float a=mod(q.x+q.y*2.,4.),b=mod(q.x*3.+q.y,4.);return (a*4.+b)/16.;}
vec4 dots(float a,float y){return texture2D(uA,vec2((floor(fract(a)*${W}.)+.5)/${W}.,(y+.5)/${BACK + BANK + RIM}.));}
CLOUD
void main(){float q=bay(gl_FragCoord.xy),r=bay(gl_FragCoord.yx+vec2(2.,1.)),l=length(vD.xz),h=vD.y/l,a=atan(vD.x,vD.z)/6.2831853,row=floor(h/${DOT.toFixed(9)});vec4 c=vec4(0.);
vec4 m=texture2D(uM,vec2(fract((floor(fract(a)*${MW}.+q-.5)+.5)/${MW}.),(min(floor(${MH - 1}.*pow(max(h,0.),.6666667)+r),${MH - 1}.)+.5)/${MH}.));float f=.4;
if(row<${LINE}.){c=dots(a,${BACK + BANK + LINE - 1}.-max(row,-${RIM - LINE}.));f=.25;}
LIVE
if(c.a<.5&&row<${BANK}.&&row>=0.&&q<uS.w){c=dots(a+uS.x,${BACK + BANK - 1}.-row);f=1.;}
if(c.a<.5&&row<${BACK}.&&row>=0.){c=dots(a+uS.y,${BACK - 1}.-row);f=.4;}
if(c.a<.5){c=m;f=.6;}
vec3 o=mix(c.rgb,c.rgb*vec3(1.05,1.005,.95)+vec3(.012,.004,0.),uZ.y*floor(clamp(h*9.,0.,1.)*3.+q)/3.);
if(uZ.x>.01){float g=0.;for(int i=0;i<3;i++){vec2 e=vec2((fract(a-uK[i].x+.5)-.5)*6.2831853,h-uK[i].y);g=max(g,uK[i].w*exp(-dot(e,e*vec2(1.,2.2))*uK[i].z));}o+=vec3(.52,.58,.80)*(uZ.x*f*step(.008,h)*(.12+floor(g*5.+q)*.2))+uFl*floor(clamp(1.05-h*16.,0.,1.)*4.+q)*.25;}
if(uB.w>0.){float k=dot(normalize(vD),uB.xyz),z=clamp(h*22.+.1,0.,1.);vec2 x=vec2(k-.7360,.6293-k)/vec2(.0330,.0390);for(int i=0;i<2;i++){float e=i==0?x.x:x.y;if(e>0.&&e<1.&&q<(i==0?.62:.26)*z){e=floor(e*7.);o=e<1.?vec3(.95,.55,.52):e<2.?vec3(.97,.73,.47):e<3.?vec3(.97,.92,.55):e<4.?vec3(.62,.87,.57):e<5.?vec3(.53,.83,.87):e<6.?vec3(.55,.66,.93):vec3(.75,.60,.88);}}if(k>.769)o+=.022;}
gl_FragColor=vec4(o,1.);}`;
    const LIVE = `if(c.a<.5&&row>=0.){vec4 k=cloud(normalize(vD));if(k.x>0.&&q>=(k.x-uD.y)*uD.z&&r<uS.z){float v=(uW.x*floor(k.y/16.)/15.*(.62+.38*k.z)+uW.y*mod(k.y,16.)/15.*(.9-.2*k.w)-uW.z)*uW.w;
c=vec4(texture2D(uL,(floor(clamp(vec2(clamp(v,0.,.999)*7.+q,(1.-exp(-k.x*uD.x))*7.+r),0.,7.))+.5)/8.).rgb,1.);f=1.;
float w=0.;for(int i=0;i<3;i++)w+=uT[i].z*exp((dot(vD.xz/l,uT[i].xy)-1.)*uT[i].w-h*9.);c.rgb+=uTC*floor(w*4.+r)/5.;}}`;
    // a storm that turns around its middle: the ray is turned back and tipped instead (C.at in clouds.js does the same). uR = cosine and sine of how far it has turned, uH = the direction of its middle, its tilt, how far away that is
    const TURN = LIVE.replace('row>=0.', 'row>=0.&&uS.z>0.').replace('vec4 k=cloud(normalize(vD));', 'float e=max(0.,dot(vD.xz/l,uH.xy))*uH.z;vec4 k=cloud(normalize(vec3(vD.x*uR.x-vD.z*uR.y,vD.y+l*e,vD.x*uR.y+vD.z*uR.x)),vec3(uVo.x,uVo.y-e*uH.w,uVo.z));').replace(/float v=.*;\n/, 'float v=(uW.x*floor(k.y/16.)+uW.y*mod(k.y,16.))/15.*k.z;\n');
    const COPY = [`attribute vec3 aP;uniform vec2 uK;varying vec2 vU;void main(){vU=aP.xy*uK;gl_Position=vec4(aP.xy*2.-1.,0.,1.);}`, `precision mediump float;varying vec2 vU;uniform sampler2D uA;void main(){gl_FragColor=texture2D(uA,vU);}`];
    const sh = (k, s) => { const o = gl.createShader(k); gl.shaderSource(o, s); gl.compileShader(o); return o; }, make = (v, f) => { const p = gl.createProgram(), a = sh(gl.VERTEX_SHADER, v), b = sh(gl.FRAGMENT_SHADER, f); gl.attachShader(p, a); gl.attachShader(p, b); gl.bindAttribLocation(p, 0, 'aP'); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { if (g.console) console.warn('sky: ' + (gl.getShaderInfoLog(b) || gl.getProgramInfoLog(p))); return null; } const U = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const a = gl.getActiveUniform(p, i).name; U[a.replace('[0]', '')] = gl.getUniformLocation(p, a); } gl.useProgram(p); ['uA', 'uM', 'uL', 'uV'].forEach((n, i) => { if (U[n]) gl.uniform1i(U[n], i); }); return { p, U }; };
    const hp = gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT), fine = hp && hp.precision >= 23, pre = `precision ${fine ? 'highp' : 'mediump'} float;\n#define STEPS 64\n`, K = { slow: false };
    K.live = fine ? make(VS, pre + FS.replace('CLOUD', () => FT.clouds.GLSL).replace('LIVE', () => LIVE)) : null; K.flat = make(VS, pre + FS.replace('CLOUD', 'uniform sampler2D uV;').replace('LIVE', () => `if(c.a<.5&&row<${CARD}.&&row>=0.&&uS.z>r){c=texture2D(uV,vec2((floor(fract(a+uD.x)*${W}.)+.5)/${W}.,(${CARD - 1}.-row+.5)/${CARD}.));f=1.;}`)); K.copy = make(COPY[0], COPY[1]); K.storm = () => { if (K.turn === undefined) K.turn = fine ? make(VS, pre.replace('64', '88') + FS.replace('CLOUD', () => 'uniform vec4 uH;uniform vec2 uR;' + FT.clouds.TURN).replace('LIVE', () => TURN)) : null; return K.turn; }; K.ok = !!(K.flat && K.copy);
    // the square everything is drawn on, in the shape the renderer uses, so all four of its attribute arrays stay valid
    const d = new Float32Array(72); [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]].forEach((p, i) => { d[i * 12] = p[0]; d[i * 12 + 1] = p[1]; }); const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW);
    K.pose = () => { gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 48, 0); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 48, 12); gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 48, 24); gl.vertexAttribPointer(3, 4, gl.FLOAT, false, 48, 32); }; return K;
  }

  FT.sky = function (R, id, t, land) {
    const LL = LIGHT[id] || LIGHT.keystone, SS = SKY[id] || SKY.keystone, KINDS = FT.weather ? FT.weather.KINDS : {}, hd = land && land.hd || { keystone: 174, quaker: 189.1, moroso: 4.3 }[id] || 0, rings = land && land.rings || null, clear = { sun: t.env.sun.slice(), fogC: t.env.fogC.slice() };
    const C = FT.clouds(), map = new Art(W, BACK + BANK + RIM), air = new Art(MW, MH), lut = new Art(8, 8), keyOf = k => Object.keys(KINDS).find(n => KINDS[n] === k) || 'clear';
    let name = 'clear', S = SS.clear, L = LL.clear, seed = 1, painted = false, soon = false, job = null, dirty = [], card = null, G = null, fogC = [0, 0, 0]; const rays = FT.rays && R ? FT.rays(R) : null;
    // a compass direction and a height in degrees as a direction in the world
    const dirOf = (compass, high) => { const a = (hd - compass) * RAD, c = Math.cos(high * RAD); return [Math.sin(a) * c, Math.sin(high * RAD), Math.cos(a) * c]; }, unit = v => { const l = Math.hypot(v[0], v[1], v[2]); return [v[0] / l, v[1] / l, v[2] / l]; };
    const sunDir = () => unit(t.night ? dirOf(MOON[0], Math.max(35, MOON[1])) : L.sun || clear.sun);
    // light on the clouds at night: Youngstown in the north-east, Salem close by in the south, and under low clouds the floodlights of the strip itself, right where the finish shot looks. [x, z, strength, how narrow]
    const towns = () => S.town ? [[43, .95, 9], [190, .8, 5]].map(([c, s, n]) => { const d = dirOf(c, 0); return [d[0], d[2], s * S.town, n]; }).concat([[0, -1, S.lamps || 0, 11]]) : [[1, 0, 0, 1], [0, 1, 0, 1], [0, -1, 0, 1]], glowAt = (x, z, h, T) => { let k = 0; for (const q of T) k += q[2] * Math.exp((x * q[0] + z * q[1] - 1) * q[3]); return k * Math.exp(-h * 9); };
    const TOWN = [86, 58, 34];

    /* ---- the colours of the air: MW directions x MH heights, row 0 = the horizon. ---- */
    const rowH = j => Math.pow(j / (MH - 1), 1.5);
    function paintAir() {
      const stops = [[0, fogC]]; for (let i = 0; i < S.up.length; i += 2) stops.push([Math.tan(S.up[i] * RAD), rgb(S.up[i + 1])]); const T = towns(), s = sunDir(), bright = !t.night && (L.sunC || t.env.sunC)[0] > .5, warm = name === 'sunshower' ? [255, 226, 160] : [255, 246, 220];
      for (let j = 0; j < MH; j++) { const h = rowH(j); let k = 1; while (k < stops.length - 1 && stops[k][0] < h) k++; const c0 = mix3(stops[k - 1][1], stops[k][1], clamp((h - stops[k - 1][0]) / (stops[k][0] - stops[k - 1][0]), 0, 1));
        for (let i = 0; i < MW; i++) { const a = i / MW * TAU, x = Math.sin(a), z = Math.cos(a), n = 1 / Math.sqrt(1 + h * h); let c = c0; if (j && S.town) { const q = glowAt(x, z, h, T) * Math.min(1, j / 2); c = [c[0] + TOWN[0] * q, c[1] + TOWN[1] * q, c[2] + TOWN[2] * q]; }
          if (j && bright) { const q = (x * s[0] + h * s[1] + z * s[2]) * n, e = Math.exp((q - 1) * 14) * .75 + Math.exp((q - 1) * 3) * .16; c = mix3(c, warm, Math.min(1, e) * Math.min(1, j / 4)); }
          air.d[j * MW + i] = ink(c); } }
    }
    // the clouds' colours: light from left to right, taken over by the air from top to bottom
    function paintInk() { const P = S.ink.map(rgb), far = S.dim ? rgb(S.dim) : mix3(fogC, rgb(S.up[1]), .5); for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) { const u = i / 7 * (P.length - 1), k = Math.min(P.length - 2, u | 0); lut.d[j * 8 + i] = ink(mix3(mix3(P[k], P[k + 1], u - k), far, j / 7 * (S.eye ? 1 - i / 7 * .75 : 1))); } }

    /* ---- behind the clouds: stars, moon, a pale disc in the fog ---- */
    const at = (x, z, h, c) => { const px = (Math.atan2(x, z) / DOT + W) % W | 0, py = BACK - 1 - Math.round(h / DOT); if (py >= 0 && py < BACK) map.d[py * W + px] = c; return [px, py]; };
    const blot = (px, py, r, fn) => { for (let y = -Math.ceil(r); y <= r; y++) for (let x = -Math.ceil(r); x <= r; x++) if (x * x + y * y <= r * r + .3 && py + y >= 0 && py + y < BACK) { const c = fn(x / r, y / r, px + x, py + y); if (c) map.d[(py + y) * W + (px + x + W) % W] = c; } };
    function paintBack(sd) {
      map.d.fill(0, 0, W * BACK); const r = FT.rng(sd + 5); if (S.eye) hole();
      if (S.stars) {
        const sky = (ra, dec) => { const H = (HOUR - ra) * 15 * RAD, d = dec * RAD, p = LAT * RAD, up = Math.sin(d) * Math.sin(p) + Math.cos(d) * Math.cos(p) * Math.cos(H), e = -Math.cos(d) * Math.sin(H), n = Math.sin(d) * Math.cos(p) - Math.cos(d) * Math.sin(p) * Math.cos(H), v = dirOf(Math.atan2(e, n) / RAD, 0), q = Math.hypot(e, n); return [v[0], v[2], up / q]; }, shades = ['#3a3f6e', '#5a608e', '#8890b8', '#c0c8e4', '#f4f6ff'].map(c => ink(rgb(c)));
        // the Milky Way as dust, then faint stars without names, then the real ones
        const sn = Math.sin(27.13 * RAD), cn = Math.cos(27.13 * RAD); for (let i = 0; i < 9000; i++) { const l = r() * TAU, b = (r() + r() + r() - 1.5) * .22, l1 = 122.93 * RAD - l, dec = Math.asin(sn * Math.sin(b) + cn * Math.cos(b) * Math.cos(l1)), ra = 192.86 + Math.atan2(Math.cos(b) * Math.sin(l1), cn * Math.sin(b) - sn * Math.cos(b) * Math.cos(l1)) / RAD, q = sky(ra / 15, dec / RAD); if (q[2] > .06 && q[2] < .8 && r() < smooth(.05, .4, q[2]) * .9 + .1) at(q[0], q[1], q[2], ink(rgb(r() < .75 ? '#1c2048' : r() < .7 ? '#262b58' : '#3a4070'))); }
        for (let i = 0; i < 900; i++) { const a = r() * TAU, h = .03 + r() * .74; at(Math.sin(a), Math.cos(a), h, shades[r() * r() * 2.6 * smooth(0, .2, h) | 0]); }
        for (let i = 0; i < STARS.length; i += 3) { const q = sky(STARS[i], STARS[i + 1]), m = STARS[i + 2] + .35 / Math.max(.05, q[2]) * .25; if (q[2] < .012) continue; const k = clamp(Math.round(5.2 - m), 0, 4), p = at(q[0], q[1], q[2], shades[k]); if (m < 2.3) for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) blot(p[0] + x, p[1] + y, .4, () => shades[m < 1 ? 2 : 1]); }
      }
      if (S.moon) { const d = dirOf(MOON[0], 0), [px, py] = at(d[0], d[2], Math.tan(MOON[1] * RAD), 0), c = ['#6c6f8c', '#cfc9ae', '#efe9cd', '#fbf7e2'].map(q => ink(rgb(q))); blot(px, py, 9, (u, v, x, y) => bay(x, y) < .9 - Math.hypot(u, v) * .9 ? ink(rgb('#1d2147')) : 0); blot(px, py, 5.4, (u, v) => u < -.62 - v * v * .1 ? c[0] : hash(u * 4 + 9 | 0, v * 4 + 9 | 0, 3) < .24 ? c[1] : u + v > .5 ? c[2] : c[3]); }
      if (S.disc) { const [co, up, c0, c1] = S.disc, d = dirOf(co, 0), [px, py] = at(d[0], d[2], Math.tan(up * RAD), 0), a = ink(rgb(c0)), b = ink(rgb(c1)); blot(px, py, 17, (u, v, x, y) => bay(x, y) < 1 - Math.hypot(u, v) * 1.05 ? b : 0); blot(px, py, 7, () => a); }
    }

    // the clear sky in the eye of the hurricane: pale over the far wall, blue above, the sun with a glow around it. Its middle is at angle 0, the shift in paintPicture brings it to its place
    function hole() {
      const [side, high] = S.eye.sun, B = [[.05, '#dfeae2'], [.10, '#b9dbe4'], [.155, '#7dbbe2'], [.22, '#4796d4'], [.36, '#2c78bf']].map(q => [q[0], rgb(q[1])]), warm = [255, 244, 206];
      for (let q = -160; q < 160; q++) for (let row = 14; row < 150; row++) {
        const x = q & W - 1, h = row * DOT, d = Math.hypot(q * DOT - side, h - high), b = bay(x, row), e = bay(x + 2, row + 1); let k = 1; while (k < B.length - 1 && B[k][0] < h) k++; const u = clamp((h - B[k - 1][0]) / (B[k][0] - B[k - 1][0]), 0, 1), n = field2(q, row);
        let c = mix3(B[k - 1][1], B[k][1], Math.floor(u * 3 + b) / 3); if (n > .62 + h * .5) c = mix3(c, [255, 255, 255], n > .72 + h * .5 ? .4 : .22); c = mix3(c, warm, Math.min(1, Math.floor(Math.exp(-d * 12.5) * 6 + e) / 6)); map.d[(BACK - 1 - row) * W + x] = d < .0205 ? 0xffffffff : d < .027 ? ink([255, 250, 224]) : ink(c); }
    }
    // thin streaks of ice in it
    const field2 = (x, y) => { const u = (x + 512) / 26 + y / 40, v = y / 3.4, i = u | 0, j = v | 0, a = u - i, b = v - j, n = (p, q) => hash(p, q, 23); return lerp(lerp(n(i, j), n(i + 1, j), a), lerp(n(i, j + 1), n(i + 1, j + 1), a), b); };

    // thin high veils of ice, a flat noise seen from below, so it runs together toward the horizon. They take longest, so they are painted during the race
    function* veil() {
      const A = field(256, 256, 3, 26, seed + 1); yield; const B = field(256, 256, 9, 60, seed + 2), c = ink(mix3(rgb(S.up[7]), [255, 255, 255], .34)), c2 = ink(mix3(rgb(S.up[7]), [255, 255, 255], .62)); yield;
      for (let y = 0; y < BACK - 20; y++) { const h = (BACK - 1 - y) * DOT, k = 36 / (h + .06), thin = 4 * smooth(.06, .3, h), cut = .72 - S.veil * .22; for (let x = 0; x < W; x++) { const u = SX[x] * k, v = CZ[x] * k, i = (u * .8 + v * .6 & 255) + ((v * .8 - u * .6) * 1.7 & 255) * 256, m = (A[i] * .66 + B[i] * .34 - cut) * thin; if (m > bay(x, y)) map.d[y * W + x] = m - .5 > bay(x + 1, y + 2) ? c2 : c; } if (y & 1) yield; }
      for (let y = 0; y < BACK; y += 16) dirty.push(y);
    }

    /* ---- the edge of the world: three real rings of hills, taller than they are, with woods on top, sinking into the haze at their feet ---- */
    function paintRim(sd) {
      const y0 = BACK + BANK, fog = ink(fogC); map.d.fill(0, y0 * W, (y0 + LINE) * W); map.d.fill(fog, (y0 + LINE) * W, map.d.length); const wood = rgb(S.wood), T = towns();
      if (S.ridge[0] < 1) for (let q = 2; q >= 0; q--) {
        const ring = rings && rings[q], nz = field(W, 1, [260, 380, 520][q], 1, 77 + q), n2 = field(W, 1, [700, 800, 900][q], 1, 87 + q), top = mix3(mix3(wood, rgb(S.blue || '#5d7ba6'), [.18, .62, .85][q]), fogC, S.ridge[q]), low = mix3(top, fogC, .72), tall = S.palm ? [3.2, 2.2, 1.4][q] : [1.7, 1, .5][q], hue = q === 0 && !t.night && !S.palm ? [[1.10, .92, .80], [.92, 1.02, .82], [1.14, 1.04, .78], [.98, .90, .94]] : null;
        for (let x = 0; x < W; x++) {
          const u = x / W * 512, i = u | 0, v = ring ? lerp(ring[(i + 511) & 511] + ring[i] * 2 + ring[(i + 1) & 511], ring[i] + ring[(i + 1) & 511] * 2 + ring[(i + 2) & 511], u - i) / 4 : 60; let e = Math.max(-.02, (v - 60) * .04 * 2.3 * RAD) / DOT; if (id === 'keystone' && q === 2) { const c = (((hd - x / W * 360) % 360) + 360) % 360, w = smooth(44, 74, c) * (1 - smooth(128, 176, c)); e = Math.max(e, w * (11.5 + Math.sin(c * .13) * .8 + Math.sin(c * .41) * .5 - smooth(92, 96, c) * (1 - smooth(97, 101, c)) * 4)); }      // Chestnut Ridge, a long level crest 15 to 25 km away in the east, with the gap of the river
          e += (nz[x] + n2[x] * .7) * tall + (2 - q) * .6; const y1 = Math.round(e), deep = Math.max(4, y1 * .9 + 2);
          for (let y = y1; y > -1; y--) { const k = (y1 - y) / deep, m = k + (bay(x, y) - .5) * .5, w = hue && hue[Math.min(3, (hash(x + (y & 1) >> 1, y >> 1, 5) * .55 + n2[(x * 3 + y * 40) & 2047] * .45) * 4 | 0)], c1 = w ? [top[0] * w[0], top[1] * w[1], top[2] * w[2]] : top; map.d[(y0 + LINE - 1 - y) * W + x] = y < 1 && bay(x, y) < .6 ? fog : ink(y === y1 && !t.night ? mix3(c1, fogC, -.06) : m < .4 ? c1 : m < .8 ? mix3(c1, low, .5) : low); }
        }
      }
      // single lights at night, more of them toward the towns
      if (t.night && S.ridge[0] < 1) for (let x = 0; x < W; x++) { const a = x * DOT, k = glowAt(Math.sin(a), Math.cos(a), 0, T); if (hash(x, 9, 4) < .03 + k * .09) map.d[(y0 + LINE - 2 - (hash(x, 2, 6) * 4 | 0)) * W + x] = ink(rgb(hash(x, 1, 3) < .7 ? '#ffcf82' : '#cfe0ff')); }
    }

    /* ---- the far bank, 6 to 15 km away: the same volume, walked by the processor from a place where nothing looks the same as near by. Then rain or snow hanging down in the distance ---- */
    const Q = { sun: [0, 1, 0], w: [.62, .38, .1, 1.1], haze: 9000 };
    // light on a block: byte = sun and sky, face = the side that was hit. The shader does the same
    const SIDE = [.94, .94, .86, 1, 1];      // a turning storm: how bright each side of a block is, the same for the picture chip in paintPicture
    function shade(A, face, metres, b1, b2) { if (hub()) return lut.d[Math.min(7, (1 - Math.exp(-metres / Q.haze)) * 7 + b2 | 0) * 8 + Math.min(7, clamp((Q.w[0] * (A >> 4) + Q.w[1] * (A & 15)) / 15 * SIDE[face], 0, .999) * 7 + b1 | 0)]; const s = Q.sun, q = Math.max(0, face === 0 ? -s[0] : face === 1 ? s[0] : face === 2 ? -s[1] : face === 3 ? -s[2] : s[2]), v = (Q.w[0] * (A >> 4) / 15 * (.62 + .38 * q) + Q.w[1] * (A & 15) / 15 * (face === 2 ? .7 : .9) - Q.w[2]) * Q.w[3]; return lut.d[Math.min(7, (1 - Math.exp(-metres / Q.haze)) * 7 + b2 | 0) * 8 + Math.min(7, clamp(v, 0, .999) * 7 + b1 | 0)]; }
    const lift = (c, k) => { const r = (c & 255) + TOWN[0] * k, e = (c >> 8 & 255) + TOWN[1] * k, b = (c >> 16 & 255) + TOWN[2] * k; return ink([r, e, b]); };
    function* bank() {
      map.d.fill(0, W * BACK, W * (BACK + BANK)); const T = towns(), y1 = BACK + BANK - 1;
      if (S.vol && !S.slot && S.vol.shape !== 'shelf') for (let row = 3; row < 58; row++) { const h = row * DOT, n = 1 / Math.sqrt(1 + h * h); for (let x = 0; x < W; x++) { const sx = SX[x], sz = CZ[x], m = C.ray(4750, 12, 3400, sx * n, h * n, sz * n, 6700, 16000); if (m) { let c = shade(C.A, C.face, m, bay(x, row), bay(x + 2, row + 1)); if (S.town) c = lift(c, Math.floor(glowAt(sx, sz, h, T) * 4 + bay(x + 2, row + 1)) / 5); map.d[(y1 - row) * W + x] = c; } if ((x & 255) === 255) yield; } }
      // a second storm far away, seen whole from behind the front: a tower that spreads into an anvil where the air stops rising
      if (S.vol && S.vol.shape === 'shelf') { const x0 = 1.72 / DOT, w = 118, tall = 74, n1 = field(256, 256, 9, 9, seed + 41), n2 = field(256, 256, 30, 30, seed + 42); for (let row = 0; row < tall; row++) { const v = row / tall, out = smooth(.60, .92, v), half = w * (.30 - .06 * v + out * .72); for (let q = -w; q < w * 1.7; q++) { const i = (q + w & 255) + row * 3 % 256 * 256, k = n1[i] * .6 + n2[i] * .4, e = Math.abs(q - out * w * .45) / half + (k - .5) * (.7 - out * .45); if (e > 1 || v > .95 - e * .10) continue; const x = x0 + q & W - 1, l = .16 + v * .5 + (k - .5) * .9 + (q > 0 ? -.08 : .1) - out * .10; map.d[(y1 - row) * W + x] = lut.d[(4 + bay(x + 2, row + 1) | 0) * 8 + Math.min(7, clamp(l, 0, .999) * 7 + bay(x, row) | 0)]; } yield; } }
      const rain = S.rain || S.snow; if (rain) { const r = FT.rng(seed + 31), c = ink(S.snow ? mix3(fogC, [255, 255, 255], .22) : mix3(mix3(rgb(S.ink[1]), fogC, .42), rgb(S.up[3]), .2)), n = 9 + rain * 13 | 0, lean = clamp((S.go || 9) * .012, 0, .7);
        for (let i = 0; i < n; i++) { const x0 = r() * W, w = 18 + r() * r() * 56 | 0, tall = 34 + r() * 22, k = (.42 + rain * .38) * (.7 + r() * .5), st = r() * 99 | 0; for (let row = 0; row < tall; row++) { for (let q = -w; q < w; q++) { const x = Math.round(x0 + q + row * lean) & W - 1, e = Math.abs(q) / w, v = k * smooth(1, .1, e + (hash(q >> 1, st, 2) - .5) * .5) * (.72 + hash(q, st, 1) * .5) * (1 - smooth(tall * .6, tall, row)); if (v > bay(x, row)) map.d[(y1 - row) * W + x] = S.town ? lift(c, Math.floor(glowAt(SX[x], CZ[x], row * DOT, T) * 4 + bay(x + 2, row + 1)) / 5) : c; } if (row & 1) yield; } } }
      for (let y = BACK; y < BACK + BANK; y += 16) dirty.push(y);
    }
    // how far the near clouds go. The front of a storm must end before the volume repeats, or its back edge shows behind the camera
    const reach = () => S.vol && S.vol.near || NEAR, hub = () => S.vol && S.vol.hub || null;
    // the near clouds painted once round, as they look from the place of the finish shot
    function* cards(from, to) { const T = towns(), wheel = hub(); if (wheel) C.at(wheel, 0, 0); for (let row = wheel ? 0 : 7; row < CARD; row++) { const h = (row + .5) * DOT, n = 1 / Math.sqrt(1 + h * h); for (let i = from; i < to; i++) { const x = i & W - 1, sx = SX[x], sz = CZ[x], m = wheel ? C.see(sx, h, sz, reach()) : C.ray(0, 12, 620, sx * n, h * n, sz * n, 0, reach()); if (m && !(m > reach() - 350 && bay(x, row) < (m - reach() + 350) / 350)) { let c = shade(C.A, C.face, m, bay(x, row), bay(x + 2, row + 1)); if (S.town) c = lift(c, Math.floor(glowAt(wheel ? -sx : sx, wheel ? -sz : sz, h, T) * 4 + bay(x + 2, row + 1)) / 5); card.d[(CARD - 1 - row) * W + x] = c; } if ((i & 255) === 255) yield; } } }
    // the finished card to the picture chip
    const deal = () => { if (!G) return; const gl = R.gl; G.card = tex(gl, 0, G.card); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, W, CARD, 0, gl.RGBA, gl.UNSIGNED_BYTE, bytes(card.d, 0, W * CARD)); G.carded = seed + name; };
    function* later() { if (S.vol) while (!C.ready) { C.step(0); yield; } yield* bank(); H.far = true; if (S.veil) yield* veil(); if (S.vol && H.cards) { card = card || new Art(W, CARD); card.d.fill(0); if (hub()) { yield* cards(-380, 380); deal(); yield; yield* cards(380, W - 380); } else yield* cards(0, W); deal(); } }      // a turning storm: first the side that is looked at

    function paint() {
      fogC = (L.fogC || clear.fogC).map(v => v * 255); paintAir(); paintInk(); paintBack(seed); paintRim(seed); painted = true; const k = S.sun === undefined ? .62 : S.sun; Q.sun = sunDir(); Q.w = [k, 1 - k, S.base === undefined ? .10 : S.base, S.gain || 1.22]; Q.haze = S.haze || 9000; dirty = ['all'];
    }
    const H = {
      far: false, cards: false, clouds: C, kinds: SS, get name() { return name; }, parts: { map, air, lut, Q, towns: () => towns(), shade: (...a) => shade(...a), rowH, W, BACK, BANK, RIM, LINE, DOT, MW, MH, EYE },
      get reach() { return reach(); }, light(kind) { return LL[keyOf(kind)] || LL.clear; },
      day(kind, sd) { H.cards = slow(); beat.n = beat.sum = beat.at = 0; M.t = -1; M.x = M.z = M.turn = M.near = M.far = M.spin = 0; M.a = Math.PI; M.seen = M.lazy = false; soon = false; name = keyOf(kind); S = SS[name] || SS.clear; L = LL[name] || LL.clear; seed = sd >>> 0; painted = false; H.far = false; H.look = S; if (S.vol) C.plan(Object.assign({}, S.vol, { seed, sun: sunDir() })); job = later(); },
      ready() { if (!painted) paint(); if (R) wire(); if (hub() && !soon) { soon = true; C.step(260); if (R && G) while (C.todo.length) send(); } },      // a turning storm is looked at from the launch on: its blocks grow behind the curtain
      get eye() { return S.eye ? M.eye : null; }, beams(o) { if (S.eye && rays) rays.draw(o, M); },
      work(ms) { if (R && ms < 4) { pulse(false); if (hub()) ms = 3; } if (!job) { if (rest()) send(); return !rest(); } if (!painted) paint(); const e = performance.now() + ms; try { do if (job.next().done) { job = null; break; } while (performance.now() < e); if (R) send(); } catch (x) { job = null; if (g.console) console.warn('sky: ' + (x && x.stack || x)); } return !job && !rest(); },      // no cloud is worth a race
      draw(o) { if (!painted || !G) H.ready(); if (G) { if (o.since > 0) pulse(true); paintPicture(o); } },
      free() { if (rays) rays.free(); if (G) { for (const n of ['map', 'air', 'lut', 'vol', 'card']) if (G[n]) R.gl.deleteTexture(G[n]); G = null; } job = null; }
    };

    /* ---- the graphics chip ---- */
    const TH = BACK + BANK + RIM, bytes = (u32, from, n) => new Uint8Array(u32.buffer, from * 4, n * 4);
    function tex(gl, unit, old) { const x = old || gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, x); if (!old) { for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST); } return x; }
    // everything painted goes to the chip; the programs are shared by all strips
    function wire() {
      const gl = R.gl, K = R.heaven = R.heaven || kit(gl); if (!K.ok) return; if (hub()) K.storm(); if (rays && S.eye) rays.ready(); if (!G) { G = { ny: 0 }; dirty = ['all']; } gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      if (dirty[0] === 'all') { G.map = tex(gl, 0, G.map); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, W, TH, 0, gl.RGBA, gl.UNSIGNED_BYTE, bytes(map.d, 0, W * TH)); G.air = tex(gl, 0, G.air); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, MW, MH, 0, gl.RGBA, gl.UNSIGNED_BYTE, bytes(air.d, 0, MW * MH)); G.lut = tex(gl, 0, G.lut); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 8, 8, 0, gl.RGBA, gl.UNSIGNED_BYTE, bytes(lut.d, 0, 64)); dirty = []; }
      const ny = S.vol ? S.vol.ny || 24 : 0; if (ny && K.live && G.ny !== ny) { G.vol = tex(gl, 0, G.vol); G.ny = ny; gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE_ALPHA, W, 256 * Math.ceil(ny / 8), 0, gl.LUMINANCE_ALPHA, gl.UNSIGNED_BYTE, null); } G.sent = 0;
    }
    // what has become ready since the last time, a little at once
    const rest = () => !!G && (!!(G.vol && C.todo.length) || dirty.length > 0 && dirty[0] !== 'all');
    function send() {
      if (!G) return; const gl = R.gl; let n = 0; if (C.todo.length && G.vol) { gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); tex(gl, 0, G.vol); while (C.todo.length && n++ < 2) { const y = C.todo.shift(); gl.texSubImage2D(gl.TEXTURE_2D, 0, (y & 7) * 256, (y >> 3) * 256, 256, 256, gl.LUMINANCE_ALPHA, gl.UNSIGNED_BYTE, C.data.subarray(y * 131072, (y + 1) * 131072)); G.sent++; } return; }
      if (dirty.length && dirty[0] !== 'all') { gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); tex(gl, 0, G.map); while (dirty.length && n++ < 2) { const y = dirty.shift(); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, y, W, 16, gl.RGBA, gl.UNSIGNED_BYTE, bytes(map.d, y * W, W * 16)); } }
    }
    /* Three steps: live for every picture; live for every second picture, at once, when the shot stutters; and from the next race on the painted cards. A race that already runs under 48 pictures a second gets the cards too.
       The race in front of the tornado is a long look back with a lot more in it than the sky: when that stutters only this race gets every second picture of the sky (M.lazy), and never while the camera swings round */
    const slow = () => { const K = R && R.heaven; return !!K && (!K.live || K.slow); }, beat = { at: 0, n: 0, sum: 0, race: 16.7 };
    function pulse(shot) { const now = performance.now(), d = now - beat.at; beat.at = now; if (d < 4 || d > 120) return; beat.n++; beat.sum += d; const K = R.heaven; if (!shot) { if (beat.n >= 90) { beat.race = beat.sum / beat.n; beat.n = beat.sum = 0; if (K && beat.race > 21) { K.lazy = 1; if (!H.cards) { H.cards = true; K.slow = true; if (!job) job = S.vol ? later() : null; } } } } else if (beat.n >= 14) { const a = beat.sum / beat.n; beat.n = beat.sum = 0; if (K && a > Math.max(21, beat.race * 1.35)) { if (hub() && !S.eye) M.lazy = true; else { K.lazy = 1; K.slow = true; } } H.pace = [+beat.race.toFixed(1), +a.toFixed(1)]; } }
    /* Where the middle of a turning storm stands and how far it has turned. The storm over the tornado: straight up the strip. The eye of the hurricane: there too, until the last shot. That may look to either side of the strip, and storm.js can swing it over to the
       other car, so the eye goes where the camera goes, a little left of the middle, quickly while it swings and slowly afterwards. What a finger does to the view does not count. M.a = its direction, M.sun = the way to the sun in it, M.swing = still on the move, M.eye = for others */
    function steer(o, dt, fresh) {
      const v = S.vol, E = S.eye, q = clamp((o.since - 1.1) / 2.6, 0, 1), still = calm() ? .35 : 1; M.spin = (M.spin + v.turn * dt * still * (1 + (E && o.since > 0 ? 20 * q * (1 - q) : 0))) % TAU; if (!E) { M.a = Math.PI; return; }
      const y = (o.yaw || 0) - (o.c && o.c.yaw || 0), off = Math.atan2(Math.sin(-y - Math.PI), Math.cos(-y - Math.PI)), rate = dt > 0 ? Math.abs(y - M.y) / dt : 9; if (dt > 0 || fresh) M.y = y; const look = o.since > 0 && Math.abs(off) < .5, to = look ? Math.PI + clamp(off, -.3, .3) + E.side : M.seen ? M.a : Math.PI;
      M.a = fresh || look && !M.seen ? to : M.a + (to - M.a) * Math.min(1, dt * (1.2 + 9 * Math.min(1, rate * 2))); M.seen = o.since > 0 && (look || M.seen); M.swing = !look || rate > .12;
      const a = M.a + E.sun[0], l = Math.hypot(1, E.sun[1]); M.sun[0] = Math.sin(a) / l; M.sun[1] = E.sun[1] / l; M.sun[2] = Math.cos(a) / l; M.eye.a = M.a; M.eye.w = Math.asin(v.eye / v.hub[0]) + .03;
    }
    const M = { spin: 0, a: Math.PI, y: 0, seen: false, swing: true, lazy: false, sun: [0, .2, -1], eye: { a: Math.PI, w: .26 }, lit: false, spots: [[0, 0, 1, 0], [0, 0, 1, 0], [0, 0, 1, 0]], t: -1, x: 0, z: 0, turn: 0, high: 0, near: 0, far: 0 };
    function paintPicture(o) {
      const gl = R.gl, K = R.heaven, v = R.view || [0, 0, gl.canvas.width, gl.canvas.height], size = K.size || Math.max(1, Math.round(gl.canvas.width / 195)), e = o.eye; if (!K.ok) return;
      if (job || rest()) H.work(4);                                              // the race was too short for all of it: go on while the camera turns
      // the direction of every dot: F in the middle, X to the right edge, Y to the upper one
      const I = FT.M.inv(o.vp), at = (x, y) => { const q = FT.M.pt(I, [x, y, 1]); return [q[0] - e[0], q[1] - e[1], q[2] - e[2]]; }, a = at(-1, -1), b = at(1, -1), c = at(-1, 1), s = 1 / Math.hypot(a[0] + (b[0] - a[0]) / 2 + (c[0] - a[0]) / 2, a[1], a[2]), X = [0, 1, 2].map(i => (b[i] - a[i]) / 2 * s), Y = [0, 1, 2].map(i => (c[i] - a[i]) / 2 * s), Z = [0, 1, 2].map(i => a[i] * s + X[i] + Y[i]);
      const edge = q => (-.024 - Z[1] - X[1] * q) / (Y[1] || 1e-6), low = clamp(Math.min(edge(-1), edge(1)), -1, 1), cols = Math.ceil(v[2] / size), all = Math.ceil(v[3] / size), y0 = clamp(Math.floor((low + 1) / 2 * v[3] / size), 0, all), rows = all - y0; if (rows < 1) return;
      // the wind carries the clouds. On the win they hurry for two seconds, the near ones farther than the far ones, then they are slow again
      const wheel = hub(), fresh = M.t < 0 || Math.abs(o.time - M.t) > .4, dt = M.t < 0 ? 0 : clamp(o.time - M.t, 0, .1), still = calm() ? .2 : 1, go = S.go || 9, wx = o.wind && Math.hypot(o.wind[0], o.wind[1]) > .5 ? unit([o.wind[0], 0, o.wind[1]]) : [.94, 0, .34], q = clamp((o.since - 1.1) / 2.6, 0, 1), rush = 1 - Math.pow(1 - q, 3); M.t = o.time; M.x += wx[0] * go * dt * still; M.z += wx[2] * go * dt * still; M.turn += go * dt * still / 9000 / TAU; if (wheel) { steer(o, fresh ? 0 : dt, fresh); if (fresh && C.ready && !C.todo.length) M.near = 1; } if (dt || !M.near) { M.near = C.ready && !C.todo.length ? Math.min(1, M.near + (o.since > 0 ? dt * 2 : 1)) : 0; M.far = H.far && !dirty.length ? Math.min(1, M.far + (o.since > 0 ? dt * 2 : 1)) : 0; }
      const far = (o.since > 0 ? rush : 0) * still * (170 + go * 4), P = C.P, go3 = wheel ? K.turn : K.live, live = !!(S.vol && go3 && G.vol && (wheel || M.near > 0) && !(K.slow && H.cards)), flat = !live && S.vol && G.carded === seed + name, pr = live ? go3 : K.flat, U = pr.U, B = 256 * (P ? P.S : 40), wrap = x => ((x % B) + B) % B;
      if (!K.tex || K.w < cols || K.h < all) { K.w = Math.max(K.w || 0, cols); K.h = Math.max(K.h || 0, all); K.tex = tex(gl, 0, K.tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, K.w, K.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); K.fb = K.fb || gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, K.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, K.tex, 0); } else gl.bindFramebuffer(gl.FRAMEBUFFER, K.fb);
      const calmly = !wheel || !K.last || Math.hypot(Z[0] - K.last[3], Z[1] - K.last[4], Z[2] - K.last[5]) < .012, again = (K.lazy || M.lazy) && live && calmly && K.last && K.last[0] === rows && K.last[1] === y0 && K.last[2] === v[0] && (K.odd = !K.odd); if (!again) { K.last = [rows, y0, v[0], Z[0], Z[1], Z[2]];      // on a split screen each half has a picture of its own, so nothing can be used twice

      gl.disable(gl.SCISSOR_TEST); gl.viewport(0, 0, cols, rows); gl.useProgram(pr.p); K.pose(); tex(gl, 0, G.map); tex(gl, 1, G.air); tex(gl, 2, G.lut); if (live || flat) tex(gl, 3, live ? G.vol : G.card); gl.activeTexture(gl.TEXTURE0);
      const fl = o.flash || 0; if (fl > .02 && !M.lit) M.spots = [0, 1, 2].map(i => [-(o.yaw || 0) / TAU + [0, .13, -.15][i] + (Math.random() - .5) * [.09, .1, .1][i], .07 + Math.random() * .13, 22 + Math.random() * 40, 1 - i * .15]); M.lit = fl > .02;
      // a flash makes the haze over the land brighter (view.js), and the horizon has to go with it
      const base = o.light && o.light.fogC, now = R.env && R.env.fogC, flare = base && now ? now.map((q, i) => Math.max(0, q - base[i])) : [0, 0, 0];
      const y1 = y0 * size / v[3] * 2 - 1; gl.uniform4f(U.uQ, -1, y1, cols * size / v[2] * 2 - 1, y1 + rows * size / v[3] * 2); gl.uniform3fv(U.uF, Z); gl.uniform3fv(U.uX, X); gl.uniform3fv(U.uY, Y);
      const turn = -M.turn - far / 11000 / TAU; gl.uniform4f(U.uS, turn, S.eye ? -M.a / TAU : S.stars || S.disc ? 0 : turn * .6, live ? M.near : flat ? 1 : 0, M.far); if (flat) gl.uniform3f(U.uD, wheel ? -M.a / TAU : -(M.turn * 9000 + far / TAU) / 3600, 0, 0); gl.uniform3fv(U.uFl, flare); gl.uniform4fv(U.uK, [].concat(...M.spots)); gl.uniform4f(U.uZ, fl, S.sun === undefined && S.vol ? (o.win || 0) * .9 : 0, 0, 0); if (S.bow) { const d = dirOf(S.bow[0], S.bow[1]); gl.uniform4f(U.uB, -d[0], -d[1], -d[2], 1); } else gl.uniform4f(U.uB, 0, 1, 0, 0); const T = towns(); gl.uniform4fv(U.uT, [].concat(...T)); gl.uniform3f(U.uTC, TOWN[0] / 255, TOWN[1] / 255, TOWN[2] / 255);
      if (live && wheel) { const V = C.at(wheel, M.a, M.spin); gl.uniform2f(U.uVs, 1 / W, 1 / (256 * Math.ceil(P.ny / 8))); gl.uniform2f(U.uR, V[2], V[3]); gl.uniform4f(U.uH, V[0], V[1], wheel[1], wheel[0]); gl.uniform3f(U.uVo, V[7], -wheel[2], V[8]); gl.uniform3f(U.uVr, 0, reach() / P.S, P.ny); gl.uniform3f(U.uSun, SIDE[0], SIDE[2], SIDE[3]); gl.uniform4fv(U.uW, Q.w); gl.uniform3f(U.uD, P.S / Q.haze, (reach() - 350) / P.S, P.S / 350); }
      else if (live) { gl.uniform2f(U.uVs, 1 / W, 1 / (256 * Math.ceil(P.ny / 8))); gl.uniform3f(U.uVo, wrap(e[0] - M.x - wx[0] * far) / P.S, (e[1] - P.y0) / P.S, wrap(e[2] - C.ZE - M.z - wx[2] * far) / P.S); gl.uniform3f(U.uVr, 0, reach() / P.S, P.ny); gl.uniform3fv(U.uSun, Q.sun); gl.uniform4fv(U.uW, Q.w); gl.uniform3f(U.uD, P.S / Q.haze, (reach() - 350) / P.S, P.S / 350); }
      gl.drawArrays(gl.TRIANGLES, 0, 6); } else K.pose();
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.enable(gl.SCISSOR_TEST); gl.viewport(v[0], v[1] + y0 * size, cols * size, rows * size); gl.useProgram(K.copy.p); gl.bindTexture(gl.TEXTURE_2D, K.tex); gl.uniform2f(K.copy.U.uK, cols / K.w, rows / K.h); gl.drawArrays(gl.TRIANGLES, 0, 6); gl.viewport(v[0], v[1], v[2], v[3]); H.info = { live, cards: !!flat, cols, rows, size };
    }
    H.day(KINDS.clear, 1); return H;
  };
})(typeof window !== 'undefined' ? window : globalThis);
