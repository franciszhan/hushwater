# Hushwater art direction

The visual target is a copper skiff passing a blue stone giant under painted seawater. Keep the open water, warm skiff, and submerged silhouette legible at a glance.

## Camera and scale

- Use a straight overhead orthographic view. Land shows the tops of rocks and plants. Shadows, foam, and sand shelves describe relief. The skiff collides with the painted land footprint.
- Check the opening at 1440 × 900 and 1280 × 720. At the reference zoom the skiff is 77 world pixels wide, a Lilyray is 53, and Cairnback is 690. Use a center pivot and point new creatures to the right in the source art.
- Use a shared canvas and fixed pivot across all frames of a creature. The engine moves and rotates the creature. Each swim cycle only moves fins, tails, or other anatomy.

## Shapes and light

- Keep hulls warm copper and ochre. Use slate, sea-glass teal, and ink blue for open water, pale olive and sand for shallows, and deep ink for trenches. Let pale marks show the water surface and muted violet signal deeper water on the chart.
- Paint broad pools of value first. Use small marks for lichen, foam, eyes, and the edges of plates. Maintain soft colored shadows underwater and a readable silhouette against both light and deep water.
- Let the local paint of the water cross submerged bodies. As creatures descend, cool their color and reduce the contrast of their edges. Offset and broaden their shadows along the direction of the incoming light. Keep the skiff crisp and warm above them.
- Give the water overlapping swells and capillary glints. Keep the small moving highlights subdued so bites, catches, and a rising creature have room to register.
- Leave disturbed water at the stern or paddle's world position. Let the wake follow the path of the hull, widen, and lose its highlights as it settles. Shape the surface with soft troughs and broken crests. Time the cast splash to float contact and the oar curls to the blade's entry and release.
- Fin and tail movements belong to the swim loop. Use the world simulation for forward movement and turning.
- Give each creature one identifiable shape. Lilyray uses paired leaf fins. Mossback uses a low shell. Ribbonscale uses a narrow curve and feathered frills. Cairnback has broad flukes, a large head, and ceramic plates.
- Keep the Painterly Pastel presentation as the baseline. Flat-shaded Pixel switches to stepped colors and nearest sampling in play.

## Asset handoff

The raster inventory records dimensions, origin, pivot, and review in [asset-manifest.json](asset-manifest.json). Inspect transparent sprites and each motion cycle against the in-game water before replacing a shipped asset. Rebuild the standalone HTML with `node build.cjs` after editing the assets.
