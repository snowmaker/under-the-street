# Under the Street: the real prompt history

These are the actual instructions we gave Astra 6.3 (Persistent mode, OpenAI Codex harness), in order. Text is verbatim except where marked ⟦edit: …⟧, which covers local file paths, our private render machines, cost tracking, and parts that concern other games. Astra's own replies, code and screenshots are not shown here, and neither are the one-line "applied" notes Astra added to each steer file. The result of all these turns is this repository: version 2.1, the build that's live at underthestreetsf.com.

**Before turn 1, a prototype pass.** Jared and his AI assistant iterated on a playable 2D cross-section prototype of the dig (`refs/prototype/`), six concept frames for the look (`refs/visual/`: cab view, X-ray cutaway, hydrovac, cable car, split-screen hero) and a list of binding client decisions (`refs/DECISIONS.md`, below). The 2D prototype and the concept frames are not included in this repository. Astra was told to reuse the prototype's mechanics, tuning, levels and journal copy. Before turn 2, a small three.js "pilot" prototype of the 3D excavator controls (`refs/pilot/`) and a second decisions file played the same role. Both decisions files and the pilot are in [`refs/`](../../refs/). "The client" in these prompts is Jared, relayed by Jared's AI assistant.

**How the turns arrived.** Turns 1, 2, 6 and 7 started Astra sessions. Turns 3–5 were "steer" files the producer dropped into the project's `steer/` folder while Astra was working. Astra checked that folder every 30 minutes, applied each steer and filed it under `steer/done/`. During v1, Jared's AI assistant drafted steers at every check-in, but none were sent: v1 ran on the kickoff prompt alone. A few purely operational turns are left out: two "finish up after the session was cut off" resume prompts (a host restart and a session time limit) and one steer about the time limit.

**A side experiment, not in this build.** On Dec 22, a separate Astra project prototyped particle physics for the digging (breakable asphalt slabs, granular soil, hydrovac water). It hasn't been merged into this game, so its prompts are not included here.

Standing instructions file (AGENTS.md), read by Astra on every turn. It was written for v1 and never updated, so it still mentions the 2D prototype:

