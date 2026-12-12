# Monster Diner

![Desktop WebGL capture of the VIP order](./preview.jpg)

A self-contained PlayWall pod. The distant town is an AI-generated painting stored locally as `harbour.webp`. The game projects it onto a curved backdrop and relights it through sunset. The tram, pedestrians, awning, lanterns and worn wooden frame are 3D. All food, characters and audio are procedural. The JPEGs here are desktop WebGL captures used only for documentation.

![A close view of the burger, cherry swirl and lime soda](./special.jpg)

The first seven orders each have a different customer silhouette. The [ogre](./ogre.jpg), [jelly](./jelly.jpg) and [baby](./tiptoe.jpg) have curved visors with animated pupils. Horns, wool, tusks and the scarf use tapered, vertex-coloured curves. The shader keeps the lighting anchored to the diner as the player turns. The [mail moth](./courier.jpg) picks up a parcel on the third visit and returns at night. After the first VIP, [Mittens](./mittens.jpg) can just reach the sill and [Stilts](./stilts.jpg) towers above the awning.

## Playing

- Tap the coloured burger paddles. Touch the grill to send the stack to the tray. A single ingredient counts as a first burger so early experiments still advance the queue.
- Touch the cone, raise the rim to a flavour paddle and circle beneath it. Pull away to finish. Lower the cone towards either bowl and the wrist assist turns the peak into the dip. Touch the centre holder.
- From guest three, take a cup and hold it against the soda paddle. Move it to the right coaster. You can carry a cone and a cup at once.
- Ring the bell or push the front edge of the tray. Part orders count. Swat the goblin's reaching hand before it takes the first item.
- The fifth guest in each cycle wants all three items including a cherry swirl. There is no time limit. The second guest follows the first successful service.

## Local checks

Run the normal PlayWall development server. Open the Monster Diner portal in the hub, or open `/src/games/monster-diner/preview.html` on that server for the desktop view. Click the controls, holding on the dispenser until filled. The mouse can move between targets without holding a button. The desktop view is for local development and is excluded from the Pages entry point.

Run `node --test src/games/monster-diner/orders.test.js` separately from the repository's `npm test` glob.

## Integration

The wall owns the shutter, street, customer bodies and picture orders. The room transform owns the counters, food, detached hands and effects. Only the street mask writes stencil bit 0x80. A compact placement can recess the sill slightly from its nominal 20 cm to preserve head clearance. Fixed kitchen surfaces clip inside the 58 cm head sphere. Handheld items follow the palm.

The normal input path uses PlaySystem palm, grip and fingertip data. On small walls the return ring filters out hands at the fountain based on X/Y. The pod reads the same SDK palm joints locally on the far side of the full ring travel in that case. It leaves the ring and its grab behaviour alone. An SDK skin clone provides depth-tested passthrough hand cutouts.

## Verification and limits

- Production build, 178 repository tests and 5 order tests passed. Vite warned about large application chunks.
- Chromium with IWER Quest 3 emulation opened the sixteenth portal from the hub, registered a burger paddle and full swirl with emulated hands, and returned home without recorded frame errors. The harness supplied the SDK generic hand GLBs from its matching input-profile package.
- Scripted desktop poses exercised tracking loss, wrong and partial orders, both service actions, swatting, and VIP payout. The latest run served eight orders and reached guest nine. The pictured single-camera VIP frame measured 79 draw calls and 88,246 triangles in isolation. The previous VIP capture measured 79 calls and 90,340 triangles. The framing differs slightly. Geometry counts vary with the guests, effects and viewing angle and do not measure headset frame time.
- On a physical Quest 3 check reach at different heights, cone pickup and release, fingertip occlusion, close leaning, audio balance and frame timing during the VIP fountain. No physical headset performance claim.
