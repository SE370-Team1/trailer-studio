# Trailer 01: local capture place

Use the **v3** RBXL for the capture. It is a local copy of the real Windfall build at `254c552d1`, not a rehearsal or a published place. Play the encounter yourself. Start at MainDock, equip the Claymore from slot 1, and cross to DockPack.

The capture renderer uses the team's active Attack/Pose gameplay clock. The two older files targeted the legacy Draw module and are not capture candidates. For the local R6 player only, it blends selected poses from Soul Sword (Greatsword for Claymore, Rapier for Sword), MMA (unarmed strikes and a hit reaction), and Ultimate R6 Movement System (a combat movement transition). The monsters, combat logic, damage, hitboxes, map, and files on the game branch are unchanged. Source hit markers on the sword clips are matched to the original move's active window. Visual contact and trail placement still need review in Studio.

### Clear the in-world labels

In the capture copy, set the **Boolean** Workspace attribute `Trailer01HideBillboards` to true, or run `workspace:SetAttribute("Trailer01HideBillboards", true)` in the Command Bar. The setting is opt-in and hides only AttackPhase and InfoBar. Set it to false to restore them.

When a mapped pose runs, Studio Output reports `[Trailer 01 v3]` with the original move, selected pack clip, count of render joints, and measured arm pose change. The local render clone also records the last verified pose in `Trailer01LastSample`; it does not write anything to the server character. The file, Luau syntax, Windfall map, and 14 source pose sets were checked offline. Those checks are not a recorded playthrough.

This file contains local samples of licensed animations. Use for local footage capture; do not publish or distribute the RBXL or the original animation data.

### Repeatable solo capture (v4)

The separate **v4 Auto Take** file uses the same v3 pack poses in the live-game map. Open it in Studio and press Play solo. It runs `tester-loop Combat` through the native command system after loading clears, confirms DockPack, and enters the game's cinematic mode. Start recording at the Output line `CAPTURE_READY`; it leads ten native short Claymore taps by 12 seconds. The Output records the player and nearby monsters' real health, and reports before and after each tap. Restart Play for a new take. Setting Workspace's Boolean `Trailer01AutoRun` to false disables the driver. Use v3 for manual play without the automatic take.

The v4 driver passed offline compile and place-integrity checks. The automated encounter and camera composition still need in-Studio review.
