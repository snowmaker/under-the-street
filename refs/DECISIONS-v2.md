# Under the Street v2: binding client decisions (supersede v1 where they conflict)
1. The core is now a real 3D excavator you pilot (4 hydraulic joints: swing, boom, stick, bucket). v1's 2D-plane digging is dropped entirely.
2. Target player: **Mac laptop, keyboard + trackpad only**. No gamepad, joystick or mouse assumed. Gameplay must be fully keyboard-driven and feel great on keys. Gamepad + on-screen touch sticks stay supported as secondary.
3. Two control modes, both complete and switchable at any time: **Pro** (real ISO twin-stick mapping, SAE toggle) and **Junior** (point-the-teeth assist: the machine coordinates the joints via IK). The client will try both and give feedback.
4. **Key shortcuts must be visible in the UI**, especially early: keycaps next to what they move, a live keyboard/stick diagram that lights up pressed keys, contextual "next key" prompts. Players should never have to remember something they only read once.
5. **Level 1 teaches the controls as you go.** No instruction wall: the player is in the cab within seconds, and each function is introduced exactly when a small task needs it. Max ~8 words of on-screen text at a time during the tutorial.
6. Camera: cab view default + C for outside view (+ slight automatic look-down below grade).
7. Dirt: heightfield (≤10 cm cells) + cosmetic loose clods. ISO default.
8. Add **Excavator Rodeo** (3 challenges: basketball dunk, tire stack, single bowling pin).
9. Keep the v1 decisions about neighborhoods + lighting per level, rain = hard mode, fog = atmosphere only, random streets, journal, Tab X-ray, Night Shift, soft strikes + stars.

10. Boom keys: I / ↑ = UP and K / ↓ = DOWN in BOTH Pro and Junior (client decision 2026-12-22; overrides real ISO stick direction).

11. Core principle (client, 2026-12-22): a constant helpful advisor. The live key legend + real-time next-step prompt stay on screen and always tell the player what to do next. Never remove it to "clean up" the HUD.
