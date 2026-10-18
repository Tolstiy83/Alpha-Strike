# Alpha Strike

A browser-based squad shooter built with **Phaser 4, TypeScript, and Vite**. Hold your position, steer your squad left and right, and fire automatically into approaching hordes. Choose when to fight, unlock a better weapon, or recruit another soldier.

## Menus and difficulty

The game waits at a start menu. Choose **Easy** (25% lower enemy/boss health, rounded up, 15% slower movement, and 25% longer boss recovery), **Normal** (the existing balance), or **Hard** (+30% enemy/boss health, +12% movement speed, and 15% shorter boss recovery). Warning countdowns stay the same. Start the campaign, or launch endless directly after unlocking it by completing the campaign. Existing saved endless records also grant the unlock.

Direct endless starts with 100 health, four supporting troops, a Level 2 machine gun, and zero score. Continuing from campaign victory instead carries your surviving squad and equipment. Easy, Normal, and Hard have separate endless records.

Press **Esc** or click **Pause** to freeze the whole fight. Resume, toggle sound, restart the current mode, or return to the main menu. Losing window focus also pauses active combat. Menus support mouse and keyboard focus navigation.

Run results show difficulty, score, kills, bosses defeated, highest earned weapon levels, and endless records. Restart buttons retain the chosen difficulty and mode while resetting run progress.

## Gameplay

The stationary battlefield has three lanes:

| Lane | Targets | Reward |
| --- | --- | --- |
| Left | Rolling weapon barrels | Machine gun, shotgun, or rocket launcher |
| Middle | Dense enemy formations and bosses | Score and stage completion |
| Right | Troop barricades | +1 soldier |

Shoot an obstacle until it breaks, then collect the released card. Weapon crates have 24 health and troop barrels have 10; your weapon's damage affects how quickly they break. Rewards are independent: destroying one obstacle does not remove another. Missed obstacles and cards leave the screen.

Weapon crates arrive at 6 and 29 seconds; troop barrels arrive at 17 and 41 seconds. Crates advertise their reward and remaining health. Weapon rewards are randomly selected from the three unlockable weapons. Your equipped weapon can appear again until it reaches Level 3; other weapons remain available for switching. Crates show NEW WEAPON, UPGRADE TO LV 2/3, or SWITCH with the saved level.

## Controls

On phones and narrow screens, drag the pad below the battlefield to move. Shooting is automatic. Release to stop; use the large Pause button and tap bonus / Continue buttons between stages. Keyboard controls still work on desktop.

| Action | Control |
| --- | --- |
| Move left / right | Arrow keys, A / D, or drag the touch pad below the game |
| Shoot | Automatic |
| Toggle sound | M or the sound button |
| Choose a stage-clear bonus | Click a card or press 1 / 2 / 3 |
| Continue after Stage 1 or 2 | Select a bonus, then Space |
| Enter endless after campaign victory | E |
| Continue after an endless round | Choose a bonus, then Space |
| Pause / resume | Esc or the Pause / Resume buttons |
| Restart or return to menu | Results or pause menu buttons |

## Squad and survival

- Start a new campaign with a pistol, two supporting troops, and 100 health.
- Every soldier fires the equipped weapon; weapon pickups equip the whole squad.
- Troops follow in a compact formation of up to five soldiers per row and reform after a casualty.
- An enemy crossing the player's row counts as a breach, even if it is in another lane.
- A breach removes one troop first. With no troops remaining, the player takes damage.
- Breaches and boss attacks share an 800 ms protection window, shown by blinking characters.
- Troop pickups rebuild the squad. Health reaching zero ends the run.

## Weapons

Base values before any stat modifiers:

| Weapon | Damage per projectile | Firing interval | Behavior |
| --- | --- | --- | --- |
| Pistol | 1 | 450 ms | Starting weapon; single focused shot |
| Machine gun | 1 | 210 ms | Fast, focused fire |
| Shotgun | 2 | 750 ms | 3/5/7 pellets by level; 430-pixel range |
| Rocket launcher | 8 | 1,250 ms | Slower projectile; 95-pixel splash radius |

Rockets can damage multiple nearby enemies, obstacles, and the boss. Each projectile retains the damage and behavior it had when fired, even after a weapon switch.

Rapid Fire and Heavy Rounds remain supported in the upgrade definitions, but the current stage schedule offers weapon unlocks and troop cards.

### Weapon levels

A first pickup unlocks a weapon at Level 1. Collecting the equipped weapon again upgrades it, up to Level 3. Switching to an already unlocked weapon restores its earned level without adding a level. Levels carry across stages and into endless mode, then reset with a new campaign. The starting pistol stays at Level 1.

| Weapon | Level 1 | Level 2 | Level 3 |
| --- | --- | --- | --- |
| Machine gun | 210 ms between volleys | 180 ms | 155 ms |
| Shotgun | 3 pellets, 0.07-radian spread (narrow) | 5 pellets, 0.105-radian spread (medium) | 7 pellets, 0.14-radian spread (wide) |
| Rocket launcher | 95-pixel blast radius | 115 pixels | 135 pixels |

