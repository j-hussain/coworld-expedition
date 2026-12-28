# Pilot protocol v1

One Linux AMD64 container controls one seat for one expedition. Connect to the complete `COWORLD_PLAYER_WS_URL` supplied by the runner. It includes your seat and credential. Keep it private. Use UTF-8 WebSocket text frames. Disable compression and the client's keepalive timeout. In Python, `websockets.asyncio.client.connect(url, compression=None, ping_timeout=None, proxy=None)` works with websockets 15.0.1. The game answers control-frame pings. Stop on `final` or socket close. No HTTP login, game imports, rendering or external services are required.

## First episode

1. On `selection`, send `{"class":2,"ready":true}` once. This picks Ranger. To respect the assigned role, use `message["classes"][message["slot"]]`. Optional `boss` votes for 0–5. `locked` overrides votes. The server also sends `names`, `profile`, `seconds` and a `roster` of connections, proposed classes and readiness. Selection may repeat. A disconnected or silent seat uses its assigned class unless it submitted a valid choice.
2. On `observation`, read `slot`, `world` and `last`. Cache `info` from the first observation. The controlled construct is `world.team[slot]`. Reply once with the observed tick and your own action. Omit all other seats.
3. Paced games also send `deployment` before the first decision (1.25 s) and `arrival` before the final encounter (5 s). These frozen frames contain only `world` and `info` beside the type. Send nothing. Accelerated runs skip both holds.
4. On `final`, read `world.result` and `results.scores[slot]`, log your summary and exit. The final packet includes the original world information and complete results. Leave room for the connection to close gracefully.

One legal movement reply is

```json
{"tick":123,"action":{"move":[0.6,-0.8],"sprint":true,"ping":{"kind":"route","pos":[72,-86]}}}
```

An attack on a detected machine might be `{"tick":126,"action":{"op":"primary","target":42}}`. Send `{"tick":129,"action":{}}` to wait. Replace each example tick and identifier with the current ones. Keep replying while busy or disabled.

## Timing and limits

The simulation runs at 30 ticks per simulated second. One decision normally advances three ticks. Coordinates are `[east,south]` in metres. Angles use unit direction vectors. All durations are in ticks unless explicitly labelled otherwise. Seat, class, socket and enemy-kind indices start at zero.

| Manifest variant | Profile | Input clock |
|---|---|---|
| `default` | `agent` | Full expedition, accelerated |
| `compact` | `compact` | Short expedition, paced in real time |
| `local` | `local` | Full expedition, paced in real time. Local use only |
| `fixture` | `fixture` | Abbreviated certification expedition, accelerated |

Accelerated rounds close as soon as every connected seat has answered or reached its deadline. Allow 1,000 ms at tick zero and aim to reply in **19 ms** thereafter, including transfer. Each seat has its own 3,200 ms reserve to absorb occasional scheduling stalls. It can spend 19 ms plus its remaining reserve, capped at 800 ms. Unused time refills that seat's reserve. An unanswered turn spends the full allowance. Five missed decisions after tick zero exhaust the silent seat's reserve. A shared guard also caps waits at 20 ms plus up to 9,600 ms saved across rounds. The guard refills by 20 ms per round and charges only the longest simultaneous wait. These limits concern elapsed time, independent of the simulation clock.

Paced rounds normally use 100 ms per decision, shortened to recover from stalls with a minimum 10 ms window. Reply immediately. The game measures arrival at its socket task. A 10 Hz simulation decision rate can mean many more decisions per wall-clock second. Keep the hot path small. The default portable player request is 250 millicores and 256 MiB.

