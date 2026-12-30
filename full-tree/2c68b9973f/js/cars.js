/* The cars, all of them as they left the factory: gear ratios, weights with a driver, redlines, quarter-mile times. What can be done to them is in parts.js.
   et / mph are what a near-perfect pass should run; tools/calibrate.mjs turns them into power and grip (js/cal.js) so the physics really produces
   those times. Slowest to quickest. The free first car is FT.CAR.nova, not the first in the list. */
(function (g) {
  const FT = g.FT = g.FT || {};

  /* src: 'test' = published test or factory figure for that model, 'est' = an estimate
     shift: where the light comes on   red: redline   blow: where it breaks   boost: launch rpm, the middle of the green band
     as it left the factory: psi = rear tires, spark = ignition timing at full throttle, wind = pressure of the turbo or blower, rubber = 'radial' or 'slick' if it came on drag tires */
  FT.CARS = [
    { id: 'ram', name: 'Ram 2500 Cummins', year: '1997', engine: '5.9 turbo diesel', body: 'ram', color: 'White',
      hp: 180, kg: 2510, et: 17.10, mph: 77, src: 'test',
      gears: [2.45, 1.45, 1.00, 0.69], final: 3.54, tire: 30.5, shift: 2600, red: 2900, blow: 3700, boost: 1500, air: 'diesel', cyl: 6, psi: 45, spark: 13, wind: 20,
      note: 'Pulls a house. Takes its time about it.' },
    { id: 'elcaminols', name: 'El Camino', year: '1986', engine: '305 V8', body: 'elcamino80', color: 'Black',
      hp: 150, kg: 1590, et: 16.90, mph: 80, src: 'test',
      gears: [2.74, 1.57, 1.00], final: 3.08, tire: 26.1, shift: 4400, red: 4900, blow: 5900, boost: 1800, air: 'na', cyl: 8, psi: 30, spark: 28,
      note: 'Half car, half truck, in no hurry at all.' },
    { id: 'ventura', name: 'Ventura', year: '1974', engine: '350 V8', body: 'ventura', color: 'Red',
      hp: 200, kg: 1620, et: 16.50, mph: 84, src: 'test',
      gears: [2.52, 1.52, 1.00], final: 3.08, tire: 26, shift: 4600, red: 5100, blow: 6100, boost: 1950, air: 'na', cyl: 8, psi: 28, spark: 31,
      note: 'The Nova\'s twin sister, with a nicer nose and big plans.' },
    { id: 'nova', name: 'Nova SS', year: '1973', engine: '350 V8', body: 'nova', color: 'Blue',
      hp: 175, kg: 1600, et: 15.30, mph: 89, src: 'test',
      gears: [2.52, 1.52, 1.00], final: 3.08, tire: 26, shift: 4700, red: 5400, blow: 6400, boost: 2000, air: 'na', cyl: 8, psi: 28, spark: 32,
      note: 'Small block and three gears. An honest place to start.' },
    { id: 'transam', name: 'Trans Am', year: '1978', engine: '400 V8', body: 'transam', color: 'Silver',
      hp: 220, kg: 1785, et: 15.25, mph: 93, src: 'test',
      gears: [2.43, 1.61, 1.23, 1.00], final: 3.42, tire: 27.4, shift: 4700, red: 5300, blow: 6300, boost: 2200, air: 'na', cyl: 8, box: 'man', psi: 28, spark: 31,
      note: 'The scoop is bolted to the engine, so it shakes along.' },
    { id: 'impala', name: 'Impala SS', year: '1996', engine: '5.7 LT1 V8', body: 'impala', color: 'Black',
      hp: 260, kg: 1962, et: 15.10, mph: 92, src: 'test',
      gears: [3.06, 1.63, 1.00], final: 3.08, tire: 27, shift: 5200, red: 5700, blow: 6700, boost: 2100, air: 'na', cyl: 8, psi: 30, spark: 30,
      note: 'A police car on its day off.' },
    { id: 'elcamino', name: 'El Camino SS', year: '1969', engine: '396 V8', body: 'elcamino', color: 'Orange',
      hp: 325, kg: 1760, et: 14.80, mph: 95, src: 'test',
      gears: [2.52, 1.88, 1.46, 1.00], final: 3.31, tire: 26.5, shift: 5100, red: 5800, blow: 6800, boost: 2200, air: 'na', cyl: 8, box: 'man', psi: 28, spark: 34,
      note: 'Big block up front, nothing over the back tires.' },
    { id: 'firebird', name: 'Firebird 400', year: '1967', engine: '400 V8', body: 'firebird', color: 'Olive',
      hp: 325, kg: 1675, et: 14.70, mph: 98, src: 'test',
      gears: [2.48, 1.48, 1.00], final: 3.36, tire: 26, shift: 5000, red: 5400, blow: 6400, boost: 2150, air: 'na', cyl: 8, psi: 28, spark: 34,
      note: 'First of the birds, and it came with 400 cubic inches.' },
    { id: 'formula', name: 'Firebird Formula', year: '1992', engine: '5.7 TPI V8', body: 'formula', color: 'Green',
      hp: 240, kg: 1625, et: 14.60, mph: 95, src: 'test',
      gears: [3.06, 1.63, 1.00], final: 3.23, tire: 25.6, shift: 4700, red: 5200, blow: 6200, boost: 2100, air: 'na', cyl: 8, psi: 32, spark: 29,
      note: 'The fast one without the loud stickers.' },
    { id: 'mustang', name: 'Mustang GT 5.0', year: '1987', engine: '302 V8', body: 'mustang', color: 'White',
      hp: 225, kg: 1530, et: 14.40, mph: 97, src: 'test',
      gears: [3.35, 1.93, 1.29, 1.00], final: 3.08, tire: 25.7, shift: 5000, red: 5900, blow: 6900, boost: 2500, air: 'na', cyl: 8, box: 'man', psi: 32, spark: 29,
      note: 'Every stoplight in 1987 had one of these waiting.' },
    { id: 'chevelle', name: 'Chevelle SS 454', year: '1972', engine: '454 big block', body: 'chevelle', color: 'Red',
      hp: 270, kg: 1849, et: 14.20, mph: 98, src: 'test',
      gears: [2.48, 1.48, 1.00], final: 3.31, tire: 26.3, shift: 4900, red: 5500, blow: 6500, boost: 2100, air: 'na', cyl: 8, psi: 28, spark: 32,
      note: '454 cubic inches, told to behave in 1972.' },
    { id: 'gn', name: 'Grand National', year: '1987', engine: '3.8 turbo V6', body: 'gn', color: 'Black',
      hp: 245, kg: 1690, et: 13.90, mph: 99, src: 'test',
      gears: [2.74, 1.57, 1.00], final: 3.42, tire: 26, shift: 4800, red: 5400, blow: 6400, boost: 2150, air: 'turbo', cyl: 6, psi: 32, spark: 20, wind: 15,
      note: 'Six cylinders. All black. One of the fast ones.' },
    { id: 'ttype', name: 'Turbo T-Type', year: '1987', engine: '3.8 turbo V6', body: 'regal', color: 'Grey',
      hp: 245, kg: 1622, et: 13.60, mph: 101, src: 'test',
      gears: [2.74, 1.57, 1.00], final: 3.42, tire: 25.7, shift: 4800, red: 5400, blow: 6400, boost: 2100, air: 'turbo', cyl: 6, psi: 32, spark: 20, wind: 14,
      note: 'The quiet one. Same turbo six, less showing off.' },
    { id: 'magnum', name: 'Magnum SRT', year: '2006', engine: '6.1 HEMI', body: 'magnum', color: 'Red',
      hp: 425, kg: 2015, et: 13.10, mph: 107, src: 'test',
      gears: [3.59, 2.19, 1.41, 1.00], final: 3.06, tire: 29, shift: 6000, red: 6400, blow: 7400, boost: 2300, air: 'na', cyl: 8, psi: 32, spark: 24, quick: .3,
      note: 'A station wagon with 425 horses and room for the groceries.' },
    { id: 'novals', name: 'LS Nova', year: '1974', engine: '5.7 LS swap', body: 'novals', color: 'Blue',
      hp: 350, kg: 1590, et: 12.90, mph: 106, src: 'est',
      gears: [2.48, 1.48, 1.00], final: 3.42, tire: 27, shift: 5900, red: 6300, blow: 7300, boost: 2400, air: 'na', cyl: 8, psi: 28, spark: 26,
      note: 'The Nova again, after a visit to the engine room.' },
    { id: 'challenger', name: 'Challenger Scat Pack', year: '2021', engine: '392 HEMI', body: 'challenger', color: 'Blue',
      hp: 485, kg: 1999, et: 12.40, mph: 114, src: 'test',
      gears: [4.71, 3.14, 2.10, 1.67, 1.29], final: 3.09, tire: 28, shift: 6000, red: 6500, blow: 7500, boost: 2200, air: 'na', cyl: 8, psi: 32, spark: 25, quick: .6,
      note: 'Six point four litres and a great shade of blue.' },
    { id: 'ctsv2', name: 'CTS-V', year: '2011', engine: '6.2 supercharged V8', body: 'cts2', color: 'White',
      hp: 556, kg: 1994, et: 12.00, mph: 118, src: 'test',
      gears: [2.66, 1.78, 1.30, 1.00], final: 3.73, tire: 27.3, shift: 6000, red: 6400, blow: 7400, boost: 2500, air: 'sc', cyl: 8, box: 'man', psi: 34, spark: 20, wind: 9,
      note: 'Leather seats. Twelve flat.' },
    { id: 'callaway', name: 'Callaway Camaro', year: '2010', engine: '6.2 supercharged V8', body: 'camaro', color: 'Yellow',
      hp: 572, kg: 1831, et: 11.90, mph: 119, src: 'test',
      gears: [3.01, 2.07, 1.43, 1.00], final: 3.45, tire: 28.3, shift: 6000, red: 6500, blow: 7500, boost: 2600, air: 'sc', cyl: 8, box: 'man', psi: 32, spark: 19, wind: 9,
      note: 'Yellow, black stripes, and a blower with a name on it.' },
    { id: 'ctsv3', name: 'CTS-V', year: '2016-19', engine: 'LT4 (the Z06 engine)', body: 'cts3', color: 'Black',
      hp: 640, kg: 1960, et: 11.60, mph: 126, src: 'test',
      gears: [4.56, 2.97, 2.08, 1.69, 1.27], final: 2.85, tire: 27.5, shift: 6200, red: 6600, blow: 7600, boost: 2100, stall: 2500, air: 'sc', cyl: 8, psi: 33, spark: 18, quick: .7, wind: 9.5,
      note: 'A Corvette Z06 wearing a suit.' },
    { id: 'charger', name: 'Charger Hellcat', year: '2016', engine: '6.2 supercharged HEMI', body: 'charger', color: 'Grey',
      hp: 707, kg: 2155, et: 11.40, mph: 127, src: 'test',
      gears: [4.71, 3.14, 2.10, 1.67, 1.29], final: 2.62, tire: 28, shift: 6000, red: 6400, blow: 7400, boost: 2000, stall: 2400, air: 'sc', cyl: 8, psi: 32, spark: 21, quick: .7, wind: 11.5,
      note: 'Four doors, room for the kids, 707 horsepower.' },
    { id: 'dragpak', name: 'Challenger Drag Pak', year: '2009', engine: 'Gen III race HEMI', body: 'dragpak', color: 'White',
      hp: 560, kg: 1577, et: 10.40, mph: 130, src: 'est',
      gears: [2.48, 1.48, 1.00], final: 4.10, tire: 30, shift: 6800, red: 7300, blow: 8300, boost: 3500, air: 'na', cyl: 8, rubber: 'slick', quick: .6, spark: 32,
      note: 'Never had a license plate. Never wanted one.' },
    { id: 'demon', name: 'Challenger SRT Demon', year: '2018', engine: '6.2 supercharged HEMI', body: 'demon', color: 'Purple',
      hp: 840, kg: 2021, et: 9.65, mph: 140, src: 'test',
      gears: [4.71, 3.14, 2.10, 1.67, 1.29], final: 3.09, tire: 27.6, shift: 6400, red: 6700, blow: 7700, boost: 2400, air: 'sc', cyl: 8, rubber: 'radial', spark: 20, quick: .85, wind: 14.5,
      note: 'Built at a factory, for this exact purpose.' }
  ];
  /* A car nobody is told about. It is not in the list above, so no computer driver, no lobby text and no counter ever mentions it: ui.js puts it on the lot for somebody who has gone through all the cars for sale,
     to one end and back to the other, five times (economy.js keeps that as `found`). cost = its price, whatever it can do. dress = the body it wears once every part is on (FT.LOOKS; tune.js then says so with `look`) */
  FT.SECRET = [
    { id: 'bug', name: 'Bug', year: '2013', engine: '2.5 five', body: 'bug', color: 'Red', secret: true, cost: 500, dress: 'bugx',
      hp: 150, kg: 1400, et: 17.60, mph: 78, src: 'est',
      gears: [3.78, 2.12, 1.36, 1.03], final: 3.65, tire: 25.4, shift: 5300, red: 5900, blow: 6900, boost: 2200, air: 'na', cyl: 5, box: 'man', psi: 32, spark: 27,
      note: 'Small, round and red. The slowest thing on this lot, and it does not seem worried about it.' }
  ];
  FT.LOOKS = { bugx: Object.assign(Object.create(FT.SECRET[0]), { id: 'bugx', body: 'bugx', color: 'Black' }) };
  FT.EVERY = FT.CARS.concat(FT.SECRET);
  FT.wears = c => c && (c.look || c.id);                               // the model and the little picture for a car as it is tuned now (FT.spec)
  // drag area (Cd x frontal area, square metres) by body
  const CDA = { ventura: .97, firebird: .90, nova: .95, novals: .92, elcamino: .98, elcamino80: .92, transam: .86, formula: .68, mustang: .74, regal: .88, gn: .88, chevelle: .96,
    challenger: .93, dragpak: .93, demon: .98, cts2: .80, cts3: .78, camaro: .80, charger: .82, magnum: .90, impala: .80, ram: 1.35, bug: .79 };
  FT.CAR = {};
  FT.EVERY.forEach((c, i) => { c.i = i; c.cda = CDA[c.body]; c.pk = c.shift * 0.87; FT.CAR[c.id] = c; });
})(typeof window !== 'undefined' ? window : globalThis);
