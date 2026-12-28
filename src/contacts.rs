//! Short range contact constraints. All pairs are visited in stable slot or
//! spawn order. Teammates yield to each other without blocking traversal routes.
use crate::{content::Design, world, Game, Op, Player, DIRS, V};

fn radius(p: &Player) -> f32 {
    if !p.living() {
        return 0.85;
    }
    [1.42, 1.22, 1.06, 1.48, 1.18, 1.3][p.class as usize]
}
fn inverse_mass(p: &Player) -> f32 {
    if !p.living()
        || p.guard > 0
        || p.cast
            .is_some_and(|c| matches!(c.op, Op::Revive | Op::Use | Op::Recall | Op::Repair | Op::Supply))
    {
        return 0.;
    }
    if p.cast.is_some_and(|c| c.op == Op::Dodge) {
        return 0.12;
    }
    [0.52, 1., 0.98, 0.61, 0.88, 0.89][p.class as usize]
}
fn overlap(a: V, b: V, r: f32, key: usize) -> V {
    let v = b - a;
    if v.len2() >= r * r {
        return V::ZERO;
    }
    let d = v.len();
    if d < 0.001 {
        return DIRS[key % 8] * r;
    }
    v * ((r - d) / d)
}
impl Game {
    pub(crate) fn separate(&mut self) {
        let arena = self.arena();
        // A synchronized reboot can put the entire crew on a station's
        // centre. Bias the first contact normals outwards in three directions.
        let origin = self.team[0].pos;
        if self.team.iter().all(|p| p.living() && p.travel.is_none() && p.pos.dist(origin) < 0.25) {
            for (p, v) in self.team.iter_mut().zip([V(-0.866, 0.5), V(0., -1.), V(0.866, 0.5)]) {
                p.pos = world::travel(p.pos, v * 0.24, arena, 0.72);
            }
        }
        for pass in 0..2 {
            for i in 0..3 {
                if self.team[i].travel.is_some() {
                    continue;
                }
                for j in i + 1..3 {
                    let (a, b) = (&self.team[i], &self.team[j]);
                    if b.travel.is_some() || (a.height() - b.height()).abs() > 2.05 {
                        continue;
                    }
                    let v = overlap(a.pos, b.pos, radius(a) + radius(b), i * 3 + j);
                    if v == V::ZERO {
                        continue;
                    }
                    let wa = inverse_mass(a);
                    let wb = inverse_mass(b);
                    let delta = v * (0.83 / (wa + wb).max(0.1));
                    let (a, b) = (a.pos, b.pos);
                    if wa > 0. {
                        self.team[i].pos = world::travel(a, -delta * wa, arena, 0.72);
                    }
                    if wb > 0. {
                        self.team[j].pos = world::travel(b, delta * wb, arena, 0.72);
                    }
                }
                let p = &mut self.team[i];
                if !p.living() {
                    // A disabled pilot underneath the landing keel must
                    // remain reachable for a rescue after the crash.
                    if arena && self.setup.boss == 3 {
                        if let Some(hull) = self.enemies.iter().find_map(|e| e.wreck()) {
                            p.pos = hull.separate(p.pos, 1.);
                        }
                    }
                    continue;
                }
                for e in &self.enemies {
                    if e.hp <= 0 || !e.aggro || (p.height() - e.base).abs() > e.radius * 1.2 + 2.2 {
                        continue;
                    }
                    if let Some(hull) = e.wreck() {
                        p.pos = hull.separate(p.pos, 0.72);
                        continue;
                    }
                    let v = overlap(e.pos, p.pos, e.radius + 0.72, e.id as usize + i);
                    if v != V::ZERO {
                        p.pos = world::travel(p.pos, v, arena, 0.72);
                    }
                }
            }
            if pass == 0 {
                self.move_apart(arena)
            }
        }
    }
    fn move_apart(&mut self, arena: bool) {
        for i in 0..self.enemies.len() {
            if !self.enemies[i].aggro || self.enemies[i].hp <= 0 {
                continue;
            }
            let (left, right) = self.enemies.split_at_mut(i + 1);
            let a = &mut left[i];
            for b in right {
                if !b.aggro || b.hp <= 0 || (a.base - b.base).abs() > a.radius + b.radius {
                    continue;
                }
                let v = overlap(
                    a.pos,
                    b.pos,
                    (a.radius + b.radius) * 0.98 + 0.23,
                    a.id as usize + b.id as usize,
                );
                if v == V::ZERO {
                    continue;
                }
                let yield_rate = |e: &crate::Enemy| {
                    if e.locked > 0
                        || e.charge > 0
                        || e.destination.is_some()
                        || e.break_left > 0
                        || e.major()
                        || Design::for_kind(e.kind, e.phase).speed == 0.
                    {
                        0.
                    } else {
                        1. / e.radius
                    }
                };
                let wa = yield_rate(a);
                let wb = yield_rate(b);
                let delta = v.limit(0.48) * (1. / (wa + wb).max(0.05));
                if wa > 0. {
                    a.pos = world::travel(a.pos, -delta * wa, arena, a.travel_pad(arena));
                }
                if wb > 0. {
                    b.pos = world::travel(b.pos, delta * wb, arena, b.travel_pad(arena));
                }
            }
        }
    }
    pub(crate) fn update_elevation(&mut self, previous: [V; 3]) {
        let arena = self.arena();
        for (p, old) in self.team.iter_mut().zip(previous) {
            p.elevation(old, arena);
        }
        for e in &mut self.enemies {
            if arena {
                e.base = 0.
            } else if e.aggro {
                e.base = world::support(e.pos, e.base)
            }
        }
    }
}
