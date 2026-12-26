# Visual reference for local assets

Use [the authoring contract](CUSTOM-ASSETS.md) before drawing. These are fixed-seed Three.js renders of local test assets. Only the stock catalog supplies registered IDs.

## Scale and finish

![The stock chest and local case during three phases of the hinge cycle](../Previews/Custom-Assets/matched.jpg)

The upper row is the studio antiqueChest. The bottom row is the instrument case. Both use the same viewing distance, lens, stage, seed 42, exposure settings and sample times. The stock chest is 1 m wide. The instrument case is 1.02 m wide with a lower profile and its own handle, hinge, latch and mounting hardware. The midpoint shows the latch already released. Watch where the pivot stays as the lid rotates. Compare edge separation and contact shadows, allowing a different silhouette.

- Start with [the shared palette](../production/rig.mjs). Use ink `#263046` for seams and grips, steel `#98B1BF` at joints, gold `#E7AC49` for controls and cream `#FFEAC0` for highlights. The lab adds sea blue `#185369` and foam `#85D3C5` for broad fields. Reserve emission for lamp faces.
- In [materials](../world/materials.mjs) the wood repeat spans 2.4 m, tile 2 m and linen 0.8 m. Preserve that density across parts. Use the studio rounded panel treatment for eligible blocks, a cylindrical sleeve at exposed edges and separate fasteners at a hero hinge. Background dressing needs a believable mass, foot, trim and readable silhouette.
- Use measured dimensions. The work surface is 0.92 m above the floor near the standing operator's waist. The case sits fully on the 0.78 m deep bench. Its side walls are 0.06 m thick and its lid is 0.08 m thick. Check the hinge volume, the rear finish and any side later exposed by a flight. Ground the asset by its actual base. Inspect shadows at the floor and along contact edges.

## Phone composition

![A standing operator and receiver next to the mounted case](../Previews/Custom-Assets/scale.jpg)

At establishing distance, preserve the opening, lane and operator silhouettes. At medium distance, both hands and the handoff should read against the wall. In the detail shot, put the latch, handle and seal ahead of surface decoration. Use graphic marks at very small scale. If the audience must read a number on the probe, plan a separate detail insert. The wide transfer shot shows movement and ownership only.

Keep the studio hybrid torso, garment ink, supported costume features, planted feet, billboarded face and cutout depth. The operator uses the engineer costume with glasses and boots. Let the rig supply the darkest outline. Reserve narrower seams and color breaks for objects.

![On-deck inspection from eight directions](../Previews/Custom-Assets/mount.jpg)

For a mounted asset, compare the rim to the planking while the hull rolls. Read the orange sensor against sea and sky. Inspect hull contact, gaps between deck and post, rail clearance and the waterline. Inert background geometry still needs support.

## Check the image and the numbers

Use [lighting profiles](../world/lighting-profiles.mjs) and the real player. Open daylight starts near 62 brightness, 45 percent saturation and 20 to 25 percent directional shade. The fluorescent interior, night, sunset and underwater profiles differ. Keep exposure fixed for matched views. Inspect the target region separately from frame metrics and mark unresolved failures. Test phone output at 360 x 640, 540 x 960 and 1080 x 1920. Inspect a cut and contacts at offsets 0, plus or minus 1, 2, 6 and 12 frames. Review motion at normal and half speed and keep subtitles in one approved safe zone.
