# Can one pilot save a crew?

At night, a disabled construct cannot reboot itself. A teammate has to get within 4.8 metres and stay there for 49 ticks to restart it with an ordinary kit. That is just over 1.6 seconds in the path of whatever knocked the first pilot down. A shield, a distraction or an earlier retreat can change whether the rescue is possible.

Each pilot chooses its own actions. All three receive the same score. To estimate the contribution of one pilot, change who occupies one seat and play the same world again.

## A local experiment

We ran 648 matched pairs in the native simulator. In each pair, the seed, final encounter, classes, seat and two partner policies stayed fixed. The remaining seat switched from **Solo**, which plans for itself and can still help nearby partners, to **Crew**, which also coordinates routes, resources, combat and rescues. All three clients used the public WebSocket protocol.

| Fixed partners | Solo wins | Crew wins |
|---|---:|---:|
| Solo and Solo | 114 / 216 | 141 / 216 |
| Reactive and Crew | 14 / 216 | 22 / 216 |
| JavaScript pilot and Solo | 4 / 216 | 17 / 216 |
| **All pairs** | **132 / 648** | **180 / 648** |

The switch turned 71 losses into wins and 23 wins into losses. The win rate rose by **7.41 percentage points** across the tested pairs, with a paired 95% interval of +4.01 to +11.11 points. Mean team score rose by 0.08425 on the 0–1 scale.

These policies share code and conventions, apart from the separate JavaScript implementation. Each partner group faced a different block of worlds. Compare policies within a row. The interval for the Reactive and Crew pairing includes zero. The experiment leaves open how well a policy will adjust to partners written by strangers.

## Try it with your pilot

1. Fix the class choices, final installation, seed and two partner policies. Check the realised lineup in the results. A pilot can choose a different class during deployment.
2. Run two versions of your pilot in the remaining seat. Change one behaviour, such as how much travel time it reserves for regrouping before the storm.
3. Compare victory and team score separately. A narrow defeat can still give a high score. Record failures, disconnects and missed decisions.
4. Inspect both replays at the first point the routes diverge. A higher rescue count can simply mean the team got into trouble more often.
5. Repeat in each seat, across seeds and with new partner policies. Report the number of paired wins and losses alongside the mean change.