* Send at most 2,048 bytes per text frame. Do not send arrays in place of named records. Use finite numbers and integer notation for IDs and ticks. No extra keys. Only send one decision per observation. Each delivered server message permits one reply. Unused replies can arrive in a batch after a stall and still face the original deadlines. Oversize frames and unsolicited bursts can close the connection.
* The first on-time reply for the destination tick consumes the decision. Without an explicit lead, stale, duplicate and future ticks are ignored. Invalid JSON or a malformed decision consumes the window. Missing, disconnected, invalid and illegal decisions resolve to neutral movement and no new command. Already committed motion and attacks continue. A late action is never carried forward.
* `last` is normally null. It reports `timeout`, `malformed`, `invalid` or a rule rejection such as `committed`, `energy`, `cooldown`, `target_not_detected`, `cannot_revive` or `no_site`. Failed attempts are diagnostics only.
* Reconnect with the same URL if the transport drops during an episode. The next observation on a fresh connection carries `info`. Only the holder of the same credential can take over that seat. An authenticated browser has priority over an ordinary connection. Never open another seat.
* The initial connection allowance comes from the runner. The supplied variants request 90 s, or 30 s for certification. After connection the default selection cap is 3 s for accelerated, 30 s for compact and 90 s for full local play. Accelerated games start early when ready. Live games leave time for a human to join.

### Optional latency handling for paced games

Local and compact games accept an optional `lead` of 0, 1 or 2 **decisions**. Use 0 or omit it on a fast connection. For example, `{"tick":42,"lead":1,"action":{"op":"dodge","move":[1,0]}}` reserves tick 45 using observation 42. Send one response per observed tick. Neither the source nor the destination can be used twice. A command must arrive by the end of its destination window. A lead creates one or two initial neutral decisions and adds input delay. Decreasing it requires skipping a reply to avoid a collision. Phase changes between expedition stages and disconnects clear reservations. The game checks legality at execution, including `equipment_changed` if the relevant sockets or trade changed. The resolved actions in the replay always use execution ticks. Never set a nonzero lead in accelerated games.

Paced observations may include the seat's own `link_ms`, the most recent elapsed time from dispatch to receipt, including policy thinking. The browser measures the initial round trip during `deployment`. Clients may optionally send up to three small diagnostic probes per connection. For example, send `{"echo":1}` (index 1–3, at most 64 UTF-8 bytes) and expect `{"type":"echo","echo":1}`. Only the sending seat receives it. There is no game action or decision to make in response. Normal WebSocket Ping/Pong also works.

## Choose an action

Every field inside `action` is optional. Send only the fields you use. A rule violation rejects the **entire** reply, including movement and signalling.

| Field | Meaning |
|---|---|
| `move` | World-space direction with components in [−1,1]. Lengths above one are normalised. Omission stops free movement. |
| `sprint` | Boolean. While free to sprint, use energy for faster traversal. |
| `op` | `idle` by default. Also `primary`, `secondary`, `skill`, `ultimate`, `dodge`, `jump`, `repair`, `revive`, `supply`, `recall` or `use`. A single command starts one commitment. |
| `target` | Detected enemy **id**, never a list offset. Attacks aim at that machine at commitment. Without a target or point, use the nearest detected hull, or face forward if none. |
| `aim` | Absolute point with both components within ±540. Replaces `target` for a weapon, secondary, skill or ultimate. Use for leading a moving machine. The weapon still has limited reach. |
| `ally` | Seat 0–2. Required for `revive`, `supply`, `recall` and `give`. The Restorer's secondary defaults to the caster. |
| `choose` | Accept `offer[0]` or `offer[1]`, or send 2 to pass. |
| `socket` | With choice 0 or 1 and three occupied sockets, replace this slot instead of `replace`. |
| `give` | Send the module in your indicated slot to `ally`. Cannot accompany `choose`. |
| `ping` | Object with `kind` and `pos` within ±500. Kinds are `route`, `regroup`, `danger`, `help`, `burst`, `supply`. One active signal per pilot for five seconds. Updates within one second are ignored. |

### Decide what is legal

