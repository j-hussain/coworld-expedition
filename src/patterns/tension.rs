//! The archive has a finite length of tension cable. Its ground clamp
//! is a physical target. Before release, breaking either end prevents
//! the pull. After release, energy already stored drives the last strike.
use super::*;
use crate::content::{CLAMP, SPOOL};

impl Game {
    pub(super) fn plant(&mut self, index: usize, focus: usize) {
        let e = &self.enemies[index];
        let loose = e.phase == 2;
        let d = Design::for_kind(e.kind, e.phase);
        let start = e.pos;
        let target = self.team[focus].pos;
        let dir = if start.dist(target) > 0.01 { (target - start).unit() } else { V(0., 1.) };
        // Leave enough space to attack the spindle on its outer side,
        // even against the arena wall. The vault can't leave the deck.
        let near = if loose { e.radius + 3.2 } else { 18.7 };
        let reach = (start.dist(target) + 3.7).clamp(near, 58.);
        // The released chassis brakes inside its overhang. The clamp is
        // also the endpoint of its advertised sweep. Keep both inside
        // that same bound, including rounding to centimetres.
        let limit = if loose { 52. - e.travel_pad(true) - 0.01 } else { 42. };
        let ideal = (start + dir * reach).limit(limit);
        let free = |p: V| {
            if p.dist(start) < near - 0.01 || p.len() > limit + 0.001 {
                return false;
            }
            if !loose {
                // The petrified roots descend here outside the fixed base.
                let x = (p.0 - start.0).abs();
                let z = p.1 - start.1;
                if V(x, z).near_segment(V(20., 6.4), V(28.8, 8.3)) < 4.1
                    || V(x, z).near_segment(V(6., 14.), V(11., 18.2)) < 3.
                {
                    return false;
                }
            }
            self.enemies.iter().all(|m| !matches!(m.kind, 43 | SPOOL) || m.pos.dist(p) > m.radius + 3.)
        };
        let foot = if free(ideal) {
            ideal
        } else {
            // Search shallow concentric arcs, including along the rim. A
            // deterministic tie break keeps near-wall launches reproducible.
            let mut best = None;
            for radius in [3.5, 5.5, 8., 11., 14., 18., 23., 30.] {
                for ray in DIRS {
                    let p = (ideal + ray * radius).limit(limit);
                    if !free(p) {
                        continue;
                    }
                    let loss = p.dist(target) + 0.45 * p.dist(ideal);
                    if best.is_none_or(|(cost, _)| loss < cost) {
                        best = Some((loss, p));
                    }
                }
                if best.is_some() {
                    break;
                }
            }
            best.map_or(ideal, |(_, p)| p)
        }
        .cm();
        let wind = if loose { 74 } else { 83 };
        let travel = if loose { 15 } else { 18 };
        let end = wind + travel + 7;
        let mut a = Attack {
            tick: self.tick,
            id: e.id,
            pattern: Tension,
            power: d.damage + 7,
            aff: 2,
            casts: vec![],
        };
        a.put(Shape::Low, foot, V::ZERO, 10.6, 0., 27, 0, 0.23, 0.);
        a.put(
            Shape::Line,
            start,
            foot,
            if loose { e.radius + 1.37 } else { 3.37 },
            0.,
            wind,
            travel,
            1.24,
            0.,
        );
        a.disk(foot, if loose { 14.1 } else { 11.7 }, end, 1.42);
        let id = e.id;
        let now = self.tick;
        let e = &mut self.enemies[index];
        e.timing = [now, now + wind];
        e.focus = focus;
        e.face = (foot - start).unit().cm();
        e.charge = wind;
        e.pattern = Some(Tension);
        e.step += 1;
        e.destination = loose.then_some((foot, travel));
        e.locked = end + 4;
        e.cooldown = end + d.gap;
        self.spawn(CLAMP, foot, None, 2, Design::for_kind(CLAMP, 1).hp);
        let spindle = self.enemies.last_mut().unwrap();
        let feed = spindle.id;
        spindle.face = (start - foot).unit().cm();
        spindle.focus = focus;
        spindle.charge = wind;
        spindle.cooldown = wind;
        spindle.pattern = Some(Tension);
        spindle.timing = [now, now + wind];
        for mut h in a.casts {
            self.sequence += 1;
            h.id = self.sequence;
            h.feed = Some(feed);
            self.hazards.push(h);
        }
        self.log("windup",json!({"source":id,"pattern":Tension,"agent":focus,"impact":now+wind,"feed":feed,"hook":now+27}));
    }

