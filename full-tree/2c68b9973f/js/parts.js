/* The parts shop: what people really bolt on to each of these cars, in the order they do it. Plain data, tune.js turns it into power, grip and weight.
   Where it all comes from, and how to check this file: docs/TUNING.md

   top: what the car runs with everything fitted and well set up   was: the parts a car gets that was already built up in an older save
   Ten groups: engine, air, boost, fuel, trans, launch, rear, susp, tires, weight. A group that makes no sense on a car is left out.
   A stage counts on top of the ones before it. What it can do:
     pow     more power, about in percent                 grip    more grip, about in percent
     kg      kilos off                                    rpm     redline, shift light and blow-up point up      peak   power peak up
     stall   launch rpm up                                band    wider green band, 0..1                         shift  quicker shifts, 0..1
     psi     boost it runs now                            final   rear gears it comes with                       gears  the ratios of another gearbox
     air     'turbo' or 'sc' from now on                  engine  what to call the engine from now on            cost   share of the price of all parts, out of about 1000 */
(function (g) {
  const FT = g.FT = g.FT || {};

  FT.PARTS = {

    ram: {
      top: { et: 11.40, mph: 118 }, was: { engine: 2, air: 2, boost: 2, fuel: 2, trans: 2, launch: 2, rear: 2, susp: 2, tires: 2, weight: 2 },
      engine: [
        { icon: 'block', name: 'Head studs, valve springs', note: 'Keeps the lid on at 45 pounds of boost and past 3,000 rpm.', pow: 6, rpm: 300, peak: 260, cost: 46 },
        { icon: 'heads', name: 'Ported head and cam', note: 'Air gets in easier, and the pull lasts longer up top.', pow: 11, rpm: 200, peak: 180, cost: 79 }],
      air: [
        { icon: 'exhaust', name: 'Four-inch exhaust', note: 'Lets the heat out, and everybody hears you coming.', pow: 6, cost: 34 },
        { icon: 'filter', name: 'Giant air filter', note: 'About the size of a bucket, cheap, and it really works.', pow: 4, cost: 20 }],
      boost: [
        { icon: 'turbo', name: 'Bigger turbo', note: 'The stock one runs out of breath long before the engine does.', pow: 20, psi: 36, cost: 141 },
        { icon: 'twins', name: 'Compound turbos', note: 'A small one wakes up early, a big one finishes the job.', pow: 26, psi: 58, engine: '5.9 twin turbo diesel', cost: 181 }],
      fuel: [
        { icon: 'pump', name: 'Fuel plate and governor', note: 'An afternoon on the injection pump, and it is a new truck.', pow: 24, rpm: 400, peak: 340, cost: 147 },
        { icon: 'injector', name: 'Big injectors', note: 'More fuel per shot, with a little black smoke on the side.', pow: 16, cost: 106 },
        { icon: 'spray', name: 'Water injection', note: 'A fine mist keeps it cool, so you can lean on it longer.', pow: 8, cost: 53 }],
      trans: [
        { icon: 'shiftkit', name: 'Race valve body', note: 'More pressure on the clutches, so shifts stop feeling like soup.', shift: .4, cost: 12 },
        { icon: 'trans', name: 'Billet shafts and clutches', note: 'The stock shaft twists like a candy cane at this torque.', pow: 5, shift: .3, cost: 70 }],
      launch: [
        { icon: 'converter', name: 'Billet converter', note: 'The stock one slips at twice the torque, this one holds on.', grip: 4, stall: 300, cost: 18 },
        { icon: 'twostep', name: 'Transbrake', note: 'Holds the truck on the line while the turbo wakes up.', grip: 5, stall: 100, band: .45, cost: 20 }],
      rear: [
        { icon: 'gears', name: '3.73 gears', note: 'Shorter legs, so all that weight gets moving sooner.', grip: 4, final: 3.73, cost: 18 },
        { icon: 'axle', name: 'Rear locker', note: 'Both back tires pull together instead of taking turns.', grip: 6, cost: 33 }],
      susp: [
        { icon: 'bars', name: 'Traction bars', note: 'They stop the axle from twisting up and hopping.', grip: 9, cost: 12 },
        { icon: 'shock', name: 'Drag shocks', note: 'The front comes up, the weight goes back, the tires dig in.', grip: 7, band: .1, cost: 13 }],
      tires: [
        { icon: 'radial', name: 'Drag radials', note: 'Nothing else you can buy makes this truck leave harder.', grip: 26, cost: 32 },
        { icon: 'slick', name: 'Slicks', note: 'Looks silly on a farm truck, and nobody laughs twice.', grip: 15, cost: 21 }],
      weight: [
        { icon: 'seat', name: 'Spare, tools and jack out', note: 'You will find things back there you lost years ago.', kg: 65, cost: 12 },
        { icon: 'hood', name: 'Light hood, no tailgate', note: 'A little less truck, and a little more go.', kg: 55, cost: 16 }]
    },

    elcaminols: {
      top: { et: 10.80, mph: 128 }, was: { engine: 2, air: 1, boost: 3, fuel: 2, trans: 2, launch: 2, rear: 2, susp: 2, tires: 2, weight: 2 },
      engine: [
        { icon: 'swap', name: 'LS engine swap', note: 'Out goes the tired 305, in goes twice the power.', pow: 55, kg: 25, rpm: 800, peak: 700, engine: 'LS V8', cost: 266 },
        { icon: 'cam', name: 'Cam and valve springs', note: 'It idles like it is mad at you, and pulls hard up top.', pow: 9, rpm: 350, peak: 300, cost: 37 },
        { icon: 'pistons', name: 'Forged pistons and rods', note: 'The stock ones are tough, but you are about to ask too much.', pow: 6, rpm: 150, peak: 130, cost: 35 }],
      air: [
        { icon: 'exhaust', name: 'Dual exhaust', note: 'The stock single pipe was picked for quiet, not for quick.', pow: 6, cost: 26 }],
      boost: [
        { icon: 'turbo', name: 'Truck turbo kit', note: 'Off a big rig, cheap, and it works better than it should.', pow: 24, psi: 8, air: 'turbo', engine: 'turbo V8', cost: 132 },
        { icon: 'cooler', name: 'Front-mount intercooler', note: 'Cool air is thicker air, and thick air makes power.', pow: 10, psi: 12, engine: 'turbo LS V8', cost: 49 },
        { icon: 'turbo', name: 'Bigger turbo', note: 'Takes a breath first, then shoves you into the seat.', pow: 13, psi: 18, cost: 63 }],
      fuel: [
        { icon: 'injector', name: 'Big injectors, engine tune', note: 'More fuel, and a computer that knows what to do with it.', pow: 7, cost: 35 },
        { icon: 'gas', name: 'Ethanol fuel', note: 'Burns cool, smells like a county fair, and loves boost.', pow: 9, cost: 44 }],
      trans: [
        { icon: 'shiftkit', name: 'Shift kit', note: 'Shifts like it means it, not like it is asking.', shift: .35, cost: 12 },
        { icon: 'trans', name: 'Built Turbo 400', note: 'The old gearbox was made for 150 horses and a quiet life.', pow: 6, shift: .3, cost: 97 },
        { icon: 'gears', name: 'Race gear set', note: 'Pick every ratio yourself, and have only yourself to blame.', pow: 3, shift: .1, cost: 38 }],
      launch: [
        { icon: 'converter', name: '3,000 rpm converter', note: 'The engine gets up to speed before the car has to.', grip: 5, stall: 700, cost: 19 },
        { icon: 'twostep', name: 'Transbrake', note: 'Builds boost standing still, then you let go of a button.', grip: 5, stall: 400, band: .4, cost: 20 }],
      rear: [
        { icon: 'gears', name: '3.42 gears and posi', note: 'Highway gears go out, and now both back tires pull.', grip: 8, final: 3.42, cost: 25 },
        { icon: 'axle', name: 'Nine-inch rear end', note: 'The little stock one was next in line to break.', grip: 4, cost: 16 }],
      susp: [
        { icon: 'bars', name: 'Boxed control arms', note: 'The stock arms flex like lawn chairs, these push straight.', grip: 9, cost: 23 },
        { icon: 'shock', name: 'Drag shocks', note: 'The nose lifts, and the light back end gets some weight.', grip: 8, band: .1, cost: 25 }],
      tires: [
        { icon: 'radial', name: 'Drag radials', note: 'With an empty bed back there, you need all the help you can get.', grip: 28, cost: 66 },
        { icon: 'slick', name: 'Slicks', note: 'Soft enough to wrinkle, and that is the whole trick.', grip: 14, cost: 34 }],
      weight: [
        { icon: 'seat', name: 'Spare, jack and trim out', note: 'Nobody will miss it, least of all the stopwatch.', kg: 40, cost: 10 },
        { icon: 'battery', name: 'Battery in the bed', note: 'Forty pounds leave the nose and sit down over the tires.', kg: 15, grip: 4, cost: 15 }]
    },

    ventura: {
      top: { et: 9.35, mph: 143 },
      engine: [
        { icon: 'swap', name: '455 from a big old sedan', note: 'Same outside as the 350, so nobody at the gate has to know.', pow: 34, rpm: 200, peak: 100, engine: '455 V8', cost: 130 },
        { icon: 'heads', name: 'Aluminum heads, roller cam', note: 'Now it breathes all the way up, with a lot less iron up front.', pow: 34, kg: 35, rpm: 900, peak: 850, cost: 128 },
        { icon: 'block', name: '535 inch race block', note: 'Nobody ever came back to complain about too many cubic inches.', pow: 26, rpm: 600, peak: 450, engine: '535 race V8', cost: 112 }],
      air: [
        { icon: 'headers', name: 'Big race headers', note: 'They turn a shy little coupe into the loudest thing in the lanes.', pow: 10, cost: 34 },
        { icon: 'carb', name: 'Tall intake, giant carb', note: 'It only fits with a hole in the hood, and that is half the fun.', pow: 10, cost: 36 },
        { icon: 'intake', name: 'Sealed hood scoop', note: 'At the top end the wind does some of the work for you.', pow: 4, cost: 14 }],
      fuel: [
        { icon: 'chip', name: 'Race ignition', note: 'A spark you could weld with, exactly when you ask for it.', pow: 4, cost: 13 },
        { icon: 'pump', name: 'Race gas and big pump', note: 'Engines this hungry do not sip, and they are picky eaters.', pow: 6, cost: 22 },
        { icon: 'spray', name: 'Two stages of nitrous', note: 'One for the launch, and one more for when it has hooked up.', pow: 15, cost: 58 }],
      trans: [
        { icon: 'shiftkit', name: 'Manual valve body', note: 'It stops guessing and waits for your hand, every single time.', shift: .35, cost: 10 },
        { icon: 'trans', name: 'Race-built Turbo 400', note: 'The small gearbox was never going to live behind a 455.', pow: 2, shift: .35, gears: [2.48, 1.48, 1.00], cost: 24 },
        { icon: 'gears', name: 'Race gear set', note: 'Every ratio is up to you now, first gear above all.', pow: 3, shift: .15, cost: 18 }],
      launch: [
        { icon: 'converter', name: '3,000 rpm converter', note: 'The stock one lets go of the engine far too early for a cam.', grip: 3, stall: 500, cost: 20 },
        { icon: 'twostep', name: 'Transbrake', note: 'Hold the button, watch the tree, and try not to blink.', grip: 4, stall: 300, band: .4, cost: 22 },
        { icon: 'converter', name: '5,000 rpm race converter', note: 'Small as a dinner plate, and the car leaves at full song.', grip: 6, stall: 500, cost: 30 }],
      rear: [
        { icon: 'gears', name: '3.42 gears and posi', note: 'The factory geared it for saving gas, which is over now.', grip: 5, final: 3.42, cost: 28 },
        { icon: 'axle', name: 'Nine-inch rear and spool', note: 'The one rear end that shrugs at seven hundred horses.', grip: 4, cost: 26 }],
      susp: [
        { icon: 'springs', name: 'Split springs and bars', note: 'Leaf springs wind up like a clock, and these hold them still.', grip: 7, cost: 38 },
        { icon: 'shock', name: 'Drag shocks all around', note: 'The nose floats up and hands the whole car to the back tires.', grip: 5, band: .1, cost: 27 },
        { icon: 'bars', name: 'Subframe ties and roll bar', note: 'It has two half frames, and power likes to twist them apart.', grip: 5, cost: 24 }],
      tires: [
        { icon: 'wheel', name: 'Wide wheels and tires', note: 'Dark five-spokes, polished lips, and rubber to fill the arches.', grip: 9, cost: 54 },
        { icon: 'radial', name: 'Drag radials', note: 'The first set that makes the front end think about flying.', grip: 13, cost: 68 },
        { icon: 'slick', name: 'Tall slicks and skinnies', note: 'One front wheel up at the hit, and nobody lifts the pedal.', grip: 11, kg: 12, cost: 48 }],
      weight: [
        { icon: 'seat', name: 'Back seat and heater out', note: 'It gets warm enough in there without any help.', kg: 45, cost: 9 },
        { icon: 'hood', name: 'Fiberglass hood and nose', note: 'The big scoop weighs less than the old hood hinge did.', kg: 45, cost: 11 },
        { icon: 'seat', name: 'Plastic windows, one seat', note: 'Whoever wants to come along can hold the time slip.', kg: 45, cost: 12 }]
    },

    nova: {
      top: { et: 11.90, mph: 114 },
      engine: [
        { icon: 'cam', name: 'Hotter cam and lifters', note: 'A lumpy idle at the light, and more pull all the way up.', pow: 11, rpm: 400, peak: 350, cost: 79 },
        { icon: 'heads', name: 'Aluminum heads', note: 'The smog heads were half asleep, these are not.', pow: 15, kg: 20, rpm: 350, peak: 300, cost: 149 },
        { icon: 'block', name: '383 stroker', note: 'Same small block, longer stroke, much bigger shove.', pow: 13, rpm: 100, peak: 60, engine: '383 V8', cost: 153 }],
      air: [
        { icon: 'headers', name: 'Headers and dual exhaust', note: 'It breathes out at last, and the neighbors get to know you.', pow: 8, cost: 66 },
        { icon: 'carb', name: 'Big intake and carb', note: 'Air and gas by the bucket, the way a 350 likes it.', pow: 7, cost: 63 }],
      fuel: [
        { icon: 'chip', name: 'Electronic ignition', note: 'No more points to file, just a fat spark right on time.', pow: 4, cost: 25 },
        { icon: 'spray', name: 'Small shot of nitrous', note: 'A hundred horses in a bottle, for when nothing else helps.', pow: 12, cost: 107 }],
      trans: [
        { icon: 'shiftkit', name: 'Shift kit', note: 'It bangs second gear hard enough to wake a passenger.', shift: .35, cost: 12 },
        { icon: 'trans', name: 'Built three-speed', note: 'Better clutches, so the hard shifts stay hard all season.', pow: 2, shift: .3, cost: 45 },
        { icon: 'gears', name: 'Race gear set', note: 'Every ratio is up to you now, starting with first.', pow: 2, shift: .1, cost: 34 }],
      launch: [
        { icon: 'converter', name: '2,800 rpm converter', note: 'Lets the engine jump to its power before the car moves.', grip: 3, stall: 500, cost: 23 },
        { icon: 'twostep', name: 'Transbrake', note: 'Let go of a button instead of a brake pedal, and it is gone.', grip: 4, stall: 400, band: .4, cost: 28 }],
      rear: [
        { icon: 'gears', name: '3.73 gears and posi', note: 'Two tires pull now instead of one, and they pull sooner.', grip: 5, final: 3.73, cost: 33 },
        { icon: 'axle', name: 'Stronger axles and spool', note: 'Stock axles are fine until the day you buy slicks.', grip: 3, cost: 16 }],
      susp: [
        { icon: 'bars', name: 'Slapper bars', note: 'They keep the leaf springs from winding up and hopping.', grip: 6, cost: 22 },
        { icon: 'shock', name: 'Drag shocks', note: 'The front rises easily, and the back tires get the weight.', grip: 5, band: .1, cost: 22 }],
      tires: [
        { icon: 'wheel', name: 'Wide rear tires', note: 'As much rubber as the fenders will let you have.', grip: 8, cost: 35 },
        { icon: 'radial', name: 'Drag radials', note: 'Ask around at the track what to buy first, and it is these.', grip: 12, cost: 49 },
        { icon: 'slick', name: 'Slicks and skinnies', note: 'Fat and soft in back, thin and light up front.', grip: 8, kg: 10, cost: 40 }],
      weight: [
        { icon: 'seat', name: 'Spare, jack and bench out', note: 'Nobody rides in the back at the strip anyway.', kg: 40, cost: 16 },
        { icon: 'hood', name: 'Fiberglass hood', note: 'Two fingers can lift it, and the nose comes up easier too.', kg: 25, cost: 17 }]
    },

    transam: {
      top: { et: 10.35, mph: 131 },
      engine: [
        { icon: 'heads', name: 'Aluminum heads', note: 'Smog heads kept it quiet, and these take sixty pounds off the nose.', pow: 16, kg: 28, rpm: 300, peak: 250, cost: 114 },
        { icon: 'cam', name: 'Roller cam and springs', note: 'It rocks the whole car at the light, scoop first.', pow: 13, rpm: 500, peak: 450, cost: 92 },
        { icon: 'block', name: 'Built 455', note: 'They stopped putting it in these cars two years too early.', pow: 16, rpm: 100, peak: 50, engine: '455 V8', cost: 140 }],
      air: [
        { icon: 'headers', name: 'Headers and two real pipes', note: 'One tired catalyst held back all eight cylinders until today.', pow: 9, kg: 12, cost: 64 },
        { icon: 'intake', name: 'Scoop cut open', note: 'It left the factory with a closed scoop, and that was all show.', pow: 4, cost: 26 },
        { icon: 'carb', name: 'Race intake, big carb', note: 'It just fits under the scoop, if you ask it nicely.', pow: 7, cost: 58 }],
      fuel: [
        { icon: 'chip', name: 'Race ignition', note: 'The stock spark was timed for clean air and long commutes.', pow: 4, cost: 21 },
        { icon: 'pump', name: 'Race gas and fuel pump', note: 'More squeeze wants better gas, and a lot of it at once.', pow: 5, cost: 36 }],
      trans: [
        { icon: 'shiftkit', name: 'Short-throw shifter', note: 'Third used to be somewhere over there, and now it is right here.', shift: .35, cost: 12 },
        { icon: 'trans', name: 'Race four-speed', note: 'The stock box is good for four hundred horses, on a good day.', pow: 2, shift: .35, cost: 34 },
        { icon: 'gears', name: 'Race gear set', note: 'Every ratio is up to you now, and so is every excuse.', pow: 2, shift: .1, gears: [2.88, 1.91, 1.33, 1.00], cost: 24 }],
      launch: [
        { icon: 'clutch', name: 'Race clutch', note: 'Your left leg will hate it, and the car will love it.', grip: 4, stall: 300, cost: 24 },
        { icon: 'twostep', name: 'Two-step', note: 'Foot flat on the floor, and the engine waits for you.', grip: 3, stall: 200, band: .4, cost: 18 },
        { icon: 'clutch', name: 'Slipper clutch', note: 'It lets go a little at the hit, so the tires do not have to.', grip: 5, stall: 100, band: .2, cost: 20 }],
      rear: [
        { icon: 'gears', name: '3.73 gears', note: 'A little shorter, and a whole lot more eager.', grip: 3, final: 3.73, cost: 19 },
        { icon: 'axle', name: 'Nine-inch rear, spool', note: 'Both tires pull the same, and neither one ever lets go.', grip: 4, cost: 26 }],
      susp: [
        { icon: 'bars', name: 'Traction bars', note: 'The leaf springs stay flat, and the power goes to the ground.', grip: 7, cost: 38 },
        { icon: 'shock', name: 'Drag shocks', note: 'That long nose comes up, and everything lands on the back tires.', grip: 6, band: .1, cost: 30 },
        { icon: 'bars', name: 'Subframe connectors', note: 'The front half is only bolted on, and this makes it one car.', grip: 3, cost: 17 }],
      tires: [
        { icon: 'wheel', name: 'Wider back tires', note: 'White letters again, just more of them.', grip: 8, cost: 44 },
        { icon: 'radial', name: 'Drag radials', note: 'The first mile on them is loud, and the first sixty feet are quick.', grip: 14, cost: 70 },
        { icon: 'slick', name: 'Slicks and skinnies', note: 'No tread at all in back, and hardly any tire in front.', grip: 10, kg: 12, cost: 46 }],
      weight: [
        { icon: 'seat', name: 'Back seat and spare out', note: 'Four people never fit in there anyway, bandits or not.', kg: 40, cost: 12 },
        { icon: 'hood', name: 'Lighter bumpers', note: 'There is a steel beam behind that smooth nose, for parking.', kg: 45, cost: 17 },
        { icon: 'battery', name: 'Battery in the trunk', note: 'Forty pounds, from over the front wheels to over the back ones.', kg: 5, grip: 3, cost: 16 }]
    },

    impala: {
      top: { et: 10.50, mph: 130 }, was: { engine: 3, air: 1, boost: 2, fuel: 2, trans: 2, launch: 2, rear: 2, susp: 2, tires: 2 },
      engine: [
        { icon: 'cam', name: 'Cam and valve springs', note: 'The stock cam was picked for idling all night on patrol.', pow: 14, rpm: 450, peak: 390, cost: 73 },
        { icon: 'heads', name: 'Ported aluminum heads', note: 'Lighter than the stock iron, and they let the engine breathe.', pow: 11, kg: 22, rpm: 300, peak: 260, cost: 79 },
        { icon: 'block', name: 'Built short block', note: 'Forged inside, because two tons and boost add up.', pow: 8, rpm: 250, peak: 210, engine: 'built LT1', cost: 69 }],
      air: [
        { icon: 'intake', name: 'Cold air and throttle body', note: 'An easy Saturday job, and it answers the pedal quicker.', pow: 5, cost: 28 },
        { icon: 'headers', name: 'Headers and dual exhaust', note: 'Deep and smooth, and you can hear it two lights away.', pow: 8, cost: 50 }],
      boost: [
        { icon: 'turbo', name: 'Turbo kit', note: 'There is room under that hood for a turbo and a sandwich.', pow: 24, psi: 8, air: 'turbo', engine: 'turbo LT1', cost: 143 },
        { icon: 'cooler', name: 'Bigger turbo, intercooler', note: 'More air and colder air, all the way through the lights.', pow: 15, psi: 15, engine: 'built turbo LT1', cost: 92 }],
      fuel: [
        { icon: 'chip', name: 'Better ignition and tune', note: 'The stock ignition sits under the water pump, and pumps leak.', pow: 5, cost: 21 },
        { icon: 'injector', name: 'Big pump and injectors', note: 'Keeps a hungry engine fed, which is how it stays alive.', pow: 8, cost: 49 }],
      trans: [
        { icon: 'shiftkit', name: 'Shift kit', note: 'The stock one shifts like a limousine, this one does not.', shift: .35, cost: 12 },
        { icon: 'trans', name: 'Built automatic', note: 'In a car this heavy, the stock one is always the first to go.', pow: 5, shift: .35, cost: 84 }],
      launch: [
        { icon: 'converter', name: '3,000 rpm converter', note: 'Two tons need a running start, and this gives them one.', grip: 6, stall: 700, cost: 30 },
        { icon: 'twostep', name: 'Transbrake', note: 'Makes boost on the line while everybody else just waits.', grip: 5, stall: 300, band: .4, cost: 26 }],
      rear: [
        { icon: 'gears', name: '3.73 gears', note: 'The factory gears were meant for the highway patrol.', grip: 4, final: 3.73, cost: 18 },
        { icon: 'axle', name: 'Stronger axles', note: 'Sticky tires and two tons make short work of the stock ones.', grip: 4, cost: 17 }],
      susp: [
        { icon: 'bars', name: 'Boxed control arms', note: 'The axle stays put, so the car goes forward, not sideways.', grip: 10, cost: 37 },
        { icon: 'shock', name: 'Drag shocks and airbag', note: 'The nose comes up slow and proud, and the tires dig in.', grip: 9, band: .1, cost: 33 }],
      tires: [
        { icon: 'radial', name: 'Drag radials', note: 'Still looks like a family car, no longer leaves like one.', grip: 32, cost: 117 },
        { icon: 'slick', name: 'Slicks', note: 'A big sedan on slicks, and it means every inch of it.', grip: 17, cost: 44 }],
      weight: [
        { icon: 'seat', name: 'Back seat and spare out', note: 'There goes room for three friends and a suitcase.', kg: 50, cost: 11 },
        { icon: 'hood', name: 'Fiberglass hood', note: 'Takes the weight off exactly where there is too much.', kg: 25, cost: 12 }]
    },

    elcamino: {
      top: { et: 11.80, mph: 116 },
      engine: [
        { icon: 'cam', name: 'Bigger cam and lifters', note: 'It shakes the mirrors at idle and clears its throat at 3,000.', pow: 10, rpm: 450, peak: 400, cost: 81 },
        { icon: 'heads', name: 'Aluminum heads', note: 'Better breathing, and seventy pounds less on the nose.', pow: 13, kg: 30, rpm: 300, peak: 260, cost: 161 },
        { icon: 'block', name: '454 short block', note: 'Bolts in where the 396 was, and nobody can tell from outside.', pow: 11, rpm: 100, peak: 50, engine: '454 V8', cost: 152 }],
      air: [
        { icon: 'headers', name: 'Long-tube headers', note: 'The old iron ones make a fine boat anchor.', pow: 7, cost: 63 },
        { icon: 'carb', name: 'High-rise intake, big carb', note: 'More air on top, for an engine that never had enough.', pow: 7, cost: 73 }],
      fuel: [
        { icon: 'chip', name: 'Ignition and timing curve', note: 'The spark comes in sooner, and so does the power.', pow: 5, cost: 34 }],
      trans: [
        { icon: 'shiftkit', name: 'Short-throw shifter', note: 'No more fishing around for third gear.', shift: .35, cost: 12 },
        { icon: 'trans', name: 'Slick-shifted four-speed', note: 'Made to be shifted hard, and it likes it that way.', pow: 2, shift: .35, cost: 39 },
        { icon: 'gears', name: 'Race gear set', note: 'Every ratio is your call now, so choose like a grown-up.', pow: 2, shift: .1, cost: 32 }],
      launch: [
        { icon: 'clutch', name: 'Race clutch', note: 'Grabs once, grabs hard, and does not let go.', grip: 4, stall: 300, cost: 25 },
        { icon: 'twostep', name: 'Two-step', note: 'Holds the revs on the line while you watch the lights.', grip: 3, stall: 200, band: .4, cost: 21 },
        { icon: 'clutch', name: 'Slipper clutch', note: 'Slips just enough to save the tires, then locks up solid.', grip: 4, stall: 200, band: .2, cost: 24 }],
      rear: [
        { icon: 'gears', name: '4.10 gears and posi', note: 'The oldest trick in the book, and it still works.', grip: 5, final: 4.10, cost: 46 },
        { icon: 'axle', name: 'Spool and big axles', note: 'A stick shift and sticky tires is how stock axles die.', grip: 3, cost: 18 }],
      susp: [
        { icon: 'bars', name: 'Stronger rear arms', note: 'No more wheel hop, which is hard on parts and on pride.', grip: 6, cost: 30 },
        { icon: 'shock', name: '90/10 drag shocks', note: 'The nose goes up in a hurry and comes down when it is ready.', grip: 6, band: .1, cost: 31 }],
      tires: [
        { icon: 'radial', name: 'Drag radials', note: 'The empty bed weighs nothing, so the rubber does the work.', grip: 16, cost: 72 },
        { icon: 'slick', name: 'Slicks', note: 'Now the big block has something to push against.', grip: 10, cost: 40 }],
      weight: [
        { icon: 'battery', name: 'Battery over the axle', note: 'The back tires want the weight, the front ones never did.', kg: 5, grip: 4, cost: 18 },
        { icon: 'hood', name: 'Fiberglass hood, no spare', note: 'Same shape, same look, a hundred pounds lighter.', kg: 45, cost: 32 }]
    },

    firebird: {
      top: { et: 11.55, mph: 118 },
      engine: [
        { icon: 'cam', name: 'Hotter cam and springs', note: 'A small lump at idle, and it pulls long after the old one quit.', pow: 8, rpm: 300, peak: 300, cost: 48 },
        { icon: 'heads', name: 'Aluminum D-port heads', note: 'They pass for the old iron ones until somebody lifts one.', pow: 12, kg: 30, rpm: 300, peak: 250, cost: 102 },
        { icon: 'block', name: '461 stroker', note: 'The stock 400 block with a longer crank and a wider grin.', pow: 11, rpm: 100, peak: 50, engine: '461 V8', cost: 104 }],
      air: [
        { icon: 'carb', name: 'Carb that opens fully', note: 'They say the factory bent a tab so it never quite could.', pow: 4, cost: 18 },
        { icon: 'headers', name: 'Long-tube headers', note: 'The old iron manifolds were good ones, and these are better.', pow: 6, cost: 44 },
        { icon: 'intake', name: 'Aluminum intake, big carb', note: 'More air for the scoops to swallow, and lighter than before.', pow: 5, kg: 10, cost: 48 }],
      fuel: [
        { icon: 'chip', name: 'Electronic ignition', note: 'Points were fine in 1967, and they can stay there.', pow: 3, cost: 16 },
        { icon: 'pump', name: 'Race gas, more timing', note: 'High squeeze has a taste for the expensive can at the track.', pow: 3, cost: 20 }],
      trans: [
        { icon: 'shiftkit', name: 'Shift kit', note: 'Second gear arrives like a knock on the front door.', shift: .35, cost: 12 },
        { icon: 'trans', name: 'Built Turbo 400', note: 'Tougher clutches inside, and not a clue from the outside.', pow: 2, shift: .3, cost: 36 }],
      launch: [
        { icon: 'converter', name: '2,800 rpm converter', note: 'The engine gets a running start, then the car gets a shove.', grip: 4, stall: 500, cost: 38 },
        { icon: 'twostep', name: 'Transbrake', note: 'One thumb holds it back, and one thumb lets the bird fly.', grip: 3, stall: 300, band: .4, cost: 30 }],
      rear: [
        { icon: 'gears', name: '3.90 gears and posi', note: 'It jumps now, and the highway can wait its turn.', grip: 4, final: 3.90, cost: 36 },
        { icon: 'axle', name: 'Twelve-bolt rear, spool', note: 'The stock ten-bolt is the first thing back there to give up.', grip: 3, cost: 32 }],
      susp: [
        { icon: 'springs', name: 'Multi-leaf rear springs', note: 'It came with one leaf on each side, and it hops like it.', grip: 6, cost: 58 },
        { icon: 'bars', name: 'Bolt-on traction bars', note: 'They push the tires down exactly when it counts.', grip: 5, cost: 46 },
        { icon: 'shock', name: 'Drag shocks', note: 'Easy in front, firm in back, and off the line it stays level.', grip: 4, band: .1, cost: 40 }],
      tires: [
        { icon: 'wheel', name: 'Wide white-letter tires', note: 'Polished wheels too, because half the show is the parking lot.', grip: 9, cost: 90 },
        { icon: 'radial', name: 'Drag radials', note: 'They get you home from the track as long as it stays dry.', grip: 13, cost: 108 }],
      weight: [
        { icon: 'seat', name: 'Spare and back seat out', note: 'It was never a real back seat to begin with.', kg: 35, cost: 12 },
        { icon: 'hood', name: 'Fiberglass hood', note: 'Same two scoops, half the weight around them.', kg: 22, cost: 13 },
        { icon: 'battery', name: 'Battery in the trunk', note: 'Forty pounds off the nose, right above the tires that push.', grip: 2, cost: 18 }]
    },

    formula: {
      top: { et: 10.70, mph: 127 },
      engine: [
        { icon: 'cam', name: 'Bigger roller cam', note: 'The stock one goes to bed at 4,500 rpm, this one stays up late.', pow: 10, rpm: 450, peak: 400, cost: 70 },
        { icon: 'heads', name: 'Aluminum heads', note: 'The same ones the sports car next door got from the factory.', pow: 14, kg: 22, rpm: 350, peak: 300, cost: 120 },
        { icon: 'block', name: '383 short block', note: 'A longer crank, a little more bore, and it pulls like a truck.', pow: 12, rpm: 100, peak: 50, engine: '383 V8', cost: 112 }],
      air: [
        { icon: 'headers', name: 'Headers and big exhaust', note: 'Everything squeezed through one small pipe before this.', pow: 8, cost: 56 },
        { icon: 'intake', name: 'Short-runner intake', note: 'The long pipes are pretty, but they run out of breath up top.', pow: 9, rpm: 300, peak: 200, cost: 64 }],
      fuel: [
        { icon: 'chip', name: 'Burned chip', note: 'Pull it out, change a few numbers, and plug it back in.', pow: 4, cost: 22 },
        { icon: 'injector', name: 'Bigger injectors and pump', note: 'Eight little taps, opened a good bit wider.', pow: 4, cost: 32 },
        { icon: 'spray', name: 'Big shot of nitrous', note: 'The bottle rides under the glass, where everybody can see it.', pow: 18, cost: 150 }],
      trans: [
        { icon: 'shiftkit', name: 'Shift kit', note: 'The lazy slide into second turns into a slap on the back.', shift: .35, cost: 12 },
        { icon: 'trans', name: 'Built Turbo 350', note: 'One gear less than stock, and a hundred times the patience.', pow: 3, shift: .35, gears: [2.52, 1.52, 1.00], cost: 52 }],
      launch: [
        { icon: 'converter', name: '3,200 rpm converter', note: 'The engine is wide awake before the car has even moved.', grip: 5, stall: 700, cost: 26 },
        { icon: 'twostep', name: 'Transbrake', note: 'It locks two gears at once, and then you let go of one.', grip: 4, stall: 400, band: .4, cost: 20 }],
      rear: [
        { icon: 'gears', name: '3.73 gears and posi', note: 'Stock, it was geared for long trips to the beach.', grip: 4, final: 3.73, cost: 22 },
        { icon: 'axle', name: 'Nine-inch rear', note: 'The stock one is shared with a small pickup, and it feels like it.', grip: 5, cost: 26 }],
      susp: [
        { icon: 'bars', name: 'Drag torque arm', note: 'One long bar that turns wheelspin into a push from behind.', grip: 9, cost: 36 },
        { icon: 'shock', name: 'Drag shocks', note: 'It sits down in back and stays there until you are done.', grip: 6, band: .1, cost: 26 },
        { icon: 'bars', name: 'Subframe connectors', note: 'With the roof panels out, this body bends like a ruler.', grip: 4, cost: 18 }],
      tires: [
        { icon: 'radial', name: 'Drag radials', note: 'They fill those arches like they were meant to be there.', grip: 19, cost: 66 },
        { icon: 'slick', name: 'Slicks and skinnies', note: 'Low nose, tall tail, and it finally looks as quick as it is.', grip: 12, kg: 12, cost: 46 }],
      weight: [
        { icon: 'seat', name: 'Back seat and spare out', note: 'What was back there was mostly carpet with a bump in it.', kg: 38, cost: 13 },
        { icon: 'hood', name: 'Fiberglass hood', note: 'Same two ramps, and you can carry it under one arm.', kg: 22, cost: 13 },
        { icon: 'seat', name: 'Plastic back window', note: 'That much glass weighs more than the spare, jack included.', kg: 26, cost: 15 }]
    },

    mustang: {
      top: { et: 11.20, mph: 122 },
      engine: [
        { icon: 'pulley', name: 'Underdrive pulleys', note: 'The fan and the pumps stop stealing your horses.', pow: 4, cost: 22 },
        { icon: 'heads', name: 'Heads, cam and intake', note: 'The magic three for a 5.0, and they work best together.', pow: 20, kg: 15, rpm: 500, peak: 430, cost: 183 },
        { icon: 'block', name: 'Stronger short block', note: 'Stock blocks split near 500 horses, and you are getting close.', pow: 5, rpm: 200, peak: 170, cost: 57 }],
      air: [
        { icon: 'exhaust', name: 'Free-flow exhaust', note: 'The sound every small town knew by heart in 1987.', pow: 5, cost: 31 },
        { icon: 'headers', name: 'Long-tube headers', note: 'One skinned knuckle for every horse, and worth it.', pow: 4, cost: 31 }],
      boost: [
        { icon: 'blower', name: 'Centrifugal blower', note: 'Bolts to the side, whistles, and finds a hundred horses.', pow: 18, psi: 8, air: 'sc', engine: 'supercharged 302 V8', cost: 139 },
        { icon: 'pulley', name: 'Smaller blower pulley', note: 'Spins the blower faster, and the whistle gets louder.', pow: 7, psi: 12, cost: 51 }],
      fuel: [
        { icon: 'chip', name: 'Mass air conversion', note: 'The 1987 computer gets lost with a big cam, this one copes.', pow: 3, cost: 15 },
        { icon: 'injector', name: 'Big pump and injectors', note: 'Boost without fuel is how pistons become ashtrays.', pow: 5, cost: 39 }],
      trans: [
        { icon: 'shiftkit', name: 'Short-throw shifter', note: 'Half the reach, and third is right where you left it.', shift: .35, cost: 12 },
        { icon: 'trans', name: 'Stronger five-speed', note: 'Everybody has a story about breaking the stock one.', pow: 3, shift: .3, cost: 41 },
        { icon: 'gears', name: 'Race gear set', note: 'All the ratios are up to you now, and so are the excuses.', pow: 2, shift: .1, cost: 21 }],
      launch: [
        { icon: 'clutch', name: 'Race clutch', note: 'Heavier on the left leg, and it holds everything you have.', grip: 4, stall: 300, cost: 24 },
        { icon: 'twostep', name: 'Two-step', note: 'Holds the revs on the line, so your foot does not have to.', grip: 3, stall: 300, band: .45, cost: 20 }],
      rear: [
        { icon: 'gears', name: '3.73 gears', note: 'First thing everybody did to a 5.0, and they were right.', grip: 3, final: 3.73, cost: 18 },
        { icon: 'axle', name: 'Stronger axles, five lugs', note: 'Four lug nuts were never going to be enough.', grip: 3, cost: 24 }],
      susp: [
        { icon: 'bars', name: 'Rear control arms', note: 'Ends the wheel hop that breaks everything else.', grip: 8, cost: 39 },
        { icon: 'shock', name: 'Drag shocks and springs', note: 'The front pops up, and the back tires get planted.', grip: 6, band: .1, cost: 32 },
        { icon: 'bars', name: 'Subframe connectors', note: 'Ties the body together, so the doors still close next year.', grip: 4, cost: 19 }],
      tires: [
        { icon: 'radial', name: 'Drag radials', note: 'You can still drive home on them, if it does not rain.', grip: 22, cost: 104 },
        { icon: 'slick', name: 'Slicks and skinnies', note: 'The classic look, and it looks that way for a reason.', grip: 13, kg: 12, cost: 62 }],
      weight: [
        { icon: 'seat', name: 'Spare and back seat out', note: 'Nobody over four feet tall ever fit back there anyway.', kg: 35, cost: 13 },
        { icon: 'battery', name: 'Battery in the trunk', note: 'Forty pounds, moved from the wrong end to the right one.', kg: 5, grip: 3, cost: 16 }]
    },

    chevelle: {
      top: { et: 11.60, mph: 118 }, was: { engine: 2, air: 1, fuel: 1, trans: 1, launch: 2, rear: 2, susp: 2, tires: 1 },
      engine: [
        { icon: 'cam', name: 'Bigger cam and springs', note: 'In 1972 they told this engine to behave, and this undoes it.', pow: 10, rpm: 400, peak: 350, cost: 92 },
        { icon: 'heads', name: 'Aluminum oval-port heads', note: 'More air, more squeeze, and a lot less weight up front.', pow: 13, kg: 30, rpm: 300, peak: 260, cost: 175 },
        { icon: 'block', name: '496 stroker', note: 'More cubic inches, which is still the honest way to do it.', pow: 10, rpm: 100, peak: 50, engine: '496 big block', cost: 153 }],
      air: [
        { icon: 'headers', name: 'Long-tube headers', note: 'An engine this big needs a bigger way out.', pow: 6, cost: 59 },
        { icon: 'carb', name: 'Big intake and carb', note: 'It drinks more, and for once you will not mind.', pow: 6, cost: 68 }],
      fuel: [
        { icon: 'chip', name: 'Ignition and timing curve', note: 'The factory set it lazy on purpose, for cleaner air.', pow: 4, cost: 30 }],
      trans: [
        { icon: 'shiftkit', name: 'Manual valve body', note: 'You say when, and it says bang.', shift: .4, cost: 12 },
        { icon: 'trans', name: 'Built Turbo 400', note: 'It was already strong, now it is quick as well.', pow: 2, shift: .3, cost: 38 },
        { icon: 'gears', name: 'Race gear set', note: 'A big block forgives a wrong gear, but why ask it to.', pow: 2, shift: .1, cost: 32 }],
      launch: [
        { icon: 'converter', name: '2,800 rpm converter', note: 'Puts the launch where the big block keeps its muscle.', grip: 4, stall: 500, cost: 32 },
        { icon: 'twostep', name: 'Transbrake', note: 'Your left foot gets the night off.', grip: 4, stall: 400, band: .4, cost: 35 }],
      rear: [
        { icon: 'gears', name: '3.73 gears', note: 'Same strong axle, better numbers inside.', grip: 3, final: 3.73, cost: 23 },
        { icon: 'axle', name: 'Spool and big axles', note: 'Both tires leave together, every time, no discussion.', grip: 3, cost: 21 }],
      susp: [
        { icon: 'bars', name: 'Boxed control arms', note: 'Big torque bends the stock ones, and you can feel it.', grip: 5, cost: 28 },
        { icon: 'shock', name: 'Drag shocks', note: 'The hood points at the sky for a moment, as it should.', grip: 5, band: .1, cost: 32 },
        { icon: 'bars', name: 'Rear anti-roll bar', note: 'It leaves level now, instead of lifting one front wheel.', grip: 5, cost: 30 }],
      tires: [
        { icon: 'radial', name: 'Drag radials', note: 'All that torque finally reaches the road.', grip: 13, cost: 67 },
        { icon: 'slick', name: 'Slicks', note: 'Soft as gum, and the big block needs every bit of it.', grip: 9, cost: 44 }],
      weight: [
        { icon: 'seat', name: 'Back seat and spare out', note: 'The drive-in closed years ago anyway.', kg: 40, cost: 15 },
        { icon: 'hood', name: 'Fiberglass cowl hood', note: 'Lighter, taller, and the big carb fits under it.', kg: 25, cost: 18 }]
    },

    gn: {
      top: { et: 9.15, mph: 148 }, was: { engine: 3, air: 1, boost: 3, fuel: 3, trans: 2, launch: 2, rear: 2, susp: 2, tires: 2, weight: 2 },
      engine: [
        { icon: 'cam', name: 'Valve springs and chain', note: 'The stock springs quit early, and everybody knows it.', pow: 5, rpm: 400, peak: 350, cost: 25 },
        { icon: 'heads', name: 'Aluminum heads, roller cam', note: 'The V6 breathes like an engine twice its size.', pow: 15, kg: 18, rpm: 450, peak: 400, cost: 95 },
        { icon: 'block', name: 'Girdled short block', note: 'A steel brace holds the crank right where it belongs.', pow: 9, rpm: 350, peak: 300, engine: 'built 3.8 turbo V6', cost: 66 }],
      air: [
        { icon: 'exhaust', name: 'Three-inch downpipe', note: 'The turbo breathes out easier and wakes up sooner.', pow: 8, cost: 38 }],
      boost: [
        { icon: 'cooler', name: 'Front-mount intercooler', note: 'The stock one is about as big as a lunch box.', pow: 12, psi: 19, cost: 67 },
        { icon: 'turbo', name: 'Bigger turbo', note: 'Still quick to wake up, and it pulls twice as long.', pow: 17, psi: 25, cost: 102 },
        { icon: 'turbo', name: 'Race turbo', note: 'Takes a second to think about it, and then hold on.', pow: 18, psi: 32, cost: 111 }],
      fuel: [
        { icon: 'chip', name: 'Performance chip', note: 'Ten minutes under the dash, and it is a new car.', pow: 8, cost: 33 },
        { icon: 'injector', name: 'Big pump and injectors', note: 'A six with this much boost is always thirsty.', pow: 10, cost: 60 },
        { icon: 'spray', name: 'Alcohol injection', note: 'Keeps big boost happy on pump gas, an old turbo six trick.', pow: 13, cost: 82 }],
      trans: [
        { icon: 'shiftkit', name: 'Reworked valve body', note: 'Firm and quick, with no slipping between gears.', shift: .4, cost: 12 },
        { icon: 'trans', name: 'Billet drum and shafts', note: 'Past the twelves, the stock parts start leaving on their own.', pow: 5, shift: .3, cost: 67 },
        { icon: 'gears', name: 'Race gear set', note: 'Every ratio is yours to pick, and so is the blame.', pow: 3, shift: .1, cost: 37 }],
      launch: [
        { icon: 'converter', name: '3,000 rpm converter', note: 'The boost is there on the line, not halfway down the track.', grip: 6, stall: 700, cost: 18 },
        { icon: 'twostep', name: 'Transbrake', note: 'Full boost at a dead stop, then one finger lets it go.', grip: 6, stall: 400, band: .4, cost: 20 }],
      rear: [
        { icon: 'gears', name: 'Stronger 3.42 gears', note: 'The ratio was right all along, now the teeth are too.', grip: 5, final: 3.42, cost: 18 },
        { icon: 'axle', name: 'Spool and big axles', note: 'Both tires or nothing, and it will not be nothing.', grip: 5, cost: 17 }],
      susp: [
        { icon: 'springs', name: 'Airbag in the right spring', note: 'Costs next to nothing, and the car leaves straight.', grip: 6, cost: 11 },
        { icon: 'shock', name: 'Drag shocks', note: 'The weight goes back so fast you feel it in your neck.', grip: 8, band: .1, cost: 21 },
        { icon: 'bars', name: 'Arms and anti-roll bar', note: 'Each back tire carries exactly its half of the job.', grip: 9, cost: 20 }],
      tires: [
        { icon: 'radial', name: 'Drag radials', note: 'Looks like it came that way, until the light turns green.', grip: 32, cost: 67 },
        { icon: 'slick', name: 'Slicks', note: 'For when ten flat is just not quick enough anymore.', grip: 22, cost: 38 }],
      weight: [
        { icon: 'seat', name: 'Spare, jack and bench out', note: 'Less to carry, and the trunk finally has room.', kg: 45, cost: 11 },
        { icon: 'hood', name: 'Light hood and bumpers', note: 'Still all black, so nobody will notice.', kg: 50, cost: 20 }]
    },

    ttype: {
      top: { et: 10.20, mph: 134 },
      engine: [
        { icon: 'cam', name: 'Fresh valve springs', note: 'Old springs give up at 4,800 rpm, and these carry on.', pow: 4, rpm: 300, peak: 260, cost: 32 },
        { icon: 'heads', name: 'Ported heads and studs', note: 'More air through, and the head gaskets stay put.', pow: 12, rpm: 300, peak: 260, cost: 112 }],
      air: [
        { icon: 'exhaust', name: 'Big downpipe', note: 'A wide way out for the exhaust, and still nice and quiet.', pow: 8, cost: 58 }],
      boost: [
        { icon: 'cooler', name: 'Thicker intercooler', note: 'Sits in the stock spot, so nobody needs to know.', pow: 9, psi: 18, cost: 78 },
        { icon: 'turbo', name: 'Upgraded turbo', note: 'From above it looks stock, which is the whole idea.', pow: 17, psi: 24, cost: 149 }],
      fuel: [
        { icon: 'chip', name: 'Performance chip', note: 'The cheapest horses this car will ever get.', pow: 10, cost: 64 },
        { icon: 'pump', name: 'Hot-wired pump, injectors', note: 'Full power to the fuel pump, so it never runs dry up top.', pow: 9, cost: 74 },
        { icon: 'spray', name: 'Alcohol injection', note: 'A cool mist in the boost, and nothing to see from outside.', pow: 12, cost: 116 }],
      trans: [
        { icon: 'shiftkit', name: 'Shift kit', note: 'Takes the sleepy part out of a sleeper.', shift: .4, cost: 12 },
        { icon: 'trans', name: 'Built transmission', note: 'So the gearbox outlives the fun.', pow: 4, shift: .3, cost: 52 }],
      launch: [
        { icon: 'converter', name: '2,800 rpm converter', note: 'Wakes the turbo while you are still at the light.', grip: 5, stall: 600, cost: 23 },
        { icon: 'twostep', name: 'Transbrake', note: 'Nobody sees the button, everybody sees the tail lights.', grip: 4, stall: 300, band: .4, cost: 23 }],
      rear: [
        { icon: 'gears', name: 'Rear brace and 3.42 gears', note: 'Keeps the good stock ratio, and keeps it in one piece.', grip: 5, final: 3.42, cost: 20 }],
      susp: [
        { icon: 'springs', name: 'Airbag in the right spring', note: 'Hidden, cheap, and it stops the car from going crooked.', grip: 6, cost: 19 },
        { icon: 'shock', name: 'Drag shocks', note: 'It sits like a grocery getter and leaves like something else.', grip: 7, band: .1, cost: 32 }],
      tires: [
        { icon: 'radial', name: 'Drag radials', note: 'They look almost normal, which is the beauty of it.', grip: 22, cost: 76 },
        { icon: 'slick', name: 'Slicks', note: 'There goes the disguise, but look at the time slip.', grip: 13, cost: 46 }],
      weight: [
        { icon: 'seat', name: 'Spare, jack and bench out', note: 'Already the light one, and now a little lighter.', kg: 45, cost: 16 }]
    },

    magnum: {
      top: { et: 9.60, mph: 142 }, was: { engine: 3, air: 2, boost: 2, fuel: 2, trans: 2, launch: 2, rear: 2, susp: 2, tires: 2, weight: 2 },
      engine: [
        { icon: 'cam', name: 'Cam and valve springs', note: 'A wagon with a lumpy idle confuses people, in a good way.', pow: 9, rpm: 300, peak: 260, cost: 57 },
        { icon: 'heads', name: 'Ported heads', note: 'They were good to begin with, and now they are great.', pow: 7, rpm: 200, peak: 170, cost: 55 },
        { icon: 'pistons', name: 'Forged pistons and rods', note: 'The stock pistons are cast, and boost always finds out.', pow: 5, rpm: 200, peak: 170, cost: 53 }],
      air: [
        { icon: 'filter', name: 'Cold air intake', note: 'It breathes from outside instead of over a hot engine.', pow: 3, cost: 16 },
        { icon: 'headers', name: 'Long-tube headers', note: 'Gives the engine its voice back, and some power with it.', pow: 6, cost: 44 }],
      boost: [
        { icon: 'turbo', name: 'Turbo kit', note: 'Groceries in back, eight pounds of boost up front.', pow: 21, psi: 8, air: 'turbo', engine: 'boosted HEMI', cost: 157 },
        { icon: 'cooler', name: 'Bigger turbo, intercooler', note: 'Now it scares sports cars, and their owners.', pow: 14, psi: 15, cost: 102 }],
      fuel: [
        { icon: 'chip', name: 'Unlocked engine tune', note: 'The computer finally lets the engine do what it can.', pow: 5, cost: 26 },
        { icon: 'injector', name: 'Big pumps and injectors', note: 'Keeps the last cylinder as well fed as the first.', pow: 6, cost: 46 },
        { icon: 'gas', name: 'Ethanol fuel', note: 'Runs cooler under boost, and so does your forehead.', pow: 8, cost: 69 }],
      trans: [
        { icon: 'shiftkit', name: 'Transmission tune', note: 'Quicker shifts without opening the gearbox.', shift: .35, cost: 12 },
        { icon: 'trans', name: 'Built automatic', note: 'The stock one was never told about any turbo.', pow: 4, shift: .3, cost: 93 }],
      launch: [
        { icon: 'converter', name: '3,000 rpm converter', note: 'Leaves like a cat whose tail got stepped on.', grip: 5, stall: 700, cost: 24 },
        { icon: 'twostep', name: 'Transbrake', note: 'Holds two tons of wagon still while the boost comes up.', grip: 4, stall: 200, band: .4, cost: 21 }],
      rear: [
        { icon: 'gears', name: 'Stronger diff, 3.06 gears', note: 'Tall gears stay, because boost does the pulling now.', grip: 5, final: 3.06, cost: 21 },
        { icon: 'axle', name: 'Axles and diff brace', note: 'Holds the rear end still when everything hits at once.', grip: 4, cost: 16 }],
      susp: [
        { icon: 'bars', name: 'Solid rear bushings', note: 'No more wheel hop from all that soft factory rubber.', grip: 8, cost: 28 },
        { icon: 'shock', name: 'Drag shocks', note: 'The long roof squats down and goes, instead of smoking.', grip: 9, band: .1, cost: 34 }],
      tires: [
        { icon: 'radial', name: 'Drag radials', note: 'Two wide sticky patches make a wagon believable.', grip: 30, cost: 103 },
        { icon: 'slick', name: 'Slicks on 15-inch wheels', note: 'Tall soft sidewalls, made to wrinkle and bite.', grip: 17, cost: 50 }],
      weight: [
        { icon: 'seat', name: 'Back seat and spare out', note: 'Even more room for groceries.', kg: 55, cost: 14 },
        { icon: 'wheel', name: 'Light wheels and brakes', note: 'Weight that spins counts double, so this counts double.', kg: 40, cost: 16 }]
    },

    novals: {
      top: { et: 10.20, mph: 134 }, was: { engine: 2, air: 1, boost: 3, fuel: 1, trans: 3, launch: 2, rear: 2, susp: 2, tires: 1, weight: 1 },
      engine: [
        { icon: 'cam', name: 'Cam and valve springs', note: 'The cheapest way to make a calm V8 angry.', pow: 9, rpm: 400, peak: 350, cost: 69 },
        { icon: 'heads', name: 'Ported heads and studs', note: 'Flows better, and the studs keep it shut under boost.', pow: 7, rpm: 200, peak: 170, cost: 70 }],
      air: [
        { icon: 'exhaust', name: 'Big open exhaust', note: 'Nothing left in the pipe but noise.', pow: 4, cost: 33 }],
      boost: [
        { icon: 'turbo', name: 'Truck turbo kit', note: 'An old recipe by now, because it keeps on working.', pow: 20, psi: 8, air: 'turbo', engine: 'turbo LS V8', cost: 198 },
        { icon: 'cooler', name: 'Front-mount intercooler', note: 'Boost gets hot, hot air gets lazy, and this cures both.', pow: 7, psi: 12, cost: 70 },
        { icon: 'turbo', name: 'Bigger turbo', note: 'More top end than any old Nova has a right to.', pow: 8, psi: 16, cost: 97 }],
      fuel: [
        { icon: 'injector', name: 'Pump and big injectors', note: 'The engine will want seconds, and now there is enough.', pow: 5, cost: 48 },
        { icon: 'gas', name: 'Ethanol fuel', note: 'Cool, cheap and thirsty, but the boost can go way up.', pow: 7, cost: 76 }],
      trans: [
        { icon: 'shiftkit', name: 'Manual valve body', note: 'No shift until you say so, and then right now.', shift: .4, cost: 12 },
        { icon: 'trans', name: 'Built Turbo 400', note: 'The gearbox people trust when the power gets silly.', pow: 4, shift: .3, cost: 73 },
        { icon: 'gears', name: 'Race gear set', note: 'Set each gear so the turbo never falls asleep.', pow: 2, shift: .1, cost: 37 }],
      launch: [
        { icon: 'converter', name: '3,200 rpm converter', note: 'Gets the revs up to where the turbo can hear them.', grip: 4, stall: 600, cost: 34 },
        { icon: 'twostep', name: 'Transbrake', note: 'The car leans on it, the boost climbs, and you just let go.', grip: 4, stall: 300, band: .4, cost: 27 }],
      rear: [
        { icon: 'gears', name: 'Nine-inch rear end', note: 'Swap the ratio in an hour, and stop worrying about it.', grip: 4, cost: 18 },
        { icon: 'axle', name: 'Spool and big axles', note: 'Two tires, one job, and no arguments.', grip: 3, cost: 16 }],
      susp: [
        { icon: 'bars', name: 'Traction bars', note: 'Leaf springs like to hop under power, and these say no.', grip: 6, cost: 21 },
        { icon: 'shock', name: 'Drag shocks', note: 'Nose up, tail down, and off it goes.', grip: 5, band: .1, cost: 20 }],
      tires: [
        { icon: 'radial', name: 'Drag radials', note: 'No more smoke in first, second, and most of third.', grip: 15, cost: 47 },
        { icon: 'slick', name: 'Slicks', note: 'Let some air out, do a burnout, and hang on.', grip: 10, cost: 33 }],
      weight: [
        { icon: 'hood', name: 'Fiberglass hood, no spare', note: 'The new engine was already lighter, this finishes the job.', kg: 50, cost: 35 }]
    },

    challenger: {
      top: { et: 10.80, mph: 128 },
      engine: [
        { icon: 'cam', name: 'Cam and valve springs', note: 'All eight cylinders stay awake now, and they sound like it.', pow: 7, rpm: 250, peak: 220, cost: 118 },
        { icon: 'heads', name: 'Ported heads', note: 'A good set of heads, taken to finishing school.', pow: 4, rpm: 150, peak: 130, cost: 85 },
        { icon: 'block', name: '426 stroker', note: 'The number everybody remembers, under the hood for real.', pow: 6, rpm: 100, peak: 60, engine: '426 HEMI', cost: 156 }],
      air: [
        { icon: 'filter', name: 'Cold air intake', note: 'A small thing, but everybody starts right here.', pow: 2, cost: 26 },
        { icon: 'headers', name: 'Long-tube headers', note: 'The best thing you can bolt to this engine in a weekend.', pow: 4, cost: 75 },
        { icon: 'intake', name: 'Ported intake manifold', note: 'A smoother way in for all that air.', pow: 2, cost: 43 }],
      fuel: [
        { icon: 'chip', name: 'Unlocked engine tune', note: 'The factory locked the computer, and somebody found the key.', pow: 2, cost: 25 },
        { icon: 'gas', name: 'Race gas and tune', note: 'Better gas lets the spark come sooner.', pow: 2, cost: 39 }],
      trans: [
        { icon: 'shiftkit', name: 'Transmission tune', note: 'Every shift lands sooner and harder, no wrenches needed.', shift: .5, cost: 21 }],
      launch: [
        { icon: 'converter', name: 'Higher-stall converter', note: 'Gets the big engine on its feet before the car is.', grip: 3, stall: 500, cost: 22 },
        { icon: 'twostep', name: 'Transbrake tune', note: 'The gearbox holds the car, so your brake foot can rest.', grip: 3, stall: 200, band: .4, cost: 32 }],
      rear: [
        { icon: 'gears', name: 'Race differential', note: 'Both tires push the same, and now the ratio is up to you.', grip: 3, cost: 25 },
        { icon: 'axle', name: 'Stronger half shafts', note: 'The stock ones hold on until the tires start to.', grip: 2, cost: 21 }],
      susp: [
        { icon: 'springs', name: 'Drag springs', note: 'Soft in front and firm in back, so the weight goes to work.', grip: 5, cost: 31 },
        { icon: 'shock', name: 'Drag shocks', note: 'The heavy nose comes up fast and settles slowly.', grip: 5, band: .1, cost: 46 }],
      tires: [
        { icon: 'radial', name: 'Drag radials', note: 'Big power on hard tires is only a noise, so start here.', grip: 14, cost: 101 },
        { icon: 'slick', name: 'Slicks on 15-inch wheels', note: 'Tall, soft and wrinkled, the way a drag tire should be.', grip: 9, cost: 72 }],
      weight: [
        { icon: 'seat', name: 'Back seat and spare out', note: 'Two tons is a lot, so every chair counts.', kg: 55, cost: 26 },
        { icon: 'wheel', name: 'Light wheels and brakes', note: 'Less weight to spin up, so it feels like more engine.', kg: 45, cost: 35 }]
    },

    ctsv2: {
      top: { et: 10.50, mph: 132 },
      engine: [
        { icon: 'cam', name: 'Blower cam and springs', note: 'Shaped for boost, with a rough idle in a smooth suit.', pow: 4, rpm: 200, peak: 170, cost: 54 },
        { icon: 'heads', name: 'Ported heads', note: 'More air per turn, so the blower has an easier day.', pow: 3, rpm: 100, peak: 90, cost: 54 }],
      air: [
        { icon: 'filter', name: 'Cold air intake', note: 'The stock air box was made to be quiet, and it shows.', pow: 2, cost: 23 },
        { icon: 'headers', name: 'Long-tube headers', note: 'Forty horses were stuck in the stock pipes.', pow: 4, cost: 70 }],
      boost: [
        { icon: 'pulley', name: 'Smaller blower pulley', note: 'The blower turns faster, and the rear tires notice first.', pow: 5, psi: 12, cost: 59 },
        { icon: 'cooler', name: 'Ice tank in the trunk', note: 'Ice water keeps the blower cool, run after run.', pow: 2, psi: 12, cost: 35 },
        { icon: 'blower', name: 'Ported blower', note: 'Same blower, opened up, with a lot more to say.', pow: 4, psi: 14, cost: 92 }],
      fuel: [
        { icon: 'chip', name: 'Custom engine tune', note: 'Makes all the new parts work as one team.', pow: 2, cost: 22 },
        { icon: 'injector', name: 'Big pump and injectors', note: 'So it does not run out of fuel right when it gets fun.', pow: 4, cost: 69 }],
      trans: [
        { icon: 'shiftkit', name: 'Short-throw shifter', note: 'Less arm, more gear.', shift: .35, cost: 19 },
        { icon: 'trans', name: 'Built six-speed', note: 'Stronger inside, and it takes a hard shift without a fuss.', pow: 1.5, shift: .3, cost: 59 },
        { icon: 'gears', name: 'Race gear set', note: 'Space the gears the way the strip likes them.', pow: 1, shift: .1, cost: 26 }],
      launch: [
        { icon: 'clutch', name: 'Twin-disc clutch', note: 'Two plates share the work, and your leg hardly notices.', grip: 3, stall: 300, cost: 33 },
        { icon: 'twostep', name: 'Two-step', note: 'Flat on the gas at the line, and the revs stay put.', grip: 2, stall: 200, band: .45, cost: 25 }],
      rear: [
        { icon: 'gears', name: 'Stronger diff and gears', note: 'Takes the hit, and lets you choose the ratio.', grip: 3, cost: 33 }],
      susp: [
        { icon: 'bars', name: 'Solid cradle bushings', note: 'The whole rear end stops hopping under hard power.', grip: 5, cost: 46 },
        { icon: 'shock', name: 'Drag shocks', note: 'A luxury ride, traded for a better sixty-foot time.', grip: 5, band: .1, cost: 50 }],
      tires: [
        { icon: 'radial', name: 'Drag radials', note: 'Leather seats up front, sticky rubber out back.', grip: 12, cost: 108 },
        { icon: 'slick', name: 'Slicks, smaller brakes', note: 'Small rear brakes make room for tall soft tires.', grip: 8, kg: 15, cost: 85 }],
      weight: [
        { icon: 'seat', name: 'Back seat and spare out', note: 'It is still a luxury car, with fewer places to sit.', kg: 60, cost: 38 }]
    },

    callaway: {
      top: { et: 10.30, mph: 134 },
      engine: [
        { icon: 'pistons', name: 'Forged pistons and rods', note: 'The weak spot of this engine under boost, fixed for good.', pow: 3, rpm: 200, peak: 170, cost: 45 },
        { icon: 'cam', name: 'Blower cam and springs', note: 'A cam made for boost, with more pull from the middle on up.', pow: 5, rpm: 200, peak: 170, cost: 79 }],
      air: [
        { icon: 'headers', name: 'Headers and free exhaust', note: 'More than five hundred horses need a bigger way out.', pow: 5, cost: 60 }],
      boost: [
        { icon: 'pulley', name: 'Smaller blower pulley', note: 'A few more pounds of boost from the blower you already own.', pow: 5, psi: 10, cost: 49 },
        { icon: 'cooler', name: 'Ice tank and bigger pump', note: 'Run five feels just as strong as run one.', pow: 2, psi: 10, cost: 29 },
        { icon: 'blower', name: 'Ported blower', note: 'Smooths out the corners, so the air stops tripping on them.', pow: 4, psi: 12, cost: 79 }],
      fuel: [
        { icon: 'injector', name: 'Big injectors and tune', note: 'More boost needs more fuel, and a computer that knows it.', pow: 3, cost: 37 },
        { icon: 'gas', name: 'Ethanol fuel', note: 'Cools the engine from the inside, so it can push harder.', pow: 5, cost: 78 }],
      trans: [
        { icon: 'shiftkit', name: 'Short-throw shifter', note: 'Second gear is a flick of the wrist now.', shift: .35, cost: 18 },
        { icon: 'trans', name: 'Built six-speed', note: 'Made for people who do not ask nicely.', pow: 1.5, shift: .3, cost: 52 },
        { icon: 'gears', name: 'Race gear set', note: 'Put every ratio right where the engine is happy.', pow: 1, shift: .1, cost: 22 }],
      launch: [
        { icon: 'clutch', name: 'Twin-disc clutch', note: 'Holds all of it, and still lets you drive in traffic.', grip: 3, stall: 300, cost: 33 },
        { icon: 'twostep', name: 'Two-step', note: 'The same launch every time, and all you do is let go.', grip: 2, stall: 200, band: .45, cost: 24 }],
      rear: [
        { icon: 'gears', name: 'Race differential', note: 'Stronger gears, both tires pulling, and a ratio you pick.', grip: 3, cost: 33 },
        { icon: 'axle', name: 'Stronger half shafts', note: 'Most people buy these right after they break the old ones.', grip: 2, cost: 22 }],
      susp: [
        { icon: 'bars', name: 'Solid cradle bushings', note: 'Takes the wobble out, so the tires stop skipping.', grip: 5, cost: 47 },
        { icon: 'shock', name: 'Drag coilovers', note: 'Soft in front, firm in back, and you can set them yourself.', grip: 6, band: .1, cost: 56 }],
      tires: [
        { icon: 'radial', name: 'Drag radials', note: 'The yellow paint gets the looks, these get the results.', grip: 13, cost: 116 },
        { icon: 'slick', name: 'Slicks on 15-inch wheels', note: 'Goodbye pretty wheels, hello pretty time slips.', grip: 9, kg: 15, cost: 90 }],
      weight: [
        { icon: 'seat', name: 'Back seat and spare out', note: 'Nobody could see out from back there anyway.', kg: 55, cost: 32 }]
    },

    ctsv3: {
      top: { et: 10.20, mph: 138 },
      engine: [
        { icon: 'cam', name: 'Cam with big fuel lobe', note: 'This cam also drives the fuel pump, so it feeds more too.', pow: 3, rpm: 200, peak: 170, cost: 45 },
        { icon: 'heads', name: 'Ported heads', note: 'Good heads made better, with nothing to see from outside.', pow: 2, rpm: 100, peak: 90, cost: 39 }],
      air: [
        { icon: 'filter', name: 'Cold air intake', note: 'A straight line from the grille to the blower.', pow: 1.5, cost: 16 },
        { icon: 'headers', name: 'Long-tube headers', note: 'The suit keeps quiet about it, the exhaust does not.', pow: 3, cost: 47 }],
      boost: [
        { icon: 'cooler', name: 'Ice tank in the trunk', note: 'This blower gets hot in a hurry, and ice is the cure.', pow: 2, psi: 9.5, cost: 26 },
        { icon: 'pulley', name: 'Bigger lower pulley', note: 'Turns the blower faster, now that it stays cool.', pow: 3, psi: 12, cost: 42 },
        { icon: 'blower', name: 'Ported blower', note: 'It is a small blower, so every bit of air counts.', pow: 3, psi: 14, cost: 62 }],
      fuel: [
        { icon: 'chip', name: 'Custom engine tune', note: 'A new set of manners for the computer, mostly bad ones.', pow: 2, cost: 20 },
        { icon: 'pump', name: 'Bigger fuel pumps', note: 'The stock ones are already working as hard as they can.', pow: 1.5, cost: 21 },
        { icon: 'gas', name: 'Ethanol blend', note: 'Half corn, half gas, and a lot less heat.', pow: 3, cost: 60 }],
      trans: [
        { icon: 'shiftkit', name: 'Transmission tune', note: 'The automatic stops being polite about second gear.', shift: .7, cost: 17 }],
      launch: [
        { icon: 'converter', name: 'Higher-stall converter', note: 'Lets the engine get into its boost before the car moves.', grip: 3, stall: 400, cost: 36 },
        { icon: 'twostep', name: 'Launch control tune', note: 'Holds the revs to the dot, for as long as you like.', grip: 2, stall: 200, band: .45, cost: 30 }],
      rear: [
        { icon: 'gears', name: 'Race differential', note: 'The stock gears aim for 200 mph, you only need a quarter mile.', grip: 3, cost: 39 },
        { icon: 'axle', name: 'Carbon shaft, big axles', note: 'A light driveshaft, and axles that do not mind slicks.', grip: 2, kg: 8, cost: 40 }],
      susp: [
        { icon: 'bars', name: 'Rear arms and bushings', note: 'Keeps the back wheels straight when it all hits.', grip: 5, cost: 59 },
        { icon: 'shock', name: 'Drag springs and shocks', note: 'It was tuned for corners, and there are none here.', grip: 6, band: .1, cost: 83 }],
      tires: [
        { icon: 'radial', name: 'Drag radials', note: '640 horses were waiting for these.', grip: 14, cost: 155 },
        { icon: 'slick', name: 'Slicks on small wheels', note: 'All the bite you can buy, and some questions from the valet.', grip: 9, kg: 15, cost: 126 }],
      weight: [
        { icon: 'seat', name: 'Seats, carpet, spare out', note: 'A hundred and fifty pounds of comfort stay at home.', kg: 65, cost: 37 }]
    },

    charger: {
      top: { et: 9.95, mph: 141 },
      engine: [
        { icon: 'heads', name: 'Ported heads and cam', note: 'The last big step, when the bolt-ons have run out.', pow: 4, rpm: 250, peak: 210, cost: 69 }],
      air: [
        { icon: 'filter', name: 'Cold air intake', note: 'Feeds a blower that is always short of breath.', pow: 1.5, cost: 16 },
        { icon: 'exhaust', name: 'Headers and mid-pipe', note: 'The exhaust gets out faster, and the whole street knows it.', pow: 3, cost: 43 }],
      boost: [
        { icon: 'pulley', name: 'Smaller upper pulley', note: 'The first thing everybody changes, and it works right away.', pow: 5, psi: 14.5, cost: 53 },
        { icon: 'cooler', name: 'Chiller and ice tank', note: 'The air conditioning cools the blower now, not you.', pow: 2, psi: 14.5, cost: 32 },
        { icon: 'blower', name: 'Ported blower', note: 'More air from the same big blower, and a louder whine.', pow: 3, psi: 16.5, cost: 63 }],
      fuel: [
        { icon: 'chip', name: 'Unlocked engine tune', note: 'Opens the locked computer and lets it use the boost.', pow: 2, cost: 20 },
        { icon: 'injector', name: 'Big injectors, dual pumps', note: 'Keeps eight hungry cylinders fed all the way down.', pow: 1.5, cost: 24 },
        { icon: 'gas', name: 'Ethanol fuel', note: 'The closest thing to free horses, as long as the corn lasts.', pow: 4, cost: 80 }],
      trans: [
        { icon: 'shiftkit', name: 'Transmission tune', note: 'Already quick, now it cracks through the gears like a whip.', shift: .7, cost: 15 }],
      launch: [
        { icon: 'converter', name: 'Higher-stall converter', note: 'The blower is wide awake before the car moves an inch.', grip: 3, stall: 400, cost: 32 },
        { icon: 'twostep', name: 'Transbrake tune', note: 'Holds all four doors still until you let go.', grip: 3, stall: 200, band: .4, cost: 42 }],
      rear: [
        { icon: 'gears', name: 'Diff brace and gears', note: 'The stock case can crack when the tires bite, this one holds.', grip: 4, cost: 47 },
        { icon: 'axle', name: 'Driveshaft and axles', note: 'The stock ones do not last long once the tires hook.', grip: 2, cost: 29 }],
      susp: [
        { icon: 'springs', name: 'Soft drag springs', note: 'Lets two tons of sedan lean back and dig in.', grip: 5, cost: 44 },
        { icon: 'shock', name: 'Drag shocks', note: 'Keeps the weight on the back tires past the sixty-foot mark.', grip: 5, band: .1, cost: 64 }],
      tires: [
        { icon: 'radial', name: 'Drag radials', note: 'Without these, 707 horses only make smoke.', grip: 14, cost: 142 },
        { icon: 'slick', name: 'Slicks on 15-inch wheels', note: 'Smaller brakes in back, bigger grin in front.', grip: 9, kg: 15, cost: 113 }],
      weight: [
        { icon: 'seat', name: 'Back seats and trunk out', note: 'Room for the kids was never the fast part.', kg: 60, cost: 29 },
        { icon: 'wheel', name: 'Light wheels, no sway bar', note: 'Less weight up front, so the nose comes up easier.', kg: 35, grip: 1, cost: 42 }]
    },

    dragpak: {
      top: { et: 9.30, mph: 146 },
      engine: [
        { icon: 'heads', name: 'Race-ported heads', note: 'Hours of hand work, and it breathes all the way to 7,500.', pow: 9, rpm: 250, peak: 220, cost: 172 },
        { icon: 'cam', name: 'Bigger roller cam', note: 'Happier up high, and it no longer pretends to idle.', pow: 6, rpm: 300, peak: 260, cost: 115 },
        { icon: 'block', name: '426 race short block', note: 'More cubic inches, forged for nothing but quarter miles.', pow: 8, rpm: 100, peak: 60, engine: '426 race HEMI', cost: 231 }],
      air: [
        { icon: 'headers', name: 'Stepped race headers', note: 'Small pipes into bigger pipes, worth more than it sounds.', pow: 3, cost: 57 },
        { icon: 'intake', name: 'Tunnel-ram intake', note: 'Straight down the throat, the shortest way in for air.', pow: 4, cost: 85 }],
      fuel: [
        { icon: 'gas', name: 'Race fuel and tune', note: 'It smells wonderful and burns exactly when you want.', pow: 3, cost: 61 }],
      trans: [
        { icon: 'trans', name: 'Light race automatic', note: 'Less metal to spin, so more power reaches the tires.', pow: 2, kg: 8, shift: .4, cost: 60 },
        { icon: 'gears', name: 'Race gear set', note: 'Three gears, and each one exactly where you want it.', pow: 1, shift: .3, cost: 33 }],
      launch: [
        { icon: 'converter', name: 'Small race converter', note: 'Eight inches across, and it flashes high and hits hard.', grip: 3, stall: 300, cost: 18 },
        { icon: 'twostep', name: 'Transbrake', note: 'Both cars stand still, and yours is already trying.', grip: 3, stall: 200, band: .4, cost: 20 }],
      rear: [
        { icon: 'gears', name: '4.56 gears', note: 'Shorter gears for an engine that likes to scream.', grip: 2, final: 4.56, cost: 23 },
        { icon: 'axle', name: 'Spool and light axles', note: 'Hollow in the middle, strong at the ends, both tires locked.', grip: 2, kg: 5, cost: 18 }],
      susp: [
        { icon: 'bars', name: 'Anti-roll bar', note: 'Keeps it flat and straight when the front wheels let go.', grip: 4, cost: 13 },
        { icon: 'shock', name: 'Adjustable race shocks', note: 'You set how fast the nose comes up, one click at a time.', grip: 4, band: .1, cost: 17 }],
      tires: [
        { icon: 'slick', name: 'Bigger, wider slicks', note: 'It came on slicks, and now it gets more of them.', grip: 8, cost: 26 }],
      weight: [
        { icon: 'hood', name: 'Carbon nose and doors', note: 'It was light already, now two people can carry the front.', kg: 25, cost: 35 },
        { icon: 'seat', name: 'Carbon seat, tiny battery', note: 'Thin and hard, but you will not be sitting there for long.', kg: 12, cost: 17 }]
    },

    demon: {
      top: { et: 9.25, mph: 146 },
      engine: [
        { icon: 'cam', name: 'Blower cam and springs', note: 'Even this one had a little more hiding in it.', pow: 3, rpm: 150, peak: 130, cost: 114 }],
      air: [
        { icon: 'exhaust', name: 'Headers and race mid-pipe', note: 'Louder than the factory ever dared, and quicker too.', pow: 3, cost: 56 }],
      boost: [
        { icon: 'pulley', name: 'Smaller blower pulley', note: 'For the kind of person who asks for more thunder.', pow: 4, psi: 17, cost: 66 },
        { icon: 'cooler', name: 'Ice tank in the trunk', note: 'The trunk was empty anyway, and the blower likes it cold.', pow: 2, psi: 17, cost: 48 },
        { icon: 'blower', name: 'Ported blower', note: 'Moves more air, and wastes less of it as heat.', pow: 3, psi: 19, cost: 98 }],
      fuel: [
        { icon: 'chip', name: 'Race computer', note: 'The factory sold one in a wooden crate, that says it all.', pow: 3, cost: 46 },
        { icon: 'gas', name: 'Ethanol, huge injectors', note: 'More fuel than a school bus, for about nine seconds.', pow: 4, cost: 103 }],
      trans: [
        { icon: 'shiftkit', name: 'Transmission tune', note: 'Shaves a blink off every shift, and there are four.', shift: .9, cost: 86 }],
      launch: [
        { icon: 'twostep', name: 'Race launch tune', note: 'The factory transbrake, with a cleaner way of letting go.', grip: 2, stall: 200, band: .4, cost: 39 }],
      rear: [
        { icon: 'gears', name: 'Race differential', note: 'Stronger inside, and it lets you play with the ratio.', grip: 2, cost: 41 }],
      susp: [
        { icon: 'bars', name: 'Front sway bar off', note: 'There are no corners here, so it can stay at home.', kg: 8, grip: 1, cost: 46 },
        { icon: 'shock', name: 'Drag shocks', note: 'Even a factory drag car can sit down a little harder.', grip: 2, band: .1, cost: 48 }],
      tires: [
        { icon: 'slick', name: 'Slicks on 15-inch wheels', note: 'The one thing the factory could not sell for the street.', grip: 5, kg: 8, cost: 119 }],
      weight: [
        { icon: 'seat', name: 'Carpet and radio out', note: 'With this engine, nobody will miss the music.', kg: 15, cost: 41 },
        { icon: 'wheel', name: 'Front skinnies', note: 'Thin front tires, less to spin and less to push.', kg: 10, cost: 47 }]
    },

    /* the car nobody is told about (cars.js). Nothing in here can be bought anywhere, which is how it gets that quick */
    bug: {
      top: { et: 8.90, mph: 154 }, says: { boost: 'Flux', launch: 'Clutch', trans: 'Gearbox', susp: 'Gravity' },
      engine: [
        { icon: 'fusion', name: 'Fusion core', note: 'Runs on banana peels and tap water. Please do not open the lid.', pow: 60, rpm: 800, peak: 700, engine: 'Fusion core', cost: 190 },
        { icon: 'crystal', name: 'Time crystal cam', note: 'It opens the valves a moment before you ask for it.', pow: 14, rpm: 500, peak: 430, cost: 62 },
        { icon: 'pistons', name: 'Meteorite pistons', note: 'They fell from the sky already the right size.', pow: 10, rpm: 300, peak: 260, cost: 48 }],
      air: [
        { icon: 'filter', name: 'Vacuum intake', note: 'Breathes the nothing between the stars. There is plenty of it.', pow: 8, cost: 26 },
        { icon: 'ion', name: 'Ion exhaust', note: 'Glows blue at the end, and it hums in tunnels.', pow: 9, cost: 32 }],
      boost: [
        { icon: 'flux', name: 'Flux capacitor', note: 'Keeps a whole thunderstorm in a jar and lets it go in one second.', pow: 52, psi: 18, air: 'sc', engine: 'Flux fusion core', cost: 196 },
        { icon: 'warp', name: 'Warp coils', note: 'Wound by hand. The left one hums a few minutes ahead of the right one.', pow: 26, psi: 32, engine: 'Warp flux fusion core', cost: 128 }],
      fuel: [
        { icon: 'matter', name: 'Antimatter pump', note: 'One drop lasts until next Christmas. Do not spill it.', pow: 14, cost: 58 },
        { icon: 'chip', name: 'Quantum computer', note: 'It has run this race both ways already. You won one of them.', pow: 12, cost: 46 }],
      trans: [
        { icon: 'wormhole', name: 'Wormhole gearbox', note: 'Second gear is closer than you think.', shift: .5, cost: 24 },
        { icon: 'trans', name: 'Phase shifter', note: 'For a moment it is in two gears at once.', shift: .3, cost: 24 }],
      launch: [
        { icon: 'gravity', name: 'Gravity clutch', note: 'It grabs the planet instead of the flywheel.', grip: 8, stall: 700, cost: 22 },
        { icon: 'twostep', name: 'Countdown computer', note: 'Ten, nine and so on. It skips to the good part.', grip: 6, stall: 300, band: .4, cost: 18 }],
      rear: [
        { icon: 'gears', name: 'Tachyon gears', note: 'The teeth arrive a little before the car does.', grip: 6, final: 3.9, cost: 18 },
        { icon: 'axle', name: 'Magnetic axle', note: 'It floats, so it has never heard of friction.', grip: 8, cost: 22 }],
      susp: [
        { icon: 'gravity', name: 'Anti-gravity shocks', note: 'Weight goes to the back tires because it was told to.', grip: 12, band: .1, cost: 18 },
        { icon: 'field', name: 'Force field bars', note: 'You cannot see them. That is how you know they work.', grip: 8, cost: 14 }],
      tires: [
        { icon: 'radial', name: 'Memory rubber', note: 'Remembers every launch it ever made, and learns from them.', grip: 26, cost: 24 },
        { icon: 'slick', name: 'Neutron slicks', note: 'A spoonful weighs as much as a mountain. All of it pushes down.', grip: 20, cost: 22 }],
      weight: [
        { icon: 'wormhole', name: 'Back seat into hyperspace', note: 'The spare wheel and the radio went along. They send postcards.', kg: 170, cost: 14 },
        { icon: 'field', name: 'Featherlight field', note: 'The scale has given up on this car.', kg: 180, cost: 18 }]
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