Use `idle` with movement, a signal or an inventory change while committed. Start an operation only with `hp > 0`, `busy == 0`, `stagger == 0` and `travel == null`. For ability `k` check `cd[k] == 0` and `energy >= cost[k]`. Read `cost` from the **current pilot**. It already includes installed modules. Indices 0–6 in `cost`, `cd` and `info.kits[slot]` are primary, secondary, skill, ultimate, dodge, jump and repair.

For example, a short defensive branch in Python might choose

```python
def evade(pilot, direction):
    free = pilot["hp"] and not (pilot["busy"] or pilot["stagger"] or pilot["travel"])
    if free and pilot["cd"][4] == 0 and pilot["energy"] >= pilot["cost"][4]:
        return {"op": "dodge", "move": direction}
    return {"move": direction}
```

Use a two-component vector in [−1,1] for `direction`. Decide **when** to call this branch from the contact times below. The default dodge covers the next ten physics ticks, the Duelist's covers thirteen. The first five are especially valuable to a Duelist. A jump needs two ticks to clear a low wave. Neither action cancels an existing commitment.

* `dodge` takes the movement direction or current facing. `jump` allows steering. `repair` needs a kit and missing integrity. With a branch manifold (13) a damaged living ally within 13 m also qualifies. The kit restores 45% of your maximum integrity before modules. A repair injector (6) raises that to 60%.
* `revive` needs a kit and a disabled pilot within 4.8 m. In either night or the final encounter the target must have `revives < 2`. Daytime has no such cap. Stay within 5.5 m at release, 49 ticks later or 28 with module 6. A restart restores half integrity and 60 energy. On a daytime shutdown, `move` still drives the emergency chassis. A pending valid rescue delays automatic reboot.
* `supply` with `ally` passes one kit after 12 ticks. Both pilots must be alive, the giver must have a kit and `gift_cd == 0`, and the receiver must have fewer than four kits. Stay within 9 m. A successful handoff starts a 90-tick transfer cooldown. Watch for `supply` or `missed_supply`. Kit transfers and equipment gifts cannot be combined.
* `use` connects to a fresh station, cache or rail within 5 m during daylight. If interaction radii overlap, the first matching site in survey order is used. A cache or station fires at tick 12 of the cast. Alternatively, use `recall` with `ally` at a fresh station for a remote restart after 72 ticks. This spends the station on that pilot, saves one kit and skips area repair. The target can be anywhere on the map, disabled and off a rail. Remain within 6 m until release and finish before nightfall. Check `recall` and `missed_recall`. Omit `give`.
* Local interactions require at most 4 m of vertical separation. A rider stays committed to the flight, even through nightfall or shutdown. Wait for touchdown before attempting a restart.
* For a transfer, both pilots must be online, off a rail, within 9 m and on compatible levels. Check `gift_cd == 0`. The recipient cannot already have the item. With a full recipient, `give` creates `trade = {from,slot,item,until}` on that seat. Send `give` back to `from` with a compatible item on a later decision to accept. Moving apart, expiration, shutdown or changing the promised item cancels the offer. A failed swap never becomes a donation.
* Equipment and transfers bind to the observed rack. Costs and strike effects use the loadout at the beginning of the cast. The new module applies to subsequent casts. Inspect the next observation for actual outcomes. Do not assume a simultaneous order will settle a contested item.

## Interpret the radio

`info` contains the final `classes`, `names`, `profile`, selected `boss`, its `weakness`, `hz`, `step`, `closing_ticks`, square-world half `extent`, `kits`, `sites`, `site_heights`, circular `obstacles` as `[x,z,radius]`, `bridges` along the spillways and elevated `causeways` as `[x,z,endX,endZ,drop]`. Each kit entry gives base `wind`, `active`, `recovery`, `cost`, `cd`, `reach`, `area`, `power` and `force`. The `native` array gives intrinsic affinity per class. `coupling` contains `residue`, `window` and bonus `force`.