    pub(super) fn attach(&mut self, i: usize, h: &Hazard) {
        let Some(feed) = h.feed else { return };
        let Some(stake) = self.enemies.iter().find(|e| e.id == feed) else { return };
        let release = stake.timing[1];
        self.team[i].tether = Some((feed, h.a, 5.5, release));
        self.contact("tether", json!({"agent":i,"feed":feed,"release":release}), Some(h));
    }

    /// Called after player contacts and before enemy movement. The last
    /// frame still counts. A detached socket never drops supplies or XP.
    pub(crate) fn capstan(&mut self) {
        let Some(socket) = self.enemies.iter_mut().find(|e| e.kind == CLAMP) else { return };
        let feed = socket.id;
        let cut = socket.hp <= 0 || socket.break_left > 0;
        let point = socket.pos;
        let health = socket.hp;
        let release = socket.timing[1];
        socket.charge = release.saturating_sub(self.tick);
        socket.cooldown = socket.charge;
        let Some(archive) = self.enemies.iter_mut().find(|e| e.kind == 37) else { return };
        let detached = archive.break_left > 0
            || archive.hp <= 0
            || archive.pattern != Some(Tension)
            || archive.phase == 1 && archive.hp * 100 <= archive.max_hp * 53;
        if !cut && !detached && self.tick < release {
            return;
        }
        let source = archive.id;
        let origin = archive.pos;
        let loose = archive.phase == 2;
        let caught = self.team.each_ref().map(|p| p.tether.is_some_and(|(id, ..)| id == feed));
        if cut || detached {
            self.hazards.retain(|h| h.feed != Some(feed));
            archive.destination = None;
            archive.pattern = None;
            archive.charge = 0;
            archive.locked = if cut && !detached { 38 } else { 0 };
            if cut && !detached {
                archive.vulnerable = archive.vulnerable.max(71);
                archive.stability = (archive.stability - 77).max(1);
                archive.cooldown = archive.cooldown.min(56);
            }
        } else {
            for h in &mut self.hazards {
                if h.feed == Some(feed) {
                    h.feed = None;
                }
            }
        }
        for p in &mut self.team {
            if p.tether.is_some_and(|(id, ..)| id == feed) {
                p.tether = None;
            }
        }
        let reason = if cut {
            "sever"
        } else if detached {
            "detach"
        } else {
            "reel"
        };
        self.enemies.retain(|e| e.id != feed);
        if loose && !cut && !detached {
            self.leave_spool(origin, health, feed);
        }
        self.log(reason, json!({"source":source,"feed":feed,"crew":caught,"x":point.0,"y":point.1}));
    }
}

impl Game {
    /// As the vault leaves its mounting the return end of the cable
    /// uncoils. Damage to the socket persists on its matching winding.
    /// The drive has two live return channels. The oldest is disconnected
    /// as the next one comes up, even during a paired stroke.
    fn leave_spool(&mut self, origin: V, health: i32, feed: u16) {
        let mut connected = self.enemies.iter().filter(|e| e.kind == SPOOL && e.hp > 0);
        if let Some(first) = connected.next() {
            let old = first.id;
            if connected.next().is_some() {
                self.enemies.retain(|e| e.id != old);
                self.hazards.retain(|h| h.survives_shutdown(old, self.tick));
                self.log("unwind", json!({"id":old}));
            }
        }
        self.spawn(SPOOL, origin, None, 2, Design::for_kind(SPOOL, 1).hp);
        let spool = self.enemies.last_mut().unwrap();
        let next = spool.id;
        spool.hp = health.min(spool.max_hp);
        spool.change = 18;
        spool.cooldown = 17;
        self.log("spool", json!({"feed":feed,"id":next,"hp":health,"x":origin.0,"y":origin.1}));
    }

