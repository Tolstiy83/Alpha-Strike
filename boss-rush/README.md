# Alpha Strike 2.0 · Boss Rush

Use Node 24. Run npm ci, npm run dev, then open the printed URL. Requires WebGL 2.
Run npm test for combat simulations. npm run build produces dist with an independent version and build history. Upload this folder as a static site.

Drag anywhere on the road or use A/D or arrow keys. Aim down a side lane to break a barrel, then return to the center to fire at enemies. Gold cycles equipment and green recruits two soldiers. At three soldiers a medic starts restoring health. Q activates Overdrive and E calls an airstrike when charged. Dodge the red areas before they resolve. Escape pauses.

This standalone campaign has five sectors. No account, saved run, or original-game save migration.

The fixed portrait view uses layered WebP artwork rendered in Three.js. Each boss approach offers a left equipment barrel and a right recruitment barrel.

Run `npm run build` for a patch release or `npm run build -- --minor` for the next feature release. Each also creates a self-contained game in `offline/`.

Each 15 direct pistol kills upgrades it, reaching piercing Plasma at 45. Collect four matching gold barrel rewards across sectors to evolve gear into Minigun (rapid fire), Thunder (wide blast), or Swarm (deep splash). A star marks legendary gear.