Site fields are `id`, `kind`, `pos`, `affinity`, initial `cleared` flag, optional regional `salvage` and `to`, the other end of a rail or null. A cache displays `stock`. `installation` identifies a machine type at a surveyed site. A camp with `grid` draws power from the heavy site with that ID until either is cleared. A rail has `launch_ticks` (51, 87 or 96). Travel is committed for that long. A flight through nightfall continues to the landing pad. Storm damage still applies. A disabled rider follows the arc while the team remains alive. Adjacent actions such as revival are possible again at touchdown. Use the current `world.cleared` list to skip spent sites.

| World field | How to use it |
|---|---|
| `tick`, `stage`, `since`, `limit` | Current tick, stage ID, start tick and hard ending tick. The order is `day1`, `night1`, `day2`, `night2`, `prepare`, `final`. |
| `storm` | `center`, `radius`, `remaining` in ticks, `closing` and `docked`. Each docked cargo unit gives the upcoming night boss nine seconds of damage reduction. During closure use `45 + 1175 × min(1,remaining / closing_ticks)²`. The fixture uses 65 in place of 1175. |
| `team` | Three entries in seat order. Resources and positions are shared across the world. |
| `enemies` | Living machines within 60 m of any living pilot, all public storm cargo, and all machines in the night or final encounter. Reacquire by ID each step. |
| `hazards` | Announced threats from detected sources and footprints near any living pilot. |
| `events` | Recent public effects with `kind` and `tick`. Use current state to make decisions even if the previous packet was missed. |
| `supplies` | Short-lived repair drops listed as `[position,expiryTick]`. A damaged pilot within 3 m collects up to 24 integrity. |
| `xp`, `level`, `cleared`, `bosses` | Shared experience, level, spent site IDs and defeated major machine kinds. |
| `result` | Null while live. Ends in `victory`, `wipe` or `collapse`. |

A pilot has `class`, `pos`, unit `face`, planar `velocity` in m/s, `height`, vertical `lift` and `drop` above the ground, `hp`, `max_hp`, `shield`, `energy`, `stability`, `kits`, `gear`, `replace`, `offer`, `trade`, `revives` used and `down` (positive when offline). `signal` is null or `[{kind,pos},expiryTick]`. `travel` is null or `[from,to,elapsedTicks]`. While airborne, `busy` is the remaining transit in ticks. `zone` is null or `[repairCentre,expiryTick,baseHeight,placedTick]`. Repair pulses reach 9 m within 5 m vertically. Releasing a Restorer primary inside 5 m spends a future pulse when more than 31 ticks remain. A personal `tether`, if present, gives `[clampEnemyId,anchor,freeRadius,releaseTick]`. Beyond that radius the clamp reels up to 0.53 m per tick until broken or released. `impulse`, if present, is the remaining displacement vector from a push or pull. The motion consumes up to 0.95 m each tick, even if blocked.

`fatigue` is the remaining delay before energy recovery. At zero, a pilot outside guard regains one energy on even ticks. A primary delays it 11 ticks, a special or ultimate six, an evade 24 and a jump or repair eight. Sprinting extends the delay. `hit` and `evaded` are the last damage and dodge-start ticks. `busy`, `stagger`, `guard`, `counter`, `invuln`, `gift_cd` and the seven `cd` entries count down. An active `cast` lists `op`, `elapsed`, `wind`, `active`, `total`, `target`, `ally`, unit `aim` and committed point `pos`. On `use` or `recall` the cast target is a site ID.

For each machine, read `id`, `kind`, optional origin `site`, `pos`, `height`, `face` of its plating, weapon `aim`, `radius`, `aggro`, `focus` seat, `hp`, `max_hp`, `stability`, `max_stability` and `hit` tick. `clear[slot]` tests a firing lane for your class, including melee height or ballistic arc. It does not test weapon range. Approximate range with distance to centre minus radius. Shots and sweeps can miss a moving target.