    /// A spool is braced against the floor. A rolling vault can flatten
    /// it instead of pushing it away. Resolve this before collision and
    /// damage, so a planted return can still be cut on its release tick.
    pub(crate) fn crush_spools(&mut self) {
        let Some(e) = self.enemies.iter().find(|e| e.kind == 37 && e.hp > 0 && e.phase == 2) else {
            return;
        };
        for post in self.enemies.iter().filter(|m| m.kind == SPOOL && m.hp <= 0) {
            self.hazards.retain(|h| h.survives_shutdown(post.id, self.tick));
        }
        let centre = e.pos;
        let reach = e.radius - 0.5;
        while let Some(post) = self
            .enemies
            .iter()
            .find(|e| e.kind == SPOOL && e.hp > 0 && e.change == 0 && centre.dist(e.pos) <= reach)
        {
            let id = post.id;
            let foot = post.pos;
            self.enemies.retain(|e| e.id != id);
            self.hazards.retain(|h| h.survives_shutdown(id, self.tick));
            let vault = self.enemies.iter_mut().find(|e| e.kind == 37).unwrap();
            vault.vulnerable = vault.vulnerable.max(61);
            let force = 90.min((vault.stability - 1).max(0));
            vault.stability -= force;
            self.log("overrun", json!({"id":id,"force":force,"x":foot.0,"y":foot.1}));
        }
    }
}

impl Attack {
    /// A live return follows a distant pilot for the first half of its
    /// windup. A second healthy return can draw the cable tight again
    /// from its own end after the first bearing locks.
    fn tripline(&mut self, from: V, point: V, seat: usize, delay: u32, feed: Option<u16>) {
        let axis = if point.dist(from) > 0.01 { (point - from).unit() } else { V(0., 1.) };
        self.put(Shape::Line, from, from + axis * 95., 3.63, 0., delay, 5, 1., 7.5);
        let h = self.casts.last_mut().unwrap();
        h.guide = Some((seat, h.impact - 19));
        h.feed = feed;
        h.aim_instrument(point);
    }

    pub(super) fn return_lines(
        &mut self,
        origin: &Enemy,
        aim: V,
        seat: usize,
        wind: u32,
        units: &[Enemy],
    ) {
        self.tripline(origin.pos, aim, seat, wind, None);
        if let Some(pair) = units.iter().find(|m| {
            m.kind == SPOOL && m.id != origin.id && m.hp > 0 && m.break_left == 0 && m.change == 0
        }) {
            self.tripline(pair.pos, aim, seat, wind + 16, Some(pair.id));
        }
    }
}

impl Game {
    /// During the lock interval the hauling wire lies at weapon height.
    /// A cut or shield strike facing the live drum shears it, letting a
    /// close-range pilot protect others without chasing a distant post.
    pub(crate) fn shear_lines(&mut self) {
        loop {
            let next = self.hazards.iter().find_map(|h| {
                if h.pattern != Tripline || self.tick > h.impact || self.tick <= h.guide?.1 {
                    return None;
                }
                self.team.iter().enumerate().find_map(|(i, p)| {
                    if !p.living() || p.class > 1 || p.stagger != 0 || !h.covers(p.pos) {
                        return None;
                    }
                    let c = p.cast?;
                    let active = matches!(c.op, Op::Primary | Op::Secondary | Op::Skill | Op::Ultimate)
                        && c.elapsed >= c.wind.max(1)
                        && c.elapsed < c.wind + c.active;
                    let aligned = c.op == Op::Ultimate || c.aim.dot((h.a - p.pos).unit()) >= 0.36;
                    (active && aligned).then_some((*h, i, p.pos))
                })
            });
            let Some((h, i, contact)) = next else { break };
            let spool = h.feed.unwrap_or(h.source);
            self.hazards.retain(|q| q.survives_shutdown(spool, self.tick));
            let Some(e) = self.enemies.iter_mut().find(|e| e.id == spool && e.hp > 0) else { continue };
            let damage = e.hp;
            e.hp = 0;
            self.team[i].stats.damage += damage as u32;
            self.team[i].stats.interrupts += 1;
            let p = contact.cm();
            self.log(
                "hit",
                json!({"agent":i,"amount":damage,"id":spool,"x":h.a.0,"y":h.a.1,
                "punish":false,"shear":true}),
            );
            self.contact(
                "shear",
                json!({"id":spool,"agent":i,"amount":damage,
                "x":p.0,"y":p.1,"to":h.a}),
                Some(&h),
            );
        }
    }
}
