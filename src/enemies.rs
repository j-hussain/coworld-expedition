use crate::{content::*, *};
use serde_json::json;

/// The three tracks are one third of a turn apart. Use the same snapped
/// octant interpolation as the rest of the movement rules, so phase change
/// commits the positions already seen on the radio. A full lap takes 32 s.
pub(crate) fn orbit(origin: V, tick: u32) -> [V; 3] {
    std::array::from_fn(|i| {
        let phase = (tick % 960 + 320 * i as u32) % 960;
        let k = (phase / 120) as usize;
        let f = (phase % 120) as f32 / 120.;
        let ray = (DIRS[k] * (1. - f) + DIRS[(k + 1) % 8] * f).unit();
        (origin + ray * [18.71, 20.12, 21.53][i]).snap()
    })
}

impl Enemy {
    // A traversable annulus remains behind a machine at the braking
    // limit. Longer assemblies need more room to rotate and come down.
    // This allowance never changes their hitboxes or attack reach.
    pub(crate) fn travel_pad(&self, arena: bool) -> f32 {
        if !arena {
            return self.radius;
        }
        if self.kind == 33 && self.phase == 1 {
            return 27.5;
        }
        self.radius
            + match self.kind {
                32 => 5.55,
                35 => 14.7,
                36 => 6.89,
                37 => 4.25,
                _ => 3.18,
            }
    }
    fn move_chassis(&mut self, delta: V, arena: bool) {
        let to = world::travel(self.pos, delta, arena, self.travel_pad(arena));
        if let Some(odometer) = &mut self.rolled {
            *odometer += to.dist(self.pos);
        }
        self.pos = to;
    }
}