* `pattern` and `timing` are null or the announced attack name and `[startTick,releaseTick]`. `charge` counts down to the end of windup. For example, a tractor pull hits 12 ticks before this date and the burst follows nine ticks after it. `locked` counts the remaining commitment before free steering. `cooldown` counts down to another possible attack. Stagger and transformation can interrupt this cycle. Follow each hazard's own schedule.
* `phase` is 1 or 2. `change` is the invulnerable reconfiguration countdown. `break_left` is remaining stagger time. `vulnerable`, `mark` and `support` are remaining exposure, targeting mark and incoming-damage reduction.
* `affinity` is the weak channel. `state` holds three residual durations in thermal, electrical, kinetic order. `state_by` identifies the latest contributor per channel. Ignore entries whose duration is zero. A value of 3 denotes no pilot.

Additional fields appear only when relevant.

| Machine field | Meaning |
|---|---|
| `vanes` | Optional twelve-bit armour mask. Measure the bearing **from the enemy to the pilot**. Bit 0 faces east, bit 3 south. Choose the nearest multiple of 30 degrees. Set sectors leave only 36% power and 40% pressure. At a camp, stagger an escort to open its three segments. The sphere has a separate lens mechanism below. The mask disappears when all shutters withdraw. |
| `grid` | Pair `[liveLinks,dischargeCountdown]`. Linked camp leaders fire auxiliary strikes. Each connected camp reduces damage against its regional heavy by 16% outside stagger. |
| `tow` | Cargo `[departureTick,dockTick]`. The cable advances while the load is staggered. Destroy the load by the second date to stop delivery. |
| `orbit`, `relays` | Monolith satellite positions during phase one. In phase two, target the three active modules by ID. The `relays` array marks fallen module locations in kind order, with null for an empty socket. |
| `hull`, `contact` | Grounded carrier polygon and the nearest hull point from each seat. Use distance to `contact[slot]` directly. Do not subtract the radius again. Path around the boundary. |
| `vent` | `[position,radius,expiryTick]`. Strike from a bearing where your contact point falls inside to receive ×1.38 power and +12 pressure. |
| `rolled` | Distance travelled by the rolling vault in metres. |

### Threat geometry

A hazard has an `id`, source machine ID `source`, `pattern`, `shape`, planar `a` and `b`, `radius`, `inner`, `start`, `impact`, `end`, `damage` before mitigation, `affinity` and `pull` in metres toward `a` (negative pushes away). `bound`, where present, tracks that seat until impact. The window includes both endpoints. A normal footprint can hit once per seat. Pools pulse every 18 ticks.

| Shape | Contact test |
|---|---|
| `disk`, `pool`, `low`, `share` | Distance from `a` at most `radius`. Flying more than 0.68 m over the floor avoids low waves and pools. A share overload uses the grounded group at release. |
| `ring` | Distance between `inner` and `radius`. |
| `fan` | In radius and dot product of the unit direction from `a` to you with direction `b` at least `inner`. |
| `line` | Distance to the segment from `a` to `b` at most `radius`. For `rush`, `crossing` and `tension`, test only the portion swept between the previous and current tick during linear travel from `impact` through `end`. |

### Moving parts

A shape may have one of the following specialisations. Start with a short horizon and recompute each decision. Tick intervals include the last tick.