Damage bonuses from stage-clear choices remain separate and apply at every weapon level. Projectiles already in flight retain the stats they were fired with.

## Enemies

| Type | Health | Base speed | Score | Solo-player breach damage |
| --- | --- | --- | --- | --- |
| Grunt | 2 | 60 | 100 | 20 |
| Runner | 1 | 105 | 125 | 10 |
| Tank | 6 | 35 | 250 | 35 |

Speed is measured in game pixels per second, with a small stage-progress bonus. Runners are smaller and weave side to side; Grunts and Tanks advance straight ahead. Dense formations use compact rows rather than widely scattered spawns.

### Difficulty progression

The enemy table above lists Stage 1 values. Durability and movement scale with the campaign to keep pace with squad upgrades:

| Stage | Grunt / Runner / Tank HP | Base speed multiplier | Enemies per encounter |
| --- | --- | --- | --- |
| 1 | 2 / 1 / 6 | 1.0× | 12–32 |
| 2 | 3 / 2 / 10 | 1.15× | 18–38 |
| 3 | 5 / 3 / 16 | 1.3× | 22–37 |

Later hordes span seven columns in the middle lane. Bosses approach at 60 / 70 / 80 pixels per second by stage (40% faster when enraged) and recover sooner between attacks. Dodge countdowns, weapon damage, supply timing, and the 800 ms protection window are unchanged.

## Three-stage campaign

Each stage schedules six encounters over a 55-second buildup. Reaching 100% progress does not immediately end the stage: remaining enemies must be cleared before the boss appears.

### Stage 1: Desert road

Six hordes grow from 12 to 32 enemies. The first encounter stays all-Grunt; later formations spread wider and include more Runners and Tanks. Defeat the **Iron Commander**, a 420-health melee boss that advances toward the squad and follows sideways. Its marked strike area gives time to dodge. A hit removes one troop, or deals 30 health damage when the player is alone.

### Stage 2: Ruined city

After each of the first two victories, choose one bonus: **+10% fire rate** for any weapon, **+1 troop**, or **+10% weapon damage** for the squad. Click a card or press 1, 2, or 3, then press Space to continue. You can change your selection before continuing. Troops, weapon, damage boosts, and score carry over; there is no automatic healing. Damage and fire-rate bonuses last for the run and also apply after switching weapons. Each fire-rate choice multiplies shots per second by 1.1 (dividing the firing interval by 1.1), stacks with weapon levels, and does not heal the squad.

The city has larger mixed groups of Grunts, Runners, and Tanks. Its **Siege Brute** has 650 health and stops at range to target the squad's position with delayed ground strikes. Move out of the marked area before impact.

### Stage 3: Industrial zone

An abandoned factory road with pipes, rusted machinery, and hazard stripes. Six encounters alternate slower Tank formations with tightly packed Runner bursts.

The **Foundry Tyrant** has 900 health and attacks whole lanes. Each three-strike sweep starts in the squad's current lane, then visits the other two lanes in order. The marked area stays fixed during its countdown. A new sweep targets the squad again. Leave the highlighted lane with your entire squad before impact. Windups last 1.4 seconds, dropping to 1.1 seconds below half health.

All three bosses become faster below half health, award 2,000 points on defeat, and **do not summon reinforcements**. Defeating the third boss completes the campaign. Restarting begins a fresh campaign with the pistol, two troops, and no stage-clear bonuses.

## Endless survival

After defeating the third campaign boss, press **E** to enter endless survival, or use the restart/menu buttons. Your surviving troops, health, weapon, and upgrades carry into endless; its score starts at zero.

Each round runs six encounters and the usual two weapon barrels and two troop barrels, then a boss. Environments and boss styles cycle through desert/melee, city/ranged, and industrial/lane sweep. Every cleared round offers the same fire-rate, troop, or damage choice; select one and press Space to continue indefinitely. After defeat, restart endless from the results screen or return to the main menu.

Enemy health grows 12% of the Stage 3 baseline per round. Speed and formation size also increase, with caps on movement speed and crowd size. Boss health grows from a 900-health baseline by 18% per round; recovery between strikes shortens while dodge countdowns remain unchanged.

The HUD shows your **best endless wave reached** and **best endless score**, tracked independently and saved in this browser's local storage. Each round contains six waves, so round 2 starts at wave 7. Records save during play and on round clear or defeat. Records and the endless unlock persist across reloads; active runs do not. If browser storage is unavailable, gameplay continues with records kept for the current session.

## Combat feedback and sound

- Grunts use a green tint; smaller amber Runners move with a faster gait; broad purple Tanks use the brute silhouette.
- Hits flash and recoil the artwork. Defeated enemies briefly fall and fade; armored targets shed bright sparks.
- Boss attack zones stay fixed while a countdown shows time to dodge. The first two bosses use shrinking rings; the industrial boss highlights entire lanes. Warning and impact sounds accompany attacks.
- Synthesized pistol, machine-gun, shotgun, and rocket sounds play once per squad volley. Click or press a key to enable browser audio; use **M** or the sound button to mute. Mute carries across stage transitions and restarts.

