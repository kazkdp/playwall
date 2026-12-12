# Monster Diner

![Desktop WebGL capture of the VIP order](./preview.jpg)

A self-contained PlayWall pod. The screenshot is documentation only. The game creates its own geometry, textures and sound at runtime.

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

- Production build, 178 repository tests and 4 order tests passed. Vite warned about large application chunks.
- Chromium with IWER Quest 3 emulation opened the sixteenth portal from the hub, registered a burger paddle and full swirl with emulated hands, and returned home without recorded frame errors. The harness supplied the SDK generic hand GLBs from its matching input-profile package.
- Scripted desktop poses exercised tracking loss, wrong and partial orders, both service actions, swatting, and VIP payout through customer six. The pictured single-camera VIP frame measured 74 draw calls and 95,524 triangles in isolation. Counts vary with the guests and effects.
- On a physical Quest 3 check reach at different heights, pastry pickup and release, fingertip occlusion, close leaning, audio balance and frame timing during the VIP fountain. No physical headset performance claim.