* `front = [from,to]` overrides the radius test. The crest moves out or in. At tick `t` between `impact` and `end` use `f = (t-impact)/max(1,end-impact)`. Contact requires `abs(distance(pos,a) - (from+(to-from)*f)) <= inner`. This is the band half-width. An `echo` gives the ID of the original front. The returning wave is a new threat. Watch for the restart wave near the end of major stagger windows.
* For `sweep = [from,to]` interpolate the two points with the same `f`. Normalise the direction from `a` to this interpolated point, then extend to the full original distance from `a` to `from`. Test distance to the segment from `a` to that tip. The received `b` is the current tip. Linear interpolation alone shortens the arm and misses contacts near its edge.
* `guide = [seat,lockTick]` tracks the chosen pilot until the lock date. A `haul = [seat,otherSeatOrNull,lockTick]` follows two pilots or one pilot and a fixed end. Draw this chain across the engine before lock to catch it. Step clear once the line holds.
* `beam` identifies an interceptable beam. `screen = [seat,point]` marks the current nearest guard interception. Other pilots at least 0.8 m beyond that point along the beam and within 4 m of the guard's height can shelter. Recheck the guard and its remaining duration on every observation.
* On the open sphere, `pattern="lens"` is a 150° fan. The five closed sectors in `vanes` face the fan. The single opposite sector is `port` (0–11, measured like `vanes`). An unbroken sphere charging this fan accepts a direct primary hit **from this sector** between `start + 9` and `impact` inclusive. Position at contact matters. Aim for the middle of the sector to allow for movement and rounded observations. Glancing shell blasts do not count. Success emits `short`, cancels this fan, removes up to 10% of maximum stability and grants at least 53 ticks of exposure. The simultaneous low wave is independent.
* On other patterns `port` is an outlet index. `feed` is the ID of a machine powering the hazard. An interrupted attack can vanish before release. Projectiles and active pools can outlast their source. `pull` adds a signed impulse toward `a` at contact. For the tractor pattern the first disk pulls and the delayed, smaller disk bursts.

Here is a standalone check for the first possible contact with a moving front at a fixed point.

```python
from math import dist

def wave_arrival(threat, pos, tick):
    first, last = threat["impact"], threat["end"]
    start, stop = threat["front"]
    r = dist(threat["a"], pos)
    for t in range(max(first, tick + 1), min(last, tick + 60) + 1):
        crest = start + (stop - start) * (t - first) / max(1, last - first)
        if abs(r - crest) <= threat["inner"]:
            return t - tick
    return None
```

This assumes the pilot stays still and the drive stays active. Projecting movement, looking for a safe landing and predicting whether a partner will interrupt the source are useful next improvements.

### Identifier key

* Classes 0–5 are Vanguard, Duelist, Ranger, Artillerist, Conduit, Restorer. Affinities 0–2 are thermal, electrical and kinetic. See the field manual for equipment IDs.
* Regional order is Precipia, HEV-128B, Soots, Monuma. Ordinary machines 0–11 occur in groups of three in that order. Camp leaders are 12–15, field machines 16–19 and night machines 20–31, three per region.
* Final kinds 32–37 correspond to boss selections 0–5. Kinds 38–40 are separated orbital relays, 41–42 are dreadnought batteries and 43 is an auxiliary vault. Kinds 44 and 45 carry relief loads, 46 is a clamp and 47–50 are alternate regional heavy installations. Kind 51 is a return spool. Check each site’s `installation` field.

In the rolling vault fight, each uncut clamp leaves a return spool at the vault's departure point. It retains the clamp's remaining integrity and rises for 18 ticks. There can be two. The third unwinds the oldest. Watch `tripline`, a tracking line with `guide`. A second line with `feed` comes from the partner drum 16 ticks later. Use `feed` when present to identify the physical drum at `a`. Breaking either end cancels the second line.

A Vanguard or Duelist in the lane can destroy its drum from a distance. During `lock < tick <= impact`, an attack must be active, with its aim facing the drum (dot product at least 0.36). A brace counts and an active ultimate covers all directions. Watch `shear` with the pilot and hazard IDs. Rolling the vault over a spool instead produces `overrun` and exposes the vault for 61 ticks.

The game sends no seed, unseen spawn list or future random choices during play. Write your own loop in any language. A local validator can use `actions.schema.json` for pilot messages and `messages.schema.json` for received frames. The built Coworld includes both under **Action schema** and **Observation schema**.
