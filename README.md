# Gravy County Air Mail

A holiday flight game built with Phaser 4, TypeScript, and Vite. Deliver dinner rolls to Grandma’s lawn, then launch from there and carry the mail through the changing seasons to Santa’s workshop.

## Run locally

Use Node.js 24 LTS. In the project directory run:

```sh
npm install
npm run dev
```

Open the local address Vite prints. Source edits reload the game. `npm test` checks the flight and save rules. `npm run build` type-checks and produces the static game in `dist/`. Use `npm run preview` to play that build.

## Play

- Choose **Fly to Santa** for Stage 2, or select the November route to visit Granny. Hold **Space**, press and hold the field, or hold the on-screen control. Release at any tension to take off. The spring reaches full tension in 1.3 seconds and waits for release.
- Tap or press **Space** in flight to spend a flap. Hay bales give free bounces. Catch a loose teal feather to restore one spent flap. The landing receipt records the distance you covered before your first flap.
- Follow the route past the apple orchard and old mill. Grandma’s bullseye is **375 m** from the post office. From 320 m, tap **Land on lawn** or press **↓** for a guided landing. For a bullseye, wait for the gold landing button. A natural touchdown on the lawn also counts.
- Land within **35 m** of the center to complete Stage 1. Closer landings earn more points, up to **1,000** at the center. Within **5 m** earns a bullseye.
- After the Thanksgiving delivery, the turkey dances and Granny brings out a pumpkin pie. The next flight starts on her lawn as soon as the celebration ends. Choose **Scorecard** during the dance to stop and inspect your receipt.
- The December route runs **1,300 m** from Granny’s autumn lawn, through frosty woods and snowy Bell Pass, to Santa’s workshop. Tap for short wingbeats. Coasting refills a spent wingbeat from a finite reserve, and tapping interrupts recovery. A clean lantern pass restores one spent flap and up to four reserve. A clipped lantern knocks you down and costs a flap. Four loose feathers and occasional snow cushions offer a quick recovery.
- Hold **← / Brake** or **→ / Surge** to adjust airspeed by 22% on either route. Release to cruise. Reindeer signal before dropping snowballs or poop. A snowball slows you and a poop hit costs a flap. Tap **Duck** or press **↓** to dodge. From **1,245 m**, choose **Land at workshop** or press **↓** for the guided approach.
- Drumstick stamps are worth **1, 3, or 5**. The scattered locations change each flight.
- Fly through the opening of a moving **Express ring** to earn **3 stamps** and **one extra flap**, even at full capacity. The ring **doubles forward speed for 2.4 seconds**. The gold strip on the Express ticket shows how much boost remains.
- **Esc** pauses. Stamps enter the bank as you collect them, and each completed flight pays one additional stamp.
- Open **Rig upgrades** from the title screen or landing receipt. Each of the four branches has three sequential core parts priced at **6, 30 and 90** stamps. The launcher adds speed, the wing rig adds flaps, the landing gear improves rebound, and the magnet extends pickup reach.
- The first part in a branch opens its **55-stamp bonus**. Peppermint Afterburner adds 0.9 seconds to an Express boost. Double Stuffing lets a feather restore two spent flaps. Gravy Grips restores a spent flap every third bounce. Postmaster’s Punch pays three extra stamps for every five drumstick pickups in a flight.
- At tier two, open **Specializations** and pick either path in that branch. Tier three and the preceding specialization unlock the next part. The sixteen specializations cost **65–180 stamps each**. Both paths can be installed.
- **Flight club** sells permanent scarves for 120, 240 and 400 stamps. After installing all twelve core parts and four bonuses, **New tour** retires the rig and bank, keeps scarves and records, and starts another delivery tour at the post office.
- **Reset game** on the title screen starts over in Stage 1. The confirmation keeps both stages’ best distances and landing scores by default. Select **Also clear my best scores** to erase those records too.
- Both routes share stamps and upgrades. Each has its own distance and accuracy records. This browser remembers your route selection. Existing saves start December with all their equipment, stamps and November records.

## Iterate

Route distances, landmarks and scoring live in `src/stage.ts`. The spring, flight physics, pickup placement and equipment effects live in `src/flight-model.ts`. Reindeer passes and falling hazards live in `src/winter-traffic.ts`. The Phaser scene is in `src/flight.ts`. The farm, turkey and pickups are drawn in `src/farm-art.ts`, with winter scenery in `src/winter-art.ts` and reindeer in `src/reindeer-art.ts`. `src/main.ts` handles input, earnings and screen transitions. `src/workshop.ts` owns the upgrade tree.

At 65% tension the starter rig coasts about 100 metres with two hay-bale bounces on a route that misses the Express rings. A full launch with first-tier spring, wing and bounce upgrades can reach the bullseye with well-timed flaps.