> # AGENTS.md: Under the Street
> You are building a beautiful real-time 3D browser game (Three.js) at web/index.html (≤ 15 MB, single self-contained file at ship time). Start from refs/prototype (working, tested 2D prototype). Binding decisions: refs/DECISIONS.md. Visual target: refs/visual/*.jpg.
>
> Rules:
> 1. After EVERY significant change: serve the build and screenshot it ⟦edit: local serve/screenshot script paths, port and browser flags removed⟧. OPEN and CRITIQUE the screenshots against refs/visual (cab view, X-ray cutaway, split-screen hero). List 3 concrete visual flaws and fix the worst one before adding features.
> 2. Expose window.__state(), __level(id, {seed, rain}), __sim(sec, inputs, cb), __setCam({pos,look}), __cams (incl. cab, xray, split-hero), __fps, __tris.
> 3. FEEL FIRST: bucket momentum, speed gauge (touch/scrape/crack) and dig-to-grade must feel right before visual polish milestones. tests/autopilot.mjs must complete every level (incl. 3 Night Shift seeds and one rain level) and assert: fast swing into a pipe cracks it, slow approach touches it, hydrovac never damages, overdig lowers accuracy. Level 1 must be passable by a naive player.
> 4. DIFFICULTY RAMP is a client requirement: one new idea per level, locked tools shown as 🔒.
> 5. Present day. No real utility-company or Muni logos. No runtime network requests.
> 6. ⟦edit: cost-tracking rule removed⟧
> 7. ⟦edit: host rules removed (shared-machine limits, Blender memory cap, which cloud GPU provider to use for the trailer)⟧
> 8. Never cut graphics or gameplay quality ⟦edit: spending-cap wording removed⟧.

Binding client decisions (refs/DECISIONS.md), read from turn 1 on:

> # Under the Street: binding client decisions
> 1. Player = a utility crew in modern-day San Francisco. Pure job sim, no explorer mode. Standalone brand (no "Bay Works").
> 2. Strikes are soft: fines + delays + star rating (★★★ = no cracks, ≤1 scrape, ≥92% grade accuracy, under par). Never a game over.
> 3. Camera = 3D street (cab / over-the-shoulder view of the excavator) + **Tab toggles an X-ray cutaway** (soil translucent, utilities glow in 811 colors, soil layers labelled). X-ray is LOCKED during a shift and unlocks when the shift is done (the reveal). Visual anchor for the in-game look: refs/visual/ut-02-xray-cutaway.jpg; cab/HUD: ut-03; trailer hero: ut-06.
> 4. Streets are composite and **randomly generated every attempt** (positions, depths, paint error); no layout is ever memorizable. No real utility maps.
> 5. Teaching = journal cards with true stories + source links (refs/prototype/content.js CARDS). Easy surface, deep journal.
> 6. Stories in v1: buried Gold Rush ships, 1906 rubble + AWSS high-pressure fire system, cable car channel, brick-circle cisterns, combined sewer, downtown steam.
> 7. Core skill (protect above all): the BUCKET has momentum/lag; contact speed decides touch (green) / scrape (yellow) / crack (red), shown on a speed gauge. Dig-to-grade with an overdig/accuracy score. Bucket load + swing-to-dump-truck cycle. The HYDROVAC is precise (no lag), cannot break anything, but is very slow and has a tank (dump = +15 min); it can't cut asphalt. Keep the delta between them LARGE. Ground radar shows hyperbolas (apex = depth).
> 8. Levels add ONE new idea each, with locked tools shown as 🔒 "unlocks in level N": 1 Dig to grade (bucket only) → 2 Feel for it (find gas line by touch) → 3 Pothole then dig (+hydrovac) → 4 Trust nothing (+radar, bad paint, unmarked line) → Night Shift (endless, harder each shift; brag stat = shifts without a crack).
> 9. Each level is a visually distinct SF neighborhood + lighting: Outer Sunset clear morning (pastel row houses, dune sand), Mission sunny afternoon (Victorians, palms, murals), Chinatown late night (neon, lanterns), Financial District rainy night (towers, Transamerica), plus Dogpatch dusk and Russian Hill/Nob Hill dawn rain for Night Shift.
> 10. Weather: **rain = hard mode** (spoil ~40% heavier, bucket slides/overshoots more, trench floods and hides the floor (hydrovac pumps water but fills its tank), walls cave in, faster as water rises). **Fog = atmosphere only**, no gameplay effect. Any level can be replayed in rain hard mode.
> 11. Paint marks use plain words (GAS, WATER…) in early levels.
> 12. Hero shot / trailer = split screen: the street above, everything under it glowing below (refs/visual/ut-06-hero-splitscreen.jpg).
> 13. Build approach: dig in a vertical 2D plane (the prototype's cell grid) and extrude the trench profile across the trench width in 3D. Do NOT build fully volumetric 3D terrain.

Binding client decisions for v2 (refs/DECISIONS-v2.md), read from turn 2 on. Decisions 10 and 11 were added on Dec 22, alongside turns 5 and 7:

> # Under the Street v2: binding client decisions (supersede v1 where they conflict)
> 1. The core is now a real 3D excavator you pilot (4 hydraulic joints: swing, boom, stick, bucket). v1's 2D-plane digging is dropped entirely.
> 2. Target player: **Mac laptop, keyboard + trackpad only**. No gamepad, joystick or mouse assumed. Gameplay must be fully keyboard-driven and feel great on keys. Gamepad + on-screen touch sticks stay supported as secondary.
> 3. Two control modes, both complete and switchable at any time: **Pro** (real ISO twin-stick mapping, SAE toggle) and **Junior** (point-the-teeth assist: the machine coordinates the joints via IK). The client will try both and give feedback.
> 4. **Key shortcuts must be visible in the UI**, especially early: keycaps next to what they move, a live keyboard/stick diagram that lights up pressed keys, contextual "next key" prompts. Players should never have to remember something they only read once.
> 5. **Level 1 teaches the controls as you go.** No instruction wall: the player is in the cab within seconds, and each function is introduced exactly when a small task needs it. Max ~8 words of on-screen text at a time during the tutorial.
> 6. Camera: cab view default + C for outside view (+ slight automatic look-down below grade).
> 7. Dirt: heightfield (≤10 cm cells) + cosmetic loose clods. ISO default.
> 8. Add **Excavator Rodeo** (3 challenges: basketball dunk, tire stack, single bowling pin).
> 9. Keep the v1 decisions about neighborhoods + lighting per level, rain = hard mode, fog = atmosphere only, random streets, journal, Tab X-ray, Night Shift, soft strikes + stars.
>
> 10. Boom keys: I / ↑ = UP and K / ↓ = DOWN in BOTH Pro and Junior (client decision 2026-12-22; overrides real ISO stick direction).
>
> 11. Core principle (client, 2026-12-22): a constant helpful advisor. The live key legend + real-time next-step prompt stay on screen and always tell the player what to do next. Never remove it to "clean up" the HUD.

---

## Turn 1: the kickoff brief, v1 (Dec 21)
> # UNDER THE STREET: Astra kickoff prompt (v1, full build: phases 0–2)
>
> Build **Under the Street**, a browser 3D game where you're on a utility crew in present-day San Francisco. Every level is a new street covered in spray paint; dig the trench by the deadline without cracking anything, and learn what's really under the city. Ship a single self-contained `web/index.html` (≤ 15 MB) using Three.js (WebGL2; WebGPU optional), assets generated in code or CC0 (Poly Haven / AmbientCG, baked in). Work in Persistent mode for at least 6 hours and at most 16. Give me a local URL as soon as the Phase 0 slice is playable, then keep going through all phases.
>
> ## Start from the prototype (read it first)
> `refs/prototype/` (index.html, game3.js, ui3.js, content.js, look.js) is a working 2D cross-section prototype the client has played and approved. **Reuse its mechanics, tuning constants, level specs, procedural street generator, journal CARDS and copy.** Read `refs/DECISIONS.md` (binding) and study `refs/visual/` (the approved look: ut-02 X-ray cutaway is the in-game anchor, ut-03 the cab/HUD, ut-01 the street view, ut-04/05 set pieces, ut-06 the trailer hero).
>
> ## What makes it fun (protect this above everything)
> 1. **The bucket is heavy.** It lags, overshoots and slows in hard dirt. Contact speed decides: green = gentle touch, yellow = scrape ($1K), red = crack (big fine + delay). Go fast in open dirt, feather near the paint.
> 2. **Dig to grade.** A flat floor at exact depth; a grade readout (▲/▼ ft) by the bucket; overdig lowers accuracy.
> 3. **Cycle rhythm.** Bucket fills → lift → swing → dump into the truck → back.
> 4. **Fast-risky vs slow-safe.** Hydrovac: precise, can't break anything, very slow, finite tank, can't cut asphalt. Pros pothole with it, then dig fast around the pipes. Keep the speed gap large.
> 5. **Reading the street.** Random every attempt; paint error grows by level (some beyond the legal 24 in), unmarked lines hinted by old lids, ground radar arches (apex = depth).
>
> ## Camera, look and controls
> - Main view: 3D, behind/over the operator of a compact excavator on the street (ref ut-01), with a cab-interior option (ut-03). The excavator arm is a real 2-link rig (boom + stick + bucket) solved by IK to the bucket tip; mouse drives the bucket target exactly as in the prototype (bucket follows with spring-damper lag). Optional "pro" twin-stick keys (W/S boom, A/D swing is not needed; I/K stick, J/L curl) if time allows.
> - **Digging is 2.5D:** keep the prototype's vertical cell grid as the simulation; build the trench mesh by extruding that profile across the trench width (rebuild/patch geometry as cells change), with dirt-wall textures, a lip of broken asphalt, a spoil pile and dirt particles. Pipes cross the trench perpendicular (cylinders/duct banks spanning the width).
> - **Tab = X-ray cutaway** (locked until the shift is done): the street slices open like a diorama; soil goes translucent with labelled layers (fill, 1906 rubble, cove fill, bay mud, dune sand); utilities glow in 811 colors; finds and the Gold Rush hull visible deep down. Match ut-02.
> - HUD lives on a ruggedized dash tablet / clean overlay: clock + par, bucket speed bar (green/yellow/red), bucket load, grade readout, tank level, goal progress, fines. Paint marks are words (GAS, WATER…) on the asphalt in early levels.
> - Palette: muted, grounded world (charcoal asphalt, sodium work lights); only the 811 paint colors and the X-ray glow are saturated.
> - Neighborhoods (one modular building kit, restyled): Outer Sunset (pastel stucco row houses with garages, dune sand, clear morning), Mission (Victorians with bay windows, palms, murals, sunny afternoon), Chinatown (neon, lanterns strung across the street, late night), Financial District (towers incl. Transamerica-like pyramid silhouette, rainy night), Dogpatch (warehouses, cranes, dusk), Russian/Nob Hill (steep street, cable car tracks + slot, brick-circle cistern, dawn rain). Each level must look very different.
> - Weather: rain = hard mode (prototype rules: heavier spoil, sloppier bucket, flooding hides the floor, hydrovac pumps water into its tank, cave-ins); wet reflective asphalt, rain streaks, puddles. Fog = atmosphere only.
> - Audio (WebAudio, procedural ok): diesel idle + hydraulic whine rising with bucket speed, soft "tok" touch, screech scrape, crunch+hiss crack, hydrovac roar/slurp, rain, neighborhood ambience (Muni bell, foghorn, night market).
>
> ## Content
> Levels exactly as the prototype's LEVELS3 (Dig to grade · Feel for it · Pothole then dig · Trust nothing · Night Shift endless), each with its neighborhood/lighting, intro card with NEW tool badges, 🔒 locked tools, star rating results card, then the X-ray reveal. Journal panel with all CARDS (true stories + source links). Rain hard-mode toggle per level.
>
> ## Phases (the client approved all three; continue automatically)
> - **Phase 0, playable slice:** Mission level, excavator rig + bucket physics + 2.5D trench + dump truck, 3 pipe types, speed gauge + grade readout, Tab X-ray after the shift. Write `SLICE_READY.md` + progress note when playable, then continue.
> - **Phase 1, full game:** all levels + Night Shift, hydrovac, radar, procedural streets, 6 neighborhood looks, lighting presets, rain hard mode, journal, audio, menus, mobile-tolerable controls.
> - **Phase 2, polish + trailer:** QA/perf (target 60 fps on a laptop GPU), title screen, and a 12–15 s **split-screen hero trailer** (ref ut-06): top half the FiDi street at night (cars, cable car, steaming manhole), bottom half the same street X-rayed with everything glowing down to the Gold Rush hull; then a crew digs and both halves react. Render it at 1920×1080 (4K if cheap) by capturing the Three.js scene on a cloud GPU machine (or Blender there) ⟦edit: GPU provider name removed⟧. Write `TRAILER_READY.md`.
>
> ## GPU rules (trailer only)
> ⟦edit: cloud GPU lease command, credit cap and spending rules removed. In short, one rented GPU machine at a time, smoke-test one frame first, release it when done.⟧
>
> ⟦edit: cost-rules section removed (spending checkpoint, per-scene spending split, our cost-tracking script). It also capped Astra at 2 parallel subagents.⟧
>
> ## Working method
> After each milestone, write `progress/NN-<scene>.md` (numbering from 01) with 2–3 screenshots (progress/NN-*.jpg) and one paragraph on what changed and what's next. I post these to the client. Follow ./AGENTS.md. When everything is done write `READY.md`: how to run it, test results, known issues, camera presets, v2 ideas.
>
> ## Priorities if time runs short
> 1. Phase 0 slice feel + X-ray reveal matching ut-02.
> 2. All levels + Night Shift + hydrovac/radar + 4 distinct neighborhoods + rain hard mode.
> 3. Journal, audio, the remaining 2 neighborhoods.
> 4. Trailer, then polish.

---

## Turn 2: v2, a real 3D excavator (Dec 21)
v1 shipped the same day with a 2.5D dig, a 2D cross-section extruded across the trench. Jared liked the look but not the digging, so v2 rebuilt the core.

> # UNDER THE STREET v2: THE PILOT SEAT (Astra brief)
>
> v1 shipped (web/index.html, READY.md: read both first). The client played it: the visuals are beautiful, but the 2D-plane digging is the wrong core. **v2 replaces the dig core with a real 3D excavator the player learns to pilot.** Everything else in v1 (six neighborhoods + lighting, city art, X-ray reveal, journal, audio, menus, Night Shift, rain hard mode, trailer pipeline) stays and gets re-wired to the new machine.
>
> Read, in order: `refs/DECISIONS-v2.md` (binding; supersedes v1 where it conflicts), `refs/DECISIONS.md` (v1 decisions still in force), and `refs/pilot/` (a working Three.js prototype the client approved as the direction ⟦edit: local serve command removed⟧). Reuse its mechanics and tuning as the starting point: ISO mapping, joint-rate control with hydraulic lag, ramped keyboard axes with Shift = fine, 10 cm heightfield digging, bucket load kept or spilled based on the bucket's absolute angle, dumping into the truck by actually swinging over it, contact speed measured at the teeth (touch < 1.6 ft/s, scrape < 3.6, crack above), the live two-stick diagram, joint-space lesson rings. Work in Persistent mode for at least 5 hours and at most 12.
>
> ## Who it's for (design everything around this)
> **A Mac laptop: keyboard + trackpad only.** No gamepad, no mouse. Gameplay must be 100% keyboard and must *feel* great on keys (eased ramps so a tap is a nudge and a hold builds speed; Shift = fine control; no key combos that are awkward on a MacBook keyboard; nothing needs right-click or scroll wheel). Gamepad (analog) and on-screen touch sticks remain supported as secondary inputs.
>
> ## Two control modes (both complete; the client will compare them)
> - **Pro** (default): real ISO excavator controls. Left hand: **A/D swing, W/S stick out/in**. Right hand: **I/K boom down/up, J/L curl in/dump** (arrow keys mirror IJKL). **P** toggles SAE (swaps boom and stick). This is the skill game: blending 2–3 functions into one smooth arc.
> - **Junior**: you steer the *bucket teeth*, and the machine coordinates the joints by IK. Arrows or WASD: ←/→ swings the teeth around the machine, ↑/↓ moves them out/in, and one pair raises/lowers them (pick the most natural layout and test it). **Space** = scoop (curl in), **E** = dump. The bucket auto-levels, and contact thresholds are more forgiving. Same levels and stakes, scaled for ages ~6–10 and casual players.
> - Choose the mode on the title screen (big, two cards), and switch any time with **Tab-free** key **M** (Tab stays X-ray). The current mode is always shown on the HUD.
>
> ## Key shortcuts live in the UI (client requirement)
> - Show keycaps next to the thing they move: in-world or HUD arrows on the boom, stick, bucket and swing arc, each labelled with its key ([K] boom up, [I] boom down, [A]/[D] swing…). A bottom-center **live keyboard diagram** shows the two hand clusters as real keycaps that light up while pressed, labelled with what they do in the current mode/pattern.
> - Contextual prompt: always show the *next* key that helps ("Hold [J] to curl, so the dirt stays in"). Hints fade per function once the player has used it correctly a few times, and come back on hesitation (~4 s idle in a task) or a mistake.
> - Every global shortcut (C camera, M mode, P pattern, Tab X-ray, R restart/new street, J journal → move the journal key so it doesn't clash with curl, H help) appears as a keycap in a small corner strip. Players should never have to remember something they read once.
>
> ## Level 1 teaches by doing (client requirement)
> No instruction wall. The game starts and within ~3 seconds you're in the cab with one keycap on screen: **"Hold [K]: raise the boom."** The world reacts (whine rises, arm lifts, a ring lights up). Each new function is introduced exactly when a concrete mini-task needs it: ring → swing to a cone → stick out to a flag → curl to keep the dirt. They combine progressively (one function, then two, then three). **Level 1 ends with your first full bucket of dirt in the truck.** At most ~8 words of on-screen text at a time. Junior mode gets an equally short version of its own. A naive player following only on-screen prompts must finish L1 in under ~4 minutes.
>
> ## The machine and the dirt (full 3D, replaces v1's 2D grid)
> - 4-joint hydraulic rig (swing, boom, stick, bucket) with joint limits, rate control and lag. Mini-excavator scale and proportions. Clean IK for Junior mode.
> - Heightfield trench (≤10 cm cells; local chunk per job), with dirt-wall shading, a broken asphalt lip, cosmetic loose clods/particles, spoil piles where you dump, and truck loading by swinging over the bed. Rain: water pooling in the trench, cave-ins (wall cells slump back in, visibly).
> - Utilities are 3D cylinders and duct banks crossing the trench. Teeth and bucket collide with them, and **contact speed at the teeth** drives touch/scrape/crack (keep the v1 gauge with peak-hold). Pipes are packed in soil until exposed.
> - Camera: **cab view default** (operator's eye, pillars, you can see the bucket; slight automatic look-down when the teeth go below grade), **C** = outside chase view that auto-frames the bucket and trench (trackpad drag to orbit is optional, never required), **V** = hold to peek into the trench.
> - Audio: hydraulic whine and engine load tied to joint speeds; the clunk of hitting joint limits; dirt pour into the truck.
>
> ## Level arc (re-use v1 neighborhoods, lighting, random streets, journal)
> 1. **Meet the machine:** Outer Sunset, clear morning. Taught as you go; ends with the first load in the truck.
> 2. **Feel for it:** Mission. Find the gas line by touch.
> 3. **Dig to grade:** the pro technique (boom down while pulling the stick in keeps the bucket level). Grade readout; 3★ needs ≥95% of the box at grade.
> 4. **Pothole, then dig:** Chinatown night, + hydrovac.
> 5. **Trust nothing:** FiDi rainy night, + radar, bad paint, an unmarked line.
> 6. **Night Shift:** endless. Truly random staging (truck/hydrovac side, offset and angle) as well as random utilities.
> - **Excavator Rodeo** (unlocks after L2): 3 timed challenges with medals: dunk a basketball into a hoop, stack 3 tires on a post, knock one bowling pin off a post without touching the others.
> - Fix these v1 open items along the way: cave-ins cost a star; grade accuracy counts uncut area as well as overdig; staging is truly random.
>
> ## Milestones (keep going between them; don't stop to ask)
> - **M1 → write `PILOT_READY.md`:** L1 + Free dig in the real game shell (Sunset), both modes playable keyboard-only with live keycaps. Include the measured time for the scripted naive player to finish L1 in each mode.
> - **M2:** all levels migrated to the 3D machine + Rodeo.
> - **M3 → write `READY_V2.md`:** polish, perf, full test pass, known issues.
> Tests (tests/autopilot): keyboard-only scripts finish L1 in both modes and every level; a naive-player script that only presses the key currently shown on screen finishes L1; contact-speed tests (feathered = touch, fast = crack); dumping into the truck; no console errors. Target 60 fps on a MacBook Air-class integrated GPU (keep draw calls and shadow cost modest; check with swiftshader for correctness only).
>
> ## Client steers
> The client's producer may drop steer files into `steer/` while you work. Check that folder at every milestone and at least every 30 minutes. Apply what's there (it's the client's direction), then move each file to `steer/done/` with a one-line note on what you changed.
>
> ## Working method ⟦edit: cost rules removed⟧
> - After each milestone write `progress/NN-<scene>.md` (continue the numbering) with 2–3 screenshots. **Show keyboard-only gameplay from the cab with the keycap UI visible.**
> - ⟦edit: spending checkpoint and cost-tracking script removed⟧
> - At most 2 subagents, names start with the scene id. ⟦edit: cost-report instruction removed⟧
> - Follow ./AGENTS.md. ⟦edit: shared-host browser rules removed⟧

---

## Turn 3: steer 55, laptop first, finish Junior (Dec 22)
> # Steer 55: Mac laptop first. Freeze phone layouts, finish Junior
>
> Client target (DECISIONS-v2 #2): a Mac laptop, keyboard + trackpad. Touch and gamepad are secondary.
>
> 1. Stop phone and small-screen layout work now (390/568/667/844 px, coarse-pointer media queries). Keep what already exists. Run layout QA only at MacBook sizes: 1280x800, 1440x900, 1512x982, 1728x1117.
> 2. On a keyboard/trackpad device, hide the on-screen touch sticks (the Out/In/Left/Right and Down/Up/Curl/Tip discs in the bottom corners). Show them only after a real touch event. The bottom keycap panel already covers this. The current 1120-wide shots draw both.
> 3. ⟦edit: spending figure removed⟧ Before more QA, HUD or polish work, confirm that Junior point-the-teeth mode is complete in every level and in all 3 Rodeo events. Its keycap prompts must be on screen the whole time, ≤8 words. Add autopilot tests that finish every level and Rodeo event in Junior. Put the proof in the next progress note (one shot per level in Junior).
> 4. Then return to the dig and level content. No new features.

---

## Turn 4: steer 56, Pro parity proof (Dec 22)
> # 56 · Pro parity proof (stated requirement: Pro ISO AND Junior both complete)
>
> Note 55 proves Junior well (6 jobs + 3 Rodeo, keycap prompts <=8 words, sticks hidden). Do the same for Pro before any new polish:
> 1. Run the same offline keyboard replay in **Pro ISO** mode on all 6 jobs + all 3 Rodeo events at 1280x800 and 1440x900. Keyboard only: no mouse, no gamepad, no touch.
> 2. Check that the keycap panel and prompt in Pro show the exact ISO keys for each lever at every prompt change. Same <=8-word rule.
> 3. Show contact speed in both modes: at least one deliberate touch, scrape and crack per mode, with the gauge and audio responding. The Junior replay had 0 scrapes/cracks, so that tier is unproven.
> 4. Confirm both modes dig the 3D heightfield (no 2D fallback path). Add a test that fails if the 2D dig is ever used.
> Publish one short progress note with 2–3 Pro frames. No new features or phone/touch work.

---

## Turn 5: steer 57, one boom mapping (Dec 22)
Jared answered an open question about the boom keys, which were inverted between Pro and Junior. The steer reached Astra in the finish-up session after the v2 run was cut off.

> # Steer 57 (client decision): I = up in BOTH modes
> The client wants one consistent mapping. In **Pro** (ISO and SAE), change the boom keys so **I / ↑ = boom UP** and **K / ↓ = boom DOWN** (in SAE, where the right stick drives the stick joint, keep the stick on I/K but the boom on W/S must also follow up = W). Junior already has I = up; leave it.
> - Update every keycap label, the live key panel, the lesson prompts (e.g. L1 "Hold K: raise the boom" must become "Hold I: raise the boom"), help (H), PILOT_READY/READY_V2 key maps, and the autopilot/naive-player test scripts.
> - Rename nothing else; no other control changes.
> - Apply this BEFORE writing READY_V2.md, then re-run the full suite and the keyboard-only campaign in both modes. Mention it in READY_V2.md.

---

## Turn 6: the trailer brief (Dec 22, shared by the series)
Under the Street already had a 14-second split-screen trailer from v1's phase 2, but it showed the old 2D-dig build. This session first finished v2's leftover release checks (Step 0), then recorded a new 40-second trailer on the v2 build.

> Your gameplay run has ended. The client wants a video trailer for every game in the How the Bay Works series (howthebayworks.com). The trailer comes *after* gameplay, never instead of it.
> 
> ## Step 0: is gameplay actually done?
> Check your brief, latest steer and STATUS/READY files. If your run was cut off before your gameplay deadline with gameplay work still unfinished, finish that first: ship and snapshot the gameplay build, then come back here. Don't touch gameplay code for the trailer except to fix a real blocker bug (and re-run your QA if you do).
> 
> ## Step 1: does a current trailer already exist?
> If this project already has a trailer recorded from the **final** gameplay build (same visuals and mechanics as what ships), verify it plays, write or refresh TRAILER_READY.md and stop. If the existing trailer comes from an older build whose visuals or mechanics have changed meaningfully, re-record it on the final build, reusing your existing edit, cameras and pipeline where you can.
> 
> ## Deliverables (in `trailer/` at the project root)
> - `<slug>-trailer-1080p.mp4`: 30–60 s, 1920×1080, 30 or 60 fps, H.264 High + AAC stereo 48 kHz, about −16 LUFS integrated, `+faststart`.
> - `<slug>-trailer-clean.mp4`: the same cut without end card or title overlays. It goes into the series promo reel.
> - `poster.jpg`: one strong 1920×1080 frame.
> - `TRAILER_READY.md` at the project root: links to the files, runtime, shot list, how it was recorded and the cost.
> - A 4K master is optional. Make one only if it's cheap.
> 
> ## Creative rules
> - Use real in-engine footage from the shipped build only: no faked gameplay, no video-gen upscaling. Scripted or replayed inputs and cinematic cameras are fine.
> - Within the first 3 seconds, show the core verb (what the player physically does) and why it's hard.
> - Keep text minimal and classy. Use one or two short captions at most, in the game's own lettering. End card: the game title plus **howthebayworks.com**.
> - Sound: use the game's own sound design. If you add music, it must be classic, warm and grounded in SF history (brass, trad jazz, ragtime, period orchestral). The client dislikes modern, generic or "cheap promo" music, so no EDM or stock corporate tracks.
> - Show the real Bay Area landmarks your game already contains.
> 
> ## Compute
> ⟦edit: private GPU render box, SSH and locking instructions removed. In short, record captures on a machine with a real GPU and check proof frames before any full render.⟧
> 
> ## Done
> Finish with TRAILER_READY.md written and a short summary as your final message.

---

## Turn 7: v2.1, advisor and flow fixes (Dec 22)
> # UNDER THE STREET v2.1: advisor + flow fixes (Astra brief)
>
> The client played v2 (web/index.html, READY_V2.md) and loves it: "way more fun, 3D was right." Read refs/DECISIONS-v2.md, including the new **#11: a constant helpful advisor** (the key legend + live next-step prompt are core, always on, never trimmed). A separate run is prototyping particle physics for digging in a separate project ⟦edit: folder path removed⟧. **Don't touch the dig physics or the collision core here**; it will be integrated later.
>
> ## Fix these (client feedback, verbatim intent)
> 1. **A shift ends with the last load in the truck.** Shift 3 ended mid-dig the moment the box counted as cleared. Players expect to lift and dump the last bucket. When the box is done, the advisor says something like "Box is dug. Dump this load to finish." and the shift completes when the bucket is empty over the bed (or immediately if it's already empty). This applies to every dig job.
> 2. **Hydrovac wording.** "Hold Space to lift loose soil" makes people think someone will come by with a shovel. Make every hydrovac prompt describe what actually happens: the wand blasts the soil with water and the hose vacuums the slurry ("Hold Space: blast and vacuum the soil"). ≤8 words.
> 3. **Tell the player when potholing is done.** In level 4 the client had to work out on his own that the hydrovac part was finished. When every target line in the pothole is exposed, the advisor says so and gives the exact next key ("Gas line found. Press 1 for the excavator."), with a visual cue on the pipe.
> 4. **The advisor plans coarse to fine, like a human operator.** Today it walks a fixed order and sometimes asks for fine corrections before the bucket is anywhere near the target. Example: after swinging back over the street, it should tell you to pull the stick in (S) first, because until you do, the camera can't see what you're doing. Rebuild the advisor's choice as: find the joint with the largest error toward the current goal (swing heading → reach/stick → boom height → bucket curl), prompt that first, and move to finer corrections only once the coarse ones are inside a tolerance. Recompute continuously, so the prompt always matches what a good operator would do next from the current pose. It must work in Pro and Junior.
> 5. Also fix the known 1280×800 issue: the key panel clips the bottom of the gold lesson ring.
>
> ## Tests (must pass before READY_V2_1.md)
> Full existing suite + the keyboard-only campaigns in both modes at 1280×800 and 1440×900 (on the GPU machine). Add tests: a shift doesn't complete until the last load is dumped; the potholing-done prompt fires; for 20 random starting poses in each mode, the advisor's first prompt targets the joint with the largest error; every prompt ≤8 words. 0 page/console errors.
>
> ## GPU machine for browser testing (use it, don't queue)
> ⟦edit: GPU provider lease command, credit cap and sync instructions removed. In short, last run lost hours waiting for the shared local headless browser, so lease one cloud GPU machine, do all browser testing on it with real GPU flags, and release it when done.⟧
>
> ## Milestones
> Write progress/NN-advisor.md (continue the numbering) with 2 screenshots that show the new prompts, then **READY_V2_1.md** (what changed, test results, known issues). Aim to finish in ≤3 hours. The client cares about time more than cost: use up to 4 parallel subagents (names start with the scene id), don't polish beyond the list.
>
> ## Client steers
> Check steer/ every 30 minutes and at milestones. Apply, then move each file to steer/done/ with a note.
>
> ⟦edit: cost-tracking section removed (our scene-tracking script and the running spend total)⟧

---

The game has had later updates since v2.1 (a phone version and further gameplay work). Their prompts are not included here because this repository is the v2.1 build.
