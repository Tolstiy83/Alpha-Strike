# Alpha Strike 3.0 · Boss Rush

Use Node 24. Run npm ci, npm run dev, then open the printed URL. Requires WebGL 2.
Run npm test for combat simulations. npm run build produces dist with an independent version and build history. Upload this folder as a static site.

Drag anywhere on the road or use A/D or arrow keys. Aim down a side lane to break a barrel, then return to the center to fire at enemies. Gold cycles equipment and green recruits two soldiers. At three soldiers a medic starts restoring health. Q activates Overdrive and E calls an airstrike when charged. Dodge the red areas before they resolve. Escape pauses.

This standalone campaign has five sectors. No account, saved run, or original-game save migration.

The fixed portrait view uses layered WebP artwork rendered in Three.js. Each boss approach offers a left equipment barrel and a right recruitment barrel.

Run `npm run build` for a patch release or `npm run build -- --minor` for the next feature release. Each also creates a self-contained game in `offline/`.

Each 15 direct pistol kills upgrades it, reaching piercing Plasma at 45. Collect four matching gold barrel rewards across sectors to evolve gear into Minigun (rapid fire), Thunder (wide blast), or Swarm (deep splash). A star marks legendary gear.

## Operations

Campaign and Bosses Only span five sectors. Endless repeats with tougher enemies. Daily uses the UTC date to choose a sector and fixed loadout without Armory upgrades. Earn one coin per kill and 40 for each sector cleared. Progress and records save locally at sector results. Different browsers, sites and standalone file paths can have separate saves. Clearing site data removes them.

Grow the squad for a medic at 3, faster fire at 4, sniper at 5, engineer shields at 7 and drone at 9. Break rescue cages for early shields. Bosses shed armor, expose their cores after attacks and enrage at low health.

Use `npm run build -- --major` to start a new major version. Upload all of dist to an HTTPS site. Let the first visit finish caching before playing offline. On iPhone use Safari Share and Add to Home Screen. The single HTML file in offline also works without hosting.
