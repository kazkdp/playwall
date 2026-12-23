# GHOST GULP

## Integration
- Room game ghost-gulp, order 201. The hub still has 20 occupied slots. Kas plans to make space later.
- index.js owns the icon and preview. game.js lazily assembles the game. Everything stays local to the session.
- Distances use metres from room.glassZ, +Z towards the room. Fixed entry-time shear places the estate. The recessed mask uses stencil 0x80. Moving meshes clip the sightline in each eye.
- On exit the game releases the SDK proxy, audio sources, instance buffers and shared ghost library. PlaySystem disposes attached geometry, maps and materials.

## Play
- The practice catch opens the house. Every night has three hunts and a boss. No timer. Mansion and turbine dials show progress. Targets stay in front.
- cast.js independently shuffles 12 rooms and seven bosses. Add three rooms at a time. Keep the score arrangements, theatre sets and charm silhouettes aligned with the roster.
- round.js owns ten reusable slots. The goals start at 7, 10 and 13, rising once per night up to four extra. Gold scores five, bosses ten.
- flight.js handles perches, head clearance, formations, witnesses and rescues. game.js refreshes optional SDK boxes every 1.5 s. No physical room data persists.
- suction.js owns spring recoil, grip releases, cheek jams and the committed gulp. Sweeps unlock the vortex. Streaks of 5, 8, 12 and 15 add stronger effects.
- encounters.js runs the Baron's bracing, Maestro's beat, Duchess's guards, Glutton's helpers, Twins, clock and Phantom King's retreats. Escorts are always optional.
- vacuum.js uses PlaySystem curl, pinch and trigger. Turn the held boss jar to hear its chime. The existing OneHandGrabbable proxy and near select handle inspection. Ring the bell or wait 11 s. Holding pauses replay.

## Presentation
- estate.js, theatre.js and sky.js own the opening dollhouse, animated sets and sky. craft.js batches geometry with baked vertex colour.
- spirits.js uses shared silhouettes, gestures and intake deformation. Round interpolated part tags before selecting pigments. effects.js pools trails, helices, impact rings and vent puffs.
- audio.js uses five IWSDK positional emitters, pooled output gains and one shared SDK listener. sounds.js synthesizes 24 kHz mono instruments once per game. score.js schedules six-eight phrases using the audio clock. Do not close the listener context.
- The prize remains session-only. Seven miniature scenes and streak jewels share one jar and the boss puppet.

## Verification
- Game, folder and layout tests passed 53/53, including 17 Ghost Gulp tests. Production build passed with SDK sourcemap, Zod annotation and chunk-size warnings.
- Chromium offline stereo rendering covered a 12 s cue sequence. Peak magnitudes were 0.20 and 0.31 with silence after disposal. Headset loudness remains untested.
- Two internal views checked the reach and jam poses. WebGL simulation covered all 19 roles, 12 rooms and seven prizes across four wall shapes. All seven runs reached night two. Sampled maxima were 36 draws and 91,800 triangles per view, with zero GL errors and zero retained geometry or textures. These measurements preceded final sleeve simplification and chime positioning.
- IWER on Chromium/SwiftShader used browser-only registry ordering, accelerated time and a staged Maestro finish. Controller suction, prize hold, four notes on tilt, release and home passed without recorded frame errors. Use IWER remote poses because DevUI overrides direct position assignments.

## Remaining on Quest 3
1. Verify hub selection once a slot opens, exit, both hands, controller grip and tracking recovery.
2. Check seat and standing clearance, actual furniture, stereo pull, held-jar tilt, audio balance and haptics.
3. Profile sustained 72–90 Hz, thermal behaviour and memory over repeated nights.