## Visuals

- Angled three-lane road with desert, ruined-city, and industrial scenery.
- AI-generated survivor, zombie, and brute artwork, stored locally in `public/art/`.
- Larger visual sprites layered over the existing Arcade Physics bodies.
- Ground shadows, subtle sprite sway, muzzle flashes, glowing projectiles, impacts, and rocket explosions.
- Weapon, health, squad, obstacle durability, stage progress, and boss health displays.
- Canvas sizing that fits the available browser viewport.

Character motion uses jointed cutout animation from the existing atlas: alternating leg swings, body weight shifts, faster Runner steps, and heavier Tank/boss strides. Squad footwork follows actual sideways movement and settles when stationary. This is procedural 2D animation rather than a new frame-by-frame sprite sheet.

Each squad member displays the equipped weapon with its own silhouette, recoil, barrel-aligned muzzle flash, and projectile shape. Machine guns and shotguns eject casings; weapon barrels display matching gun icons. Level 2/3 weapons receive cool-metal/gold highlights.

## Run locally

Use a current Node.js release compatible with Vite 8 and npm. Development has been run with Node.js 24.

```bash
npm ci
npm run dev
```

Open the local URL printed by Vite.

```bash
npm run build
npm run preview
```

`build` runs TypeScript checking followed by Vite's production build. `preview` serves the production output locally. The Phaser bundle may produce Vite's large-chunk warning; bundle splitting is not yet configured.

## Project structure

```text
public/art/                 Generated character atlas and art notes
src/
  main.ts                   Game scene, encounters, combat, HUD, stage transitions
  data/
    campaign.ts             Stage definitions, reward carryover, and lane bounds
    enemies.ts              Grunt, Runner, and Tank definitions
    upgrades.ts             Upgrade names, cards, and definitions
    weapons.ts              Weapon damage, cadence, range, and firing patterns
  entities/
    Boss.ts                 Boss movement, attack timing, phases, and health
    Enemy.ts                Enemy movement and damage
    Player.ts               Keyboard input and movement
    Projectile.ts           Per-shot damage, range, and splash data
    Troop.ts                Supporting soldier
    UpgradeCard.ts          Collectible reward and label
    UpgradeContainer.ts     Destructible reward obstacle
  systems/
    TroopSystems.ts          Formation, recruitment, and casualties
  visuals/
    battlefield.ts          Procedural scenery and fallback textures
    characters.ts           Character-art overlays and movement effects
  style.css                 Page and canvas layout
```

## Current scope

This is a playable three-stage prototype. Progress lasts for the current run; only endless personal records persist; there is no run-resume system, base building, multiplayer, yet. Weapon balance, horde density, and boss difficulty are still being tuned through playtesting. `npm test` runs campaign regression checks for reward selection, carryover, restart behavior, boss timing, lane sweeps, endless transitions, scaling, and personal-record storage, difficulty separation, fresh-run loadouts, and result-counter carryover. The suite isolates game logic with Phaser stubs; browser playtesting checks the rendered experience.

## License

No formal license is currently included in this repository.

### Mobile polish

The mobile status bar shows weapon level, troop count, player HP, and boss HP / dodge countdown at readable text sizes. Squad hits flash the soldiers and show a larger troop-loss message. Boss warnings keep their original duration if the boss enrages mid-attack. Decorative debris is capped at 80 live particles; projectile damage and enemy counts are unaffected.

Weapon levels also brighten machine-gun tracers and deepen its firing sound. Weapon pickups play an ascending chime and show the equipped level in the mobile banner. Rocket explosions display an expanding ring that reaches their actual splash radius (95/115/135 pixels).

Weapon barrels roll down the left lane with 24/30/36 HP for Level 1/2/3 rewards, determined when the barrel spawns. Breaking one releases a weapon that homes toward the player and equips automatically on arrival; troop barrels immediately add a soldier to the formation when broken. Earned weapons are secured if the stage ends during pickup flight.

Troop barrels roll down the right lane with an upright 10-HP countdown. Destroying one recruits a soldier immediately without a card pickup.

Weapon damage increases by level: machine gun 1/1.1/1.2, shotgun 2/2.2/2.4 per pellet, and rocket launcher 8/9/10. Each stage damage reward multiplies weapon damage by 1.1, stacking across stages and weapon switches. The starting pistol stays at 1 damage.

## Build versions

Run `npm run build` to produce a new versioned release. The first tracked release is 0.1.0; subsequent successful builds increment the patch number (0.1.1, 0.1.2, etc.). Failed builds restore the previous source version. Development server starts do not increment it. The version appears in menus, is recorded with a UTC timestamp in `build-history.json`, and is included in `dist/version.json`. Commit the updated package files, version source, and build history with each release.
