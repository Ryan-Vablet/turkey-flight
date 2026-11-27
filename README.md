# Gravy County Air Mail

A holiday flight game built with Phaser 4, TypeScript, and Vite. Deliver dinner rolls to Grandma’s lawn, carry the mail to Santa’s workshop, then fly to Times Square for the New Year’s Eve ball drop.

## Run locally

Use Node.js 24 LTS. In the project directory run:

```sh
npm install
npm run dev
```

Open the local address Vite prints. Source edits reload the game. `npm test` checks the flight and save rules. `npm run build` type-checks and produces the static game in `dist/`. Use `npm run preview` to play that build.

## Play

- Start at Granny’s Lawn on the flight chart, or select any route you’ve unlocked, then hold **Space**, the field, or the on-screen control. Release at any tension to take off. The starter spring reaches full tension in 1.3 seconds and waits for release.
- Every stage uses the same wing rig. Tap **Space** or the field to flap. Coast to trade one reserve for a spent flap. The starter rig has four ready flaps and nine reserve. One refill takes 1.45 seconds of coasting. Each Wing rig tier cuts 0.10 seconds, down to 1.15 seconds. Tapping interrupts the refill. Hold **← / Brake** or **→ / Surge** to change airspeed, and use **Duck / ↓** to tuck before the landing approach. Hay bales give free bounces. Catch a loose teal feather to restore one spent flap. The landing receipt shows total flaps used, distance before the first flap and active flight time from launch to touchdown.
- Follow the route past the apple orchard and old mill. Grandma’s bullseye is **375 m** from the post office. From 320 m, tap **Land on lawn** or press **↓** for a guided landing. For a bullseye, wait for the gold landing button. A natural touchdown on the lawn also counts.
- Land within **35 m** of the center to complete Stage 1. Closer landings earn more points, up to **1,000** at the center. Within **5 m** earns a bullseye.
- After the Thanksgiving delivery, the turkey dances and Granny brings out a pumpkin pie. Her delivery opens the December route. On the landing receipt, continue from her lawn, replay the same stage to earn more stamps, visit the rig, or head home. The rig also has a **Continue** button. Choose **Scorecard** during the dance to see the receipt early.
- The December route runs **1,300 m** from Granny’s autumn lawn, through frosty woods and snowy Bell Pass, to Santa’s workshop. A clean lantern pass restores one spent flap and up to four reserve. A clipped lantern knocks you down and costs a flap. Four loose feathers and occasional snow cushions offer a quick recovery.
- In December, reindeer signal before dropping snowballs or poop. A snowball slows you and a poop hit costs a flap. Tap **Duck** or press **↓** to dodge. From **1,245 m**, choose **Land at workshop** or press **↓** for the guided approach.
- Deliver to Santa to unlock Times Square. Continue from his workshop or choose it later on the flight chart. The **1,750 m** finale passes through the Hudson Valley and across the East River, through seventeen increasingly tight signal gates. Clipping a gate costs a flap. Dive past drifting parade balloons and watch the rooftop vents for a warning before a steam updraft.
- From **1,695 m**, choose **Land in Times Sq.** or press **↓**. Distant fireworks follow the whole flight. Landing on the Times Square target starts the ball drop, the midnight chime if sound is enabled, and the fireworks finale. **Scorecard** skips ahead to the receipt.
- Landing in Times Square unlocks **Full Journey** on the flight chart. Take off from Granny’s lawn, fly over Santa’s Workshop at **1,300 m**, and land in Times Square at **3,050 m**. Your wings, reserve, boost and flight clock carry through the workshop flyover. The final approach opens at **2,995 m**.
- Floating maple, cranberry, and honey-gold drumsticks pay **1, 3, and 5 stamps** respectively. The scattered locations change each flight.
- Fly through the opening of a moving **Express ring** to earn **3 stamps** and **one extra flap**, even at full capacity. The ring **doubles forward speed for 2.4 seconds**. The gold strip on the Express ticket shows how much boost remains.
- **Esc** pauses. Stamps enter the bank as you collect them, and each completed flight pays one additional stamp.
- Open **Rig upgrades** from the title screen or landing receipt. Each of the four branches has three sequential core parts priced at **6, 30 and 90** stamps. The launcher adds speed, each Wing rig tier adds one ready flap and one reserve and shortens the coast needed for a refill, the landing gear improves rebound, and the magnet extends pickup reach.
- The first part in a branch opens its **55-stamp bonus**. Peppermint Afterburner adds 0.9 seconds to an Express boost. Double Stuffing lets a feather restore two spent flaps. Gravy Grips restores a spent flap every third bounce. Postmaster’s Punch pays three extra stamps for every five drumstick pickups in a flight.
- At tier two, open **Specializations** and pick either path in that branch. Tier three and the preceding specialization unlock the next part. The sixteen specializations cost **65–180 stamps each**. Both paths can be installed.
- **Flight club** sells permanent scarves for 120, 240 and 400 stamps. After installing all twelve core parts and four bonuses, **New tour** retires the rig and bank, keeps scarves and records, and starts another delivery tour at the post office.
- **Reset game** on the title screen starts over in Stage 1. Your records carry over unless you select **Also clear my personal bests**.
- All routes share stamps and upgrades. Select a stage or Full Journey to see its **Personal bests** on the title screen. The board shows distance, landing score, fastest delivery and fewest flaps. Time and flap records can come from different successful deliveries. Existing saves start those two records with the next successful delivery on each route.

## Iterate

Route distances, landmarks and scoring live in `src/stage.ts`. The spring, flight physics, pickup placement and equipment effects live in `src/flight-model.ts`. Reindeer passes and falling hazards live in `src/winter-traffic.ts`. The Phaser scene is in `src/flight.ts`. The farm, turkey and pickups are drawn in `src/farm-art.ts`, with winter scenery in `src/winter-art.ts` and reindeer in `src/reindeer-art.ts`. `src/main.ts` handles input, earnings and screen transitions. `src/workshop.ts` owns the upgrade tree.

At 65% tension the starter rig coasts about 100 metres with two hay-bale bounces on a route that misses the Express rings. A full launch with first-tier spring, wing and bounce upgrades can reach the bullseye with well-timed flaps.