impl Game {
    fn transform(&mut self, index: usize) {
        let e = &mut self.enemies[index];
        let (kind, id, pos) = (e.kind, e.id, e.pos);
        e.phase = 2;
        e.charge = 0;
        e.locked = 0;
        e.pattern = None;
        e.destination = None;
        e.break_left = 0;
        e.mark = 0;
        e.radius = Design::for_kind(kind, 2).radius;
        e.stability = e.max_stability;
        e.change = if e.major() { 77 } else { 32 };
        e.cooldown = 32;
        e.step = 0;
        self.hazards.retain(|h| h.source != id);
        self.log("phase", json!({"enemy":kind,"phase":2,"x":pos.0,"y":pos.1}));
        if kind == 37 {
            self.enemies[index].rolled = Some(0.);
        }
        if kind == 35 {
            // The keel anchors on impact. Its gun carriage retains its own
            // aim while the broadside, stern and flanks stay in place.
            self.enemies[index].braced = Some(self.enemies[index].face);
            self.enemies[index].vulnerable = self.enemies[index].vulnerable.max(78);
        }
        if kind == 33 || kind == 37 {
            let group: &[u8] = if kind == 33 { &[38, 39, 40] } else { &[43, 43] };
            for (i, &k) in group.iter().enumerate() {
                let p = if kind == 33 {
                    orbit(pos, self.tick)[i]
                } else {
                    (pos + DIRS[1 + 3 * i] * 18.).limit(43.)
                };
                self.module(k, p, 60 + i as u32 * 16);
            }
        }
        if (FINAL..MODULE).contains(&kind) {
            self.reconfigure(index);
        }
        // A regional machine cycles its new tool as the armature opens.
        // Its next use is an ordinary commitment that can be staggered.
        if (RANK_NIGHT..FINAL).contains(&kind) {
            let operator = self.enemies[index].focus;
            let seat = if self.team[operator].living() {
                operator
            } else {
                self.team.iter().position(Player::living).unwrap_or(0)
            };
            self.wind_up(index, Design::for_kind(kind, 2).moves[0], seat);
        }
    }
    fn module(&mut self, k: u8, pos: V, delay: u32) {
        let scale = self.setup.profile.pacing().durability[2];
        self.spawn(k, pos, None, k % 3, (Design::for_kind(k, 1).hp as f32 * scale) as i32);
        self.enemies.last_mut().unwrap().cooldown = delay;
    }
    fn support(&mut self, n: usize) {
        let e = &self.enemies[n];
        let (pos, id) = (e.pos, e.id);
        let ally = self
            .enemies
            .iter()
            .enumerate()
            .filter(|(j, e)| *j != n && e.hp > 0 && e.pos.dist(pos) < 37.)
            .min_by_key(|(_, e)| e.hp * 100 / e.max_hp)
            .map(|(i, _)| i);
        if let Some(ally) = ally {
            let e = &mut self.enemies[ally];
            let amount = if e.major() { 92 } else { 35 };
            e.hp = (e.hp + amount).min(e.max_hp);
            e.support = 80;
            let info = json!({"source":id,"to":e.id,"from":pos.cm(),"pos":e.pos.cm()});
            self.log("link", info);
        }
    }
    pub(crate) fn think(&mut self) {
        let arena = self.arena();
        let now = self.tick;
        if self.stage.day() {
            self.haul();
        }
        if arena && self.enemies.iter().any(|e| e.kind == CLAMP) {
            self.capstan();
        }
        if arena && self.setup.boss == 3 && now == self.since + 30 {
            self.module(41, V(-21., -5.), 65);
            self.module(42, V(21., -5.), 122);
        }
        self.restart_pressure();
        let links = self
            .enemies
            .iter()
            .filter(|e| (MODULE..TENDER).contains(&e.kind) && e.hp > 0 && e.break_left == 0)
            .count();
        if let Some(b) =
            self.enemies.iter().find(|e| e.major() && e.hp > 0 && e.break_left == 0 && e.change == 0)
        {
            let gap = match (self.stage, b.phase) {
                (Stage::Night1, 1) => 0,
                (Stage::Night1, _) => 222,
                (Stage::Night2, 1) => 204,
                (Stage::Night2, _) => 157,
                (_, 1) => 162,
                (_, _) => FINAL_AUX_TICKS,
            };
            if gap > 0 && (now - self.since).is_multiple_of(gap) {
                self.secondary_pressure();
            }
        }
        let mut alert = Vec::new();
        for n in 0..self.enemies.len() {
            let e = &mut self.enemies[n];
            if e.hp <= 0 {
                continue;
            }
            // Even a stationary clamp or a reconfiguring chamber loses
            // residual charge on the same clock as a mobile machine.
            for timer in &mut e.state {
                *timer = timer.saturating_sub(1);
            }
            if e.vent.is_some_and(|(_, _, end)| now >= end) {
                e.vent = None;
            }
            if e.kind == CLAMP {
                continue;
            }
            if e.phase == 1 && reconfigures(e.kind) && e.hp * 100 <= e.max_hp * 53 {
                self.transform(n);
                continue;
            }
            if e.change > 0 {
                if e.braced.is_some() {
                    if let Some((end, frames)) = e.destination {
                        e.pos = if frames <= 1 {
                            end
                        } else {
                            (e.pos + (end - e.pos) * (1. / frames as f32)).snap()
                        };
                        e.destination = if frames <= 1 { None } else { Some((end, frames - 1)) };
                    }
                }
                if (RANK_NIGHT..FINAL).contains(&e.kind) {
                    e.charge = e.charge.saturating_sub(1);
                    e.locked = e.locked.saturating_sub(1);
                    e.cooldown = e.cooldown.saturating_sub(1);
                }
                e.change -= 1;
                continue;
            }
            if e.kind == 33 && e.phase == 2 && links > 0 || e.kind == 35 && e.phase == 1 && links > 0 {
                e.support = 3;
            }
            for t in [&mut e.mark, &mut e.vulnerable, &mut e.support] {
                *t = t.saturating_sub(1)
            }
            if e.break_left > 0 {
                e.break_left -= 1;
                if e.break_left == 0 {
                    e.stability = e.max_stability;
                }
                continue;
            }
            if let Some((who, remaining)) = e.provoke {
                e.provoke = if remaining > 1 { Some((who, remaining - 1)) } else { None };
            }
            let mut target = 0;
            let mut closest = f32::MAX;
            for (i, p) in self.team.iter().enumerate() {
                if p.living() && p.travel.is_none() {
                    let d = (p.pos - e.pos).len2();
                    if d < closest {
                        target = i;
                        closest = d;
                    }
                }
            }
            let d = Design::for_kind(e.kind, e.phase);
            if !e.aggro {
                let threshold = if e.kind >= 12 { 24. } else { 18. };
                if closest > threshold * threshold {
                    if d.speed > 0. && now.is_multiple_of(3) && closest < 4900. {
                        let goal = e.home + DIRS[((now / 119 + e.id as u32) % 8) as usize] * 4.2;
                        let dir = (goal - e.pos).unit();
                        e.face = dir.cm();
                        e.pos = world::travel(e.pos, dir * 0.115, false, e.radius);
                        e.base = world::support(e.pos, e.base);
                    }
                    continue;
                }
                e.aggro = true;
            }
            if let Some(site) = e.site {
                if closest > 48. * 48. || e.pos.dist(e.home) > 46. {
                    e.sleep += 1;
                    if e.locked > 0 || e.charge > 0 || e.links > 0 {
                        self.hazards.retain(|h| h.survives_shutdown(e.id, now));
                    }
                    e.charge = 0;
                    e.locked = 0;
                    e.pattern = None;
                    e.destination = None;
                    e.face = (e.home - e.pos).unit().cm();
                    e.pos = world::travel(e.pos, e.face * 0.28, false, e.radius);
                    if e.sleep >= 90 || e.pos.dist(e.home) < 0.4 {
                        e.aggro = false;
                        e.hp = e.max_hp;
                        e.base = world::surface(e.home);
                        e.stability = e.max_stability;
                        e.cooldown = 26;
                        e.sleep = 0;
                        e.pos = e.home;
                        e.phase = 1;
                        e.radius = Design::for_kind(e.kind, 1).radius;
                        e.state = [0; 3];
                        e.state_by = [3; 3];
                        e.provoke = None;
                        e.vulnerable = 0;
                        e.mark = 0;
                        e.support = 0;
                    }
                    continue;
                }
                e.sleep = 0;
                if !alert.contains(&site) {
                    alert.push(site);
                }
            }
            e.cooldown = e.cooldown.saturating_sub(1);
            e.locked = e.locked.saturating_sub(1);
            if e.charge > 0 {
                e.charge -= 1;
                if e.charge == 0 {
                    if e.kind >= 12
                        && !matches!(e.pattern, Some(Pattern::Rush | Pattern::Vents | Pattern::Blowdown))
                    {
                        e.vulnerable = e.vulnerable.max(if e.kind == 34 { 27 } else { 15 });
                    }
                    if e.pattern == Some(Pattern::Mend) {
                        self.support(n);
                    }
                }
                continue;
            }
            if let Some((end, frames)) = e.destination {
                let next = (end - e.pos) * (1. / frames as f32);
                e.move_chassis(next, arena);
                e.destination = if frames <= 1 { None } else { Some((end, frames - 1)) };
                continue;
            }
            if e.locked > 0 || closest == f32::MAX {
                continue;
            }
            let major = e.major();
            if e.cooldown == 0 || !self.team[e.focus].living() {
                if let Some((who, _)) = e.provoke.filter(|(who, _)| self.team[*who].living()) {
                    target = who;
                } else if e.kind == SPOOL {
                    target = self
                        .team
                        .iter()
                        .enumerate()
                        .filter(|(_, p)| p.living())
                        .max_by_key(|(_, p)| (p.pos.dist(e.pos) * 100.) as i32)
                        .map_or(target, |(i, _)| i);
                } else if major || (MODULE..TENDER).contains(&e.kind) {
                    // Alternate pressure between closest, distant and exposed seats.
                    let criteria = (e.step + e.id as u32) % 4;
                    if criteria != 0 {
                        target = self
                            .team
                            .iter()
                            .enumerate()
                            .filter(|(_, p)| p.living())
                            .max_by_key(|(i, p)| match criteria {
                                1 => (p.pos.dist(e.pos) * 10.) as i32,
                                2 => ((i + e.step as usize) % 3) as i32,
                                _ => p.busy as i32 + if p.hp < p.max_hp / 2 { 20 } else { 0 },
                            })
                            .map_or(target, |(i, _)| i);
                    }
                }
                e.focus = target;
            } else if major {
                target = e.focus;
            }
            let p = self.team[target].pos;
            let distance = e.pos.dist(p);
            let direction = (p - e.pos).unit();
            if e.cooldown == 0
                && (distance <= e.radius + d.reach || major || d.speed == 0. && e.tow.is_none())
            {
                let mut pattern = d.moves[e.step as usize % d.moves.len()];
                if distance > e.radius + 14.
                    && matches!(pattern, Pattern::Cut | Pattern::Sweep | Pattern::Slam | Pattern::Hammer)
                {
                    pattern = if e.braced.is_some() { Pattern::Salvo } else { Pattern::Rush };
                }
                self.wind_up(n, pattern, target);
                continue;
            }
            e.face = direction.cm();
            // The lens needs a fixed optical axis during its exposure.
            let anchored = e.kind == 34
                && e.phase == 2
                && self.hazards.iter().any(|h| h.pattern == Pattern::Lens && h.end >= now);
            if d.speed > 0. && !anchored {
                let prefer = if d.reach < 10. {
                    2.1
                } else if major {
                    6.
                } else {
                    d.reach * 0.46
                };
                let tangent = if e.id.is_multiple_of(2) { 1. } else { -1. };
                let mut movement = if distance > prefer + e.radius {
                    direction
                } else if d.reach >= 15. && distance < e.radius + 3. && !major {
                    -direction * 0.6
                } else if major || (MODULE..TENDER).contains(&e.kind) {
                    direction.perpendicular() * (tangent * 0.68)
                } else {
                    V::ZERO
                };
                if major && !arena && e.home.dist(e.pos) > 18. {
                    movement = (e.home - e.pos).unit();
                }
                e.move_chassis(movement * (d.speed / HZ as f32), arena);
            }
            if e.cooldown <= d.gap / 2 {
                e.pattern = None;
            }
            if now > e.hit_at + 210 && e.stability < e.max_stability && now.is_multiple_of(3) {
                e.stability += 1;
            }
        }
        if arena && self.setup.boss == 5 {
            self.crush_spools();
            self.shear_lines();
        }
        if self.stage.day() {
            self.camp_defences();
        }
        if !alert.is_empty() {
            for e in &mut self.enemies {
                if e.site.is_some_and(|s| alert.contains(&s)) {
                    e.aggro = true
                }
            }
        }
    }
}
