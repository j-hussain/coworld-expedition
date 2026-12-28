use crate::{
    content::*,
    world::{self, SiteKind},
    *,
};
use serde_json::json;
impl Game {
    fn interact(&self, i: usize) -> Option<usize> {
        self.sites.iter().position(|s| {
            !s.cleared
                && matches!(s.kind, SiteKind::Station | SiteKind::Rail | SiteKind::Cache)
                && s.pos.dist(self.team[i].pos) <= 5.
                && (world::surface(s.pos) - self.team[i].height()).abs() <= 4.
        })
    }
    fn can_supply(&self, i: usize, j: usize) -> bool {
        let p = &self.team[i];
        let ally = &self.team[j];
        i != j && p.living() && p.kits > 0 && ally.living() && ally.kits < 4 && p.adjacent(ally, 9.)
    }
    pub fn illegal(&self, i: usize, a: &Input) -> Option<&'static str> {
        if !a.valid() {
            return Some("out_of_bounds");
        }
        let p = &self.team[i];
        if let Some(reason) = self.check_inventory(i, a) {
            return Some(reason);
        }
        if a.op == Op::Idle {
            return None;
        }
        if !p.living() {
            return Some("offline");
        }
        if p.busy > 0 || p.stagger > 0 || p.travel.is_some() {
            return Some("committed");
        }
        if let Some(key) = button(a.op) {
            if p.cd[key] > 0 {
                return Some("cooldown");
            }
            if p.energy < p.ability(key).cost {
                return Some("energy");
            }
            if key < 4
                && a.target.is_some_and(|id| !self.enemies.iter().any(|e| e.id == id && self.detected(e)))
            {
                return Some("target_not_detected");
            }
        }
        match a.op {
            Op::Supply => {
                let Some(j) = a.ally else { return Some("specify_ally") };
                if a.give.is_some() || p.gift_cd > 0 || !self.can_supply(i, j) {
                    return Some("cannot_supply");
                }
            }
            Op::Recall => {
                let Some(j) = a.ally else { return Some("specify_ally") };
                if !self.stage.day()
                    || a.give.is_some()
                    || !self.team[j].can_restart(true)
                    || !self.interact(i).is_some_and(|n| self.sites[n].kind == SiteKind::Station)
                {
                    return Some("cannot_recall");
                }
            }
            Op::Revive => {
                let Some(j) = a.ally else { return Some("specify_ally") };
                if p.kits == 0
                    || !self.team[j].can_restart(self.stage.day())
                    || !p.adjacent(&self.team[j], 4.8)
                {
                    return Some("cannot_revive");
                }
            }
            Op::Repair
                if p.kits == 0
                    || p.hp == p.max_hp
                        && !(p.has(13)
                            && self
                                .team
                                .iter()
                                .any(|q| q.living() && q.hp < q.max_hp && p.adjacent(q, 13.))) =>
            {
                return Some("no_repair")
            }
            Op::Use if !self.stage.day() || self.interact(i).is_none() => return Some("no_site"),
            _ => {}
        }
        None
    }
    pub(crate) fn begin(&mut self, i: usize, a: Input) {
        if let Some(mut ping) = a.ping {
            let p = &mut self.team[i];
            if p.signal.is_none_or(|(_, until)| until <= self.tick + 120) {
                ping.pos = ping.pos.cm();
                p.signal = Some((ping, self.tick + 150));
                p.stats.pings += 1;
                self.log("signal", json!({"agent":i,"signal":ping}));
            }
        }
        if a.op == Op::Idle {
            return;
        }
        let mut site = None;
        if matches!(a.op, Op::Use | Op::Recall) {
            let Some(n) = self.interact(i) else { return };
            let s = &self.sites[n];
            if let Some(to) = s.to {
                self.team[i].launch(to);
                self.emit("launch", i, self.team[i].pos, n as i32);
                return;
            }
            site = Some(s.id as u16);
        }
        let enemy = if button(a.op).is_some_and(|k| k < 4) && a.aim.is_none() {
            self.team[i].nearest(
                &a,
                self.enemies.iter().filter(|e| self.detected(e)).map(|e| {
                    let (aim, radius) = e.contact(self.team[i].pos);
                    (e.id, aim, radius)
                }),
            )
        } else {
            None
        };
        let ally = a.ally.map(|j| self.team[j].pos);
        self.team[i].commit(a, self.tick, enemy, site, ally);
    }
    // Give a committed rescue priority over the automatic timer. This
    // works even when the disabled pilot is earlier in seat order. A
    // stagger, a spent station or loss of range releases the timer.
    fn rescue_pending(&self, slot: usize) -> bool {
        let target = &self.team[slot];
        self.team.iter().any(|helper| {
            let Some(c) = helper.cast else { return false };
            if c.ally != Some(slot) || c.elapsed >= c.wind || !helper.living() {
                return false;
            }
            match c.op {
                Op::Revive => helper.kits > 0 && helper.adjacent(target, 5.5),
                Op::Recall => c
                    .target
                    .and_then(|n| self.sites.get(n as usize))
                    .is_some_and(|s| !s.cleared && helper.pos.dist(s.pos) < 6.),
                _ => false,
            }
        })
    }
    // The auxiliary drive can't push a conscious partner. Terrain remains
    // solid. A disabled pilot has no sensors and must never probe the position
    // of an unseen camp through collision or enemy aggression.
    fn auxiliary_drive(&mut self, i: usize, dir: V) {
        let p = &self.team[i];
        if dir.len2() <= 0.02 || p.down <= HZ || p.travel.is_some() {
            return;
        }
        let speed = if world::spillway(p.pos) { 1.85 } else { 3.45 };
        let delta = dir.limit(1.);
        let to = world::travel(p.pos, delta * (speed / HZ as f32), false, 0.72);
        let obstructed = |q: V, r: f32| to.dist(q) < r && to.dist(q) < p.pos.dist(q);
        if self.team.iter().any(|q| {
            q.living()
                && q.travel.is_none()
                && (q.height() - p.height()).abs() <= 2.05
                && obstructed(q.pos, 2.36)
        }) {
            return;
        }
        if self.enemies.iter().any(|e| e.aggro && self.detected(e) && obstructed(e.pos, e.radius + 0.72))
        {
            return;
        }
        let p = &mut self.team[i];
        p.pos = to;
        p.face = delta.unit().cm();
    }
    pub(crate) fn update_player(&mut self, i: usize, input: &Input) {
        let arena = self.arena();
        let day = self.stage.day();
        let storm = self.storm();
        let offline = day && !self.team[i].living();
        let pending = offline && self.rescue_pending(i);
        if offline && !pending {
            self.auxiliary_drive(i, input.dir);
        }
        let p = &mut self.team[i];
        if p.signal.is_some_and(|(_, t)| self.tick >= t) {
            p.signal = None
        }
        if !p.living() {
            if p.travel.is_some() {
                p.busy = p.busy.saturating_sub(1);
                p.invuln = p.invuln.saturating_sub(1);
                p.ride();
            }
            if day {
                p.down += 1;
                if p.down > HZ * 22 && p.reboots < 2 && !pending {
                    let storm_pos = self.center;
                    let nearest = self
                        .sites
                        .iter()
                        .filter(|s| {
                            s.kind == SiteKind::Station
                                && (!storm.closing || s.pos.dist(storm_pos) < storm.radius * 0.67)
                        })
                        .min_by_key(|s| (s.pos.dist(p.pos) * 10.) as i32)
                        .map(|s| s.pos)
                        .unwrap_or(storm_pos + V(0., 22.));
                    p.restart(Some(nearest));
                    p.stability = 100;
                    p.invuln = 60;
                    let kit = p.kits > 0;
                    p.kits = p.kits.saturating_sub(1);
                    let lost = p.gear.pop();
                    p.reboots += 1;
                    p.stats.reboots += 1;
                    let remaining = 2 - p.reboots;
                    self.log("reboot",json!({"agent":i,"x":nearest.0,"y":nearest.1,"kit":kit,"lost":lost,"remaining":remaining}));
                }
            }
            return;
        }
        for t in &mut p.cd {
            *t = t.saturating_sub(1)
        }
        for t in [
            &mut p.busy,
            &mut p.invuln,
            &mut p.stagger,
            &mut p.guard,
            &mut p.counter,
            &mut p.fatigue,
            &mut p.gift_cd,
        ] {
            *t = t.saturating_sub(1)
        }
        if self.tick > p.hit_at + 62 && self.tick.is_multiple_of(2) {
            p.stability = (p.stability + 1).min(100)
        }
        if self.tick.is_multiple_of(6) {
            p.drain(1);
        }
        let rail = p.travel.is_some();
        let c = p.drive(
            input,
            self.tick,
            arena,
            self.enemies
                .iter()
                .filter(|e| e.hp > 0 && e.aggro)
                .map(|e| (e.pos, e.base, e.radius, e.wreck())),
        );
        // The deployed station runs on its own six-second cycle, even
        // when its owner takes a rail. It cannot pump through a bridge.
        if let Some((origin, until, base, _)) = p.zone {
            if until <= self.tick {
                p.zone = None
            } else if (until - self.tick - 1).is_multiple_of(HZ) {
                for j in 0..3 {
                    let ally = &self.team[j];
                    if ally.travel.is_none()
                        && ally.pos.dist(origin) <= 9.
                        && (ally.height() - base).abs() <= 5.
                    {
                        self.heal(i, j, 5);
                    }
                }
            }
        }
        if rail {
            return;
        }
        if let Some(c) = c {
            if c.elapsed == c.wind.max(1) {
                match c.op {
                    Op::Use => {
                        let n = c.target.unwrap() as usize;
                        if !self.sites[n].cleared && self.sites[n].pos.dist(self.team[i].pos) < 6. {
                            self.clear(n as u8)
                        }
                    }
                    Op::Recall => {
                        // A station can either recall one disabled pilot
                        // or repair its local crew. Charge it only on success.
                        let n = c.target.unwrap() as usize;
                        let j = c.ally.unwrap();
                        let s = &self.sites[n];
                        let pos = s.pos;
                        if self.stage.day()
                            && s.kind == SiteKind::Station
                            && !s.cleared
                            && self.team[i].pos.dist(pos) < 6.
                            && self.team[j].can_restart(true)
                            && self.team[j].hit_at <= self.tick.saturating_sub(c.elapsed)
                        {
                            self.sites[n].cleared = true;
                            self.cleared.push(n as u8);
                            self.team[j].restart(Some(pos));
                            self.team[i].stats.recalls += 1;
                            self.log("recall", json!({"agent":i,"to":j,"site":n,"x":pos.0,"y":pos.1}));
                        } else {
                            self.log("missed_recall", json!({"agent":i,"to":j,"site":n}));
                        }
                    }
                    Op::Supply => {
                        // The receiver can move or fill the last slot during
                        // the windup. Spend the kit only on a live handoff.
                        let j = c.ally.unwrap();
                        if self.can_supply(i, j) {
                            self.team[i].kits -= 1;
                            self.team[i].stats.supplied += 1;
                            self.team[i].gift_cd = 90;
                            self.team[j].kits += 1;
                            self.log("supply", json!({"agent":i,"to":j}));
                        } else {
                            self.log("missed_supply", json!({"agent":i,"to":j}));
                        }
                    }
                    Op::Repair => {
                        let p = &mut self.team[i];
                        p.kits = p.kits.saturating_sub(1);
                        p.stats.kits += 1;
                        let amount =
                            if p.loadout.contains(&6) { p.max_hp * 3 / 5 } else { p.max_hp * 45 / 100 };
                        if p.loadout.contains(&13) {
                            // A distributor converts some of the personal charge into
                            // two nearby outlets. The kit is spent even if an ally moves.
                            self.team[i].stats.activations += 1;
                            self.heal(i, i, amount * 3 / 4);
                            for j in 0..3 {
                                if j != i && self.team[i].adjacent(&self.team[j], 13.) {
                                    self.heal(i, j, amount * 2 / 5);
                                }
                            }
                            self.log("module", json!({"agent":i,"item":13}));
                        } else {
                            self.heal(i, i, amount);
                        }
                    }
                    Op::Revive => {
                        let j = c.ally.unwrap();
                        if self.team[j].can_restart(day)
                            && self.team[i].adjacent(&self.team[j], 5.5)
                            && self.team[i].kits > 0
                        {
                            self.team[i].kits -= 1;
                            self.team[i].stats.revives += 1;
                            let q = &mut self.team[j];
                            q.revives += 1;
                            q.restart(None);
                            self.log("revive", json!({"agent":i,"to":j}));
                        }
                    }
                    Op::Dodge | Op::Jump => {}
                    _ => {
                        if !(self.team[i].class == 0 && c.op == Op::Secondary) {
                            self.strike(i, c, 1.)
                        }
                    }
                }
            }
            // Re-test contact throughout the active span. One target can
            // only be struck once per swing, even when it remains in range.
            let class = self.team[i].class;
            if class <= 1
                && c.elapsed > c.wind
                && c.elapsed < c.wind + c.active
                && matches!(c.op, Op::Primary | Op::Skill | Op::Secondary)
                && !(class == 0 && c.op == Op::Secondary)
            {
                self.strike(i, c, 1.);
            }
            if class == 0
                && c.op == Op::Secondary
                && c.elapsed == c.wind + c.active
                && self.team[i].counter > 0
            {
                self.strike(i, c, 1.5);
            }
            if self.team[i].class == 1
                && c.op == Op::Ultimate
                && (c.elapsed == c.wind + 6 || c.elapsed == c.wind + 12)
            {
                self.strike(i, c, 1.);
            }
        }
    }
    pub(crate) fn heal(&mut self, i: usize, j: usize, amount: i32) {
        let p = &mut self.team[j];
        if !p.living() {
            return;
        }
        let add = (p.max_hp - p.hp).min(amount);
        if add > 0 {
            p.hp += add;
            let pos = p.pos;
            self.team[i].stats.repairs += add as u32;
            if i != j {
                self.team[i].stats.ally_repairs += add as u32;
            }
            self.log("heal", json!({"agent":j,"from":i,"amount":add,"x":pos.cm().0,"y":pos.cm().1}));
        }
    }
    pub(crate) fn reinforce(&mut self, i: usize, j: usize, amount: i32, cap: i32) {
        let added = self.team[j].reinforce(i, amount, cap);
        if added > 0 {
            self.log("shield", json!({"agent":i,"to":j,"amount":added}));
        }
    }
    fn strike(&mut self, i: usize, c: Cast, ratio: f32) {
        let key = button(c.op).unwrap();
        let p = &self.team[i];
        let class = p.class;
        let pos = p.pos;
        let mut spec = p.with_loadout(key, &p.loadout);
        let sweep = class <= 1
            && matches!(c.op, Op::Primary | Op::Skill | Op::Secondary)
            && !(class == 0 && key == 1);
        let first_sample = !sweep || c.elapsed == c.wind.max(1);
        if class == 5 && key == 1 {
            let j = c.ally.unwrap_or(i);
            if self.team[i].adjacent(&self.team[j], spec.reach) {
                self.heal(i, j, 26);
                self.reinforce(i, j, 10, 48);
            }
            return;
        }
        if class == 0 && key >= 2 && first_sample {
            let range = if key == 3 { 19. } else { 8. };
            for j in 0..3 {
                if self.team[i].adjacent(&self.team[j], range) {
                    self.reinforce(i, j, if key == 3 { 45 } else { 9 }, 68)
                }
            }
            for e in &mut self.enemies {
                let (site, radius) = e.contact(pos);
                if site.dist(pos) < range + radius {
                    let previous = e.provoke.filter(|(other, _)| *other == i).map_or(0, |(_, time)| time);
                    e.provoke = Some((i, previous.max(if key == 3 { 192 } else { 99 })));
                }
            }
        }
        if class == 5 && key >= 2 {
            if key == 2 {
                self.team[i].zone = Some((pos, self.tick + 181, self.team[i].base, self.tick));
            }
            for j in 0..3 {
                if self.team[i].adjacent(&self.team[j], spec.reach) {
                    let shield = if key == 2 { 10 } else { 38 };
                    self.reinforce(i, j, shield, 55);
                    if key == 3 {
                        self.heal(i, j, 63);
                    }
                }
            }
        }
        // The Restorer's inner winding can feed a bolt at the cost of
        // the last scheduled group repair. Whole periods come off the
        // far end, so it never delays a simultaneous or subsequent pulse.
        // Step outside the winding to conserve the field. A miss still
        // uses the pulse. Preserve at least one pulse after release.
        let tap = if class == 5 && key == 0 {
            let p = &mut self.team[i];
            let height = p.height();
            p.zone.as_mut().and_then(|(origin, until, base, _)| {
                if *until <= self.tick + HZ + 1 || pos.dist(*origin) > 5. || (height - *base).abs() > 5. {
                    return None;
                }
                *until -= HZ;
                spec.power += 20;
                spec.force += 12;
                p.stats.taps += 1;
                Some((origin.cm(), *base))
            })
        } else {
            None
        };
        let p = &self.team[i];
        let melee = class <= 1;
        let radius = if class == 5 && key >= 2 { spec.reach } else { spec.area };
        let end =
            if melee || (class == 5 && key >= 2) { pos } else { pos + (c.pos - pos).limit(spec.reach) };
        let mut hits = Vec::new();
        for (j, e) in self.enemies.iter().enumerate() {
            if e.damage_limit() == 0 || e.change > 0 || (sweep && p.contacts.contains(&e.id)) {
                continue;
            }
            let (centre, size) = e.contact(pos);
            let d = centre.dist(pos) - size;
            if d > spec.reach + if class == 3 { radius } else { 0. } {
                continue;
            }
            let contact = if melee {
                let axis = (centre - pos).unit();
                if class == 1 && key == 0 {
                    // Four samples from the leading ceramic cutter to the
                    // trailing edge. The victim may enter or exit mid-cut.
                    let (cos, sin) = [(0.66, -0.75), (0.96, -0.28), (0.96, 0.28), (0.66, 0.75)]
                        [(c.elapsed - c.wind).min(3) as usize];
                    axis.dot(c.aim.rot(cos, sin)) >= 0.66
                } else {
                    key == 3
                        || key == 2 && class == 0
                        || axis.dot(c.aim) >= if key == 0 { 0.16 } else { 0.22 }
                }
            } else if class == 3 || class == 5 && key >= 2 || class == 4 && key > 0 {
                e.wreck()
                    .map_or_else(|| e.pos.dist(end) <= radius + e.radius, |h| h.distance(end) <= radius)
            } else if let Some(hull) = e.wreck() {
                hull.beam(pos, c.aim, spec.reach, if class == 2 { 0.65 } else { 1.15 }).is_some()
            } else {
                let v = e.pos - pos;
                let projected = v.dot(c.aim);
                projected >= 0.
                    && projected <= spec.reach + e.radius
                    && (v - c.aim * projected).len() <= e.radius + if class == 2 { 0.65 } else { 1.15 }
            };
            if contact && (self.arena() || p.line_to(e)) {
                hits.push((j, d))
            }
        }
        hits.sort_by(|a, b| a.1.total_cmp(&b.1));
        if !melee && radius <= 2. && key != 3 {
            hits.truncate(1);
        }
        let ray = !melee && radius <= 2.;
        let first = hits.first().map(|(j, _)| &self.enemies[*j]);
        // Piercing shots continue beyond the first contact. A missed
        // ray carries on along the committed bearing, even after a strafe.
        let beam_end = if ray {
            let travel = first.filter(|_| key != 3).map_or(spec.reach, |e| {
                if let Some(hull) = e.wreck() {
                    hull.beam(pos, c.aim, spec.reach, 0.)
                        .unwrap_or_else(|| (hull.closest(pos) - pos).dot(c.aim).clamp(0., spec.reach))
                } else {
                    ((e.pos - pos).dot(c.aim) + 0.36).clamp(0., spec.reach)
                }
            });
            pos + c.aim * travel
        } else {
            end
        };
        let contact = first.map(|e| e.id);
        let affinity = channel(class, key, &p.loadout);
        let tuned = p.loadout.contains(&(affinity as u8));
        let overdrive = p.loadout.contains(&4);
        let breakdown = p.loadout.contains(&11);
        let lens = p.loadout.contains(&12);
        let flywheel = p.loadout.contains(&14);
        let is_first = !hits.is_empty();
        if first_sample {
            let mut shot = json!({"agent":i,"from":pos.cm(),"to":beam_end.cm(),"ability":key,"affinity":affinity,"radius":radius,"contact":contact,"direction":c.aim});
            if let Some(station) = tap {
                shot["tap"] = json!(station)
            }
            self.log("strike", shot);
        }
        for (j, distance) in hits {
            let guarded = self.guarded(&self.enemies[j], pos);
            let e = &mut self.enemies[j];
            if sweep {
                self.team[i].contacts.push(e.id);
            }
            e.aggro = true;
            let mut power = spec.power as f32 * ratio * (1. + (self.level - 1) as f32 * 0.042);
            let mut force = spec.force;
            if e.affinity == affinity as u8 {
                power *= if tuned { 1.3 } else { 1.12 };
            }
            if e.mark > 0 {
                power *= 1.14;
            }
            let mut activation = None;
            if lens && distance >= 16. && e.focus != i && e.mark < 60 {
                e.mark = 60;
                activation = Some(12);
            }
            if e.vulnerable > 0 {
                power *= 1.32;
                self.team[i].stats.openings += 1;
            }
            if e.support > 0 {
                power *= 0.7;
            }
            // Pressure vents open following a committed attack. Flank hits
            // bypass directional plating and destabilise the machine.
            if flanking(e.kind) && e.break_left == 0 {
                if plant(e.kind) {
                    power *= 1. - 0.16 * e.links as f32;
                }
                let front = (pos - e.pos).unit().dot(e.braced.unwrap_or(e.face));
                if guarded {
                    power *= 0.36;
                } else if front > 0.36 && e.vulnerable == 0 {
                    power *= 0.78;
                }
                if !guarded && front < -0.32 {
                    force += 7;
                    if flywheel && distance <= 6. && matches!(key, 1 | 2) {
                        force += 28;
                        activation = Some(14);
                    }
                }
                if e.kind == 32 && e.phase == 1 && front > 0. {
                    power *= 0.73;
                }
                if e.kind == 34 && e.phase == 1 && e.charge > 0 {
                    power *= 0.52;
                }
            }
            if e.kind == 35 && e.phase == 1 && e.break_left == 0 {
                power *= 0.77;
            }
            // A vent is local. Firing at the flank from across the arena
            // still hits the armour facing the attacker first.
            let vent = e
                .vent
                .is_some_and(|(valve, r, end)| self.tick < end && valve.dist(e.contact(pos).0) <= r);
            if vent {
                power *= 1.38;
                force += 12;
            }
            if class == 1 && key == 3 {
                power /= 3.;
                force /= 3;
            }
            if class == 2 {
                if key == 2 {
                    e.mark = 152;
                }
                if distance > 13. && key == 1 {
                    power *= 1.22;
                }
                if distance < 5. && key == 0 {
                    power *= 0.76;
                }
            }
            let glancing = class == 3
                && e.wreck().map_or_else(|| end.dist(e.pos) - e.radius, |h| h.distance(end))
                    > radius * 0.42;
            if glancing {
                power *= 0.7;
                force /= 2;
            } else if class == 3 && key == 2 {
                e.vulnerable = e.vulnerable.max(43);
            }
            let mut induction = None;
            let coupled = if matches!(key, 1 | 2) { e.couple(i, affinity) } else { None };
            if class == 4 && key > 0 {
                let mut channels = 0;
                let mut previous = [None; 3];
                let mut assisted = false;
                for (k, source) in previous.iter_mut().enumerate() {
                    if e.state[k] > 0 {
                        *source = Some(e.state_by[k]);
                        assisted |= e.state_by[k] != i;
                        channels += 1;
                        match k {
                            0 => power *= 1.35,
                            1 => e.mark = e.mark.max(74),
                            _ => force *= 2,
                        }
                        if key != 1 {
                            e.state[k] = 0
                        }
                    }
                }
                if assisted {
                    self.team[i].stats.combos += 1;
                    induction = Some(previous);
                    power *= 1.18;
                    if key >= 2 {
                        e.vulnerable = e.vulnerable.max(60 + 12 * channels);
                    }
                }
                if key == 3 {
                    e.vulnerable = e.vulnerable.max(119);
                }
            }
            if coupled.is_some() {
                force += COUPLE_FORCE;
            }
            if guarded {
                force = force * 2 / 5;
            }
            e.state[affinity] = RESIDUE;
            e.state_by[affinity] = i;
            let punished = e.break_left > 0;
            if punished {
                power *= if overdrive { 1.97 } else { 1.52 };
                if class == 1 && key == 1 {
                    power *= 1.25;
                }
            }
            let dmg = (power.round() as i32).min(e.damage_limit());
            if dmg == 0 {
                continue;
            }
            e.hp -= dmg;
            e.hit_at = self.tick;
            e.sleep = 0;
            self.team[i].last_hit = self.tick;
            self.team[i].stats.damage += dmg as u32;
            if punished {
                self.team[i].stats.punish += dmg as u32;
            }
            if e.break_left == 0 && e.hp > 0 {
                e.stability -= force;
                if e.stability <= 0 {
                    if e.charge > 0 {
                        self.team[i].stats.interrupts += 1;
                    }
                    e.stability = 0;
                    e.break_left = if e.major() {
                        110
                    } else if e.kind >= 12 {
                        72
                    } else {
                        41
                    };
                    e.cooldown = 17;
                    e.charge = 0;
                    e.locked = 0;
                    e.pattern = None;
                    e.destination = None;
                    self.hazards.retain(|h| h.survives_shutdown(e.id, self.tick));
                    self.team[i].stats.staggers += 1;
                    if breakdown {
                        self.team[i].cd[2] = 0;
                        self.team[i].energy = 100;
                    }
                    let where_ = e.pos;
                    self.emit("stagger", i, where_, force);
                }
            }
            if let Some((partner, other)) = coupled.filter(|_| self.enemies[j].hp > 0) {
                self.team[i].stats.couplings += 1;
                let e = &self.enemies[j];
                let p = e.contact(pos).0.cm();
                self.log(
                    "couple",
                    json!({"agent":i,"partner":partner,"id":e.id,
                    "affinity":affinity,"previous":other,"force":COUPLE_FORCE,"x":p.0,"y":p.1}),
                );
            }
            if let Some(sources) = induction {
                self.log(
                    "induction",
                    json!({"agent":i,"id":self.enemies[j].id,"sources":sources,"consumed":key!=1}),
                );
            }
            if let Some(item) = activation {
                self.team[i].stats.activations += 1;
                self.log("module", json!({"agent":i,"item":item,"id":self.enemies[j].id}));
            }
            let e = &self.enemies[j];
            let spot = if guarded {
                (e.pos + (pos - e.pos).unit() * e.radius).cm()
            } else {
                e.contact(pos).0.cm()
            };
            let mut hit =
                json!({"agent":i,"id":e.id,"x":spot.0,"y":spot.1,"amount":dmg,"punish":punished});
            if vent {
                hit["vent"] = json!(true);
            }
            if glancing {
                hit["glancing"] = json!(true);
            }
            if guarded {
                hit["guarded"] = json!(true);
            }
            self.log("hit", hit);
            if key == 0 && !glancing {
                self.short_lens(i, j, pos);
            }
        }
        if class == 5 && is_first && key == 0 {
            self.team[i].cd[1] = self.team[i].cd[1].saturating_sub(24);
            self.team[i].cd[2] = self.team[i].cd[2].saturating_sub(6);
        }
    }
    /// One public warning can produce several outcomes, including a block
    /// by one pilot, shield absorption by a second and loss by the third.
    /// Attribute each to the same geometry before the event is copied into
    /// the timeline. Never copy the source machine or its location here.
    pub(crate) fn contact(
        &mut self,
        kind: &'static str,
        mut data: serde_json::Value,
        threat: Option<&Hazard>,
    ) {
        if let Some(h) = threat {
            data["source"] = json!(h.source);
            data["hazard"] = json!(h.id);
            data["pattern"] = json!(h.pattern);
            data["shape"] = json!(h.shape);
            data["impact"] = json!(h.impact);
            data["start"] = json!(h.start);
        } else {
            data["source"] = json!(0);
        }
        self.log(kind, data)
    }
    /// Bracing covers incoming fire and high physical impacts. Ground
    /// pressure and a hot floor pass under a shield, including its bearer.
    /// A projected barrier still absorbs damage as usual.
    pub(crate) fn brace(&self, i: usize, h: &Hazard) -> Option<usize> {
        if matches!(h.shape, Shape::Low | Shape::Pool) {
            return None;
        }
        let incoming = if h.beam { h.a } else { self.enemies.iter().find(|e| e.id == h.source)?.pos };
        self.team
            .iter()
            .enumerate()
            .filter(|(_, p)| {
                if p.guard == 0 || !p.living() || !p.adjacent(&self.team[i], 6.) {
                    return false;
                }
                let face = p.face.unit();
                let delta = self.team[i].pos - p.pos;
                // Crew in the lee of the 2.43 m arc have a 0.72 m hull.
                // A pilot in front of the plates cannot borrow their cover.
                face.dot((incoming - p.pos).unit()) >= 0.08
                    && delta.dot(face) <= 1.71
                    && delta.dot(face.perpendicular()).abs() <= 3.15
            })
            // A pilot who braced should earn their own counter even inside
            // another guard. Otherwise the guard nearest the source takes it.
            .min_by_key(|(seat, p)| (*seat != i, (p.pos.dist(incoming) * 100.).round() as i32))
            .map(|(seat, _)| seat)
    }
    pub(crate) fn hurt(&mut self, i: usize, amount: i32, threat: Option<&Hazard>) {
        let weather = threat.is_none();
        if !self.team[i].living() {
            return;
        }
        let here = self.team[i].pos;
        let mut loss = amount;
        if let Some(h) = threat {
            let source = h.source;
            if self.team[i].invuln > 0 {
                if let Some(c) = self.team[i].cast.filter(|c| c.op == Op::Dodge) {
                    let p = &mut self.team[i];
                    let first = p.contacts.is_empty();
                    if first {
                        p.contacts.push(source);
                    }
                    p.stats.evades += 1;
                    let mut event = json!({"agent":i,"amount":amount,"x":here.cm().0,"y":here.cm().1});
                    if p.class == 1 && first {
                        if c.elapsed <= 5 {
                            event["refund"] = json!(13.min(100 - p.energy));
                            p.energy = (p.energy + 13).min(100);
                            p.cd[2] = 0;
                        } else {
                            p.cd[2] = p.cd[2].saturating_sub(41);
                        }
                    }
                    self.contact("evade", event, threat);
                    if first && self.team[i].loadout.contains(&15) {
                        let partner = self
                            .team
                            .iter()
                            .enumerate()
                            .filter(|(j, q)| {
                                *j != i && q.living() && self.team[i].adjacent(q, 12.) && q.shield() < 48
                            })
                            .min_by_key(|(_, q)| (q.pos.dist(here) * 100.).round() as i32)
                            .map(|(j, _)| j);
                        if let Some(j) = partner {
                            self.reinforce(i, j, 16, 48);
                            self.team[i].stats.activations += 1;
                            self.log("module", json!({"agent":i,"item":15,"to":j}));
                        }
                    }
                }
                return;
            }
            // Sample the firing line once, before allocating losses to
            // seats. Even a brace broken by this beam protects downstream
            // allies on the same tick, independent of seat order.
            let stop = h.shelter(&self.team, i);
            let guard = stop.map(|s| s.0).or_else(|| self.brace(i, h));
            if let Some(g) = guard {
                let absorb = if stop.is_some() { amount } else { (amount * 77) / 100 };
                self.team[g].stats.prevented += absorb as u32;
                if g != i {
                    self.team[g].stats.ally_prevented += absorb as u32;
                }
                if self.team[g].living() {
                    self.team[g].counter = 44;
                }
                loss -= absorb;
                let spot = stop.map_or(here.cm(), |s| s.1);
                self.contact("block",json!({"agent":g,"to":i,"amount":absorb,"intercept":stop.is_some(),"x":spot.0,"y":spot.1}),threat);
                if loss == 0 {
                    return;
                }
            }
            let p = &mut self.team[i];
            if p.has(h.affinity) {
                loss = (loss * 78 / 100).max(1)
            }
            if p.has(5) {
                loss = (loss * 86 / 100).max(1)
            }
            for (from, amount) in p.drain(loss).into_iter().enumerate() {
                if amount == 0 {
                    continue;
                }
                loss -= amount as i32;
                self.team[from].stats.prevented += amount;
                if i != from {
                    self.team[from].stats.ally_prevented += amount;
                }
                self.contact("absorb", json!({"agent":from,"to":i,"amount":amount}), threat);
            }
            let p = &mut self.team[i];
            if loss > 0 && p.stagger == 0 {
                p.stability = (p.stability - loss * 2).max(0);
                if p.stability == 0 {
                    p.stagger = 34;
                    p.cast = None;
                    p.guard = 0;
                    p.busy = 34;
                    p.lift = 0.;
                    p.stability = 54;
                }
            }
        }
        if loss <= 0 {
            return;
        }
        let p = &mut self.team[i];
        loss = loss.min(p.hp);
        p.hit_at = self.tick;
        p.stats.taken += loss as u32;
        p.hp -= loss;
        if p.hp == 0 {
            p.drain(68);
            p.down = 1;
            p.stats.downed += 1;
            p.tether = None;
            p.impulse = None;
            p.zone = None;
            p.cast = None;
            p.stagger = 0;
            p.guard = 0;
            if p.travel.is_none() {
                p.busy = 0;
                p.lift = 0.;
            }
            self.contact("down", json!({"agent":i,"storm":weather,"x":here.0,"y":here.1}), threat);
        }
        self.contact(
            "damage",
            json!({"agent":i,"amount":loss,"storm":weather,"x":here.0,"y":here.1}),
            threat,
        );
    }
}
