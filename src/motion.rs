//! Kinematics shared by the authority and the rendering-only browser preview.
//! This module doesn't apply hits, grant equipment or run enemy behaviour.
use crate::{content::button, *};
impl Player {
    pub(crate) fn nearest(
        &self,
        a: &Input,
        targets: impl Iterator<Item = (u16, V, f32)>,
    ) -> Option<(u16, V)> {
        targets
            .filter(|(id, _, _)| a.target.is_none_or(|picked| *id == picked))
            .min_by_key(|(_, pos, radius)| ((self.pos.dist(*pos) - *radius) * 100.) as i32)
            .map(|(id, pos, _)| (id, pos))
    }
    pub(crate) fn launch(&mut self, to: V) {
        self.impulse = None;
        self.travel = Some((self.pos, to, 0));
        self.busy = world::rail_ticks(to);
        self.invuln = self.invuln.max(self.busy);
        self.face = (to - self.pos).unit();
    }
    pub(crate) fn commit(
        &mut self,
        a: Input,
        tick: u32,
        enemy: Option<(u16, V)>,
        site: Option<u16>,
        ally: Option<V>,
    ) {
        let p = self;
        let (mut aim, mut pos) = (p.face.unit(), p.pos);
        if aim.len2() < 0.5 {
            aim = V(0., -1.);
        }
        let helping = matches!(a.op, Op::Revive | Op::Supply) || p.class == 5 && a.op == Op::Secondary;
        let mut target = a.target;
        if helping {
            target = None;
            pos = ally.unwrap_or(p.pos);
            if pos.dist(p.pos) > 0.01 {
                aim = (pos - p.pos).unit();
            }
        }
        let (wind, active, recovery) = if let Some(k) = button(a.op) {
            let spec = p.ability(k);
            if helping {
                // A link follows the specified pilot, never a nearby machine.
            } else if let Some(point) = a.aim {
                let delta = point - p.pos;
                if delta.len2() > 0.0001 {
                    aim = delta.unit()
                }
                pos = p.pos + delta.limit(spec.reach);
            } else if k < 4 {
                if let Some((id, point)) = enemy {
                    if point.dist(p.pos) > 0.01 {
                        aim = (point - p.pos).unit()
                    }
                    pos = point;
                    target = Some(id);
                } else {
                    pos = p.pos + aim * spec.reach;
                }
            } else if a.dir.len2() > 0.01 {
                aim = a.dir.unit();
            }
            p.energy = (p.energy - spec.cost).max(0);
            p.cd[k] = spec.cd; // The primary drive draws down continuously. Committing to a
                               // slower tool gives the drive more time to recover underneath it.
            p.fatigue = match k {
                4 => 24,
                0 => 11,
                1..=3 => 6,
                _ => 8,
            };
            if k == 4 {
                p.invuln = p.invuln.max(if p.class == 1 { 14 } else { 11 });
                p.dodge_at = tick;
            }
            if k == 1 && p.class == 0 {
                p.guard = spec.active + 1;
                p.counter = 0;
            }
            (spec.wind, spec.active, spec.recovery)
        } else if a.op == Op::Supply {
            (12, 1, 7)
        } else if a.op == Op::Recall {
            target = site;
            (72, 1, 8)
        } else if a.op == Op::Use {
            target = site;
            (12, 1, 4)
        } else {
            (if p.has(6) { 28 } else { 49 }, 1, 8)
        };
        p.contacts.clear();
        p.loadout.clone_from(&p.gear);
        p.face = aim.cm();
        p.busy = wind + active + recovery;
        p.stats.acted += 1;
        p.cast = Some(Cast {
            op: a.op,
            elapsed: 0,
            wind,
            active,
            total: p.busy,
            target,
            ally: a.ally,
            aim: aim.snap(),
            pos: pos.snap(),
        });
    }
    // Momentum is independent of an operational chassis. Weather can
    // disable the pilot, but cannot deposit one inside a tower or deck.
    pub(crate) fn ride(&mut self) {
        let p = self;
        if let Some((from, to, t)) = p.travel {
            let total = world::rail_ticks(to);
            let t = t + 1;
            let f = t as f32 / total as f32;
            p.pos = if t == total { to } else { (from + (to - from) * f).snap() };
            p.lift = (t * (total - t)) as f32 / 15.;
            p.travel = if t < total { Some((from, to, t)) } else { None };
        }
    }
    pub(crate) fn drive<'a>(
        &mut self,
        input: &Input,
        tick: u32,
        arena: bool,
        bodies: impl Iterator<Item = (V, f32, f32, Option<&'a crate::hull::Hull>)>,
    ) -> Option<Cast> {
        let p = self;
        if p.travel.is_some() {
            p.ride();
            return None;
        }
        let c = p.cast.map(|mut c| {
            c.elapsed += 1;
            c
        });
        p.cast = c.filter(|c| c.elapsed < c.total);
        let mut delta = input.dir.limit(1.);
        let mut speed = 7.9;
        let moving = delta.len2() > 0.02;
        if p.stagger > 0 {
            speed = 0.
        } else if let Some(c) = c {
            match c.op {
                Op::Dodge => {
                    speed = if c.elapsed <= c.active { 17.8 } else { 4.6 };
                    if c.elapsed <= c.active {
                        delta = c.aim;
                    }
                }
                Op::Jump => {
                    let f = (c.elapsed as f32 / c.active as f32).min(1.);
                    p.lift = f * (1. - f) * 10.;
                    speed = 11.9;
                }
                Op::Revive | Op::Repair | Op::Use | Op::Supply | Op::Recall => speed = 0.,
                _ => {
                    speed = if p.class == 1 {
                        3.9
                    } else if p.class == 3 {
                        1.
                    } else {
                        2.55
                    };
                    // The recoil slide starts *after* the committed shell
                    // has left. Treads brake it over a short, fixed stroke.
                    // A wall, edge or machine can arrest the carriage.
                    if p.class == 3 && c.elapsed > c.wind && c.elapsed <= c.wind + 7 {
                        let kick = match c.op {
                            Op::Secondary => 18.,
                            Op::Skill => 10.,
                            Op::Ultimate => 24.,
                            _ => 11.,
                        };
                        let back = (c.elapsed - c.wind) as f32;
                        speed = kick * (8. - back) / 7.;
                        delta = -c.aim;
                    } else if p.class == 1 && c.op == Op::Skill && c.elapsed <= c.active + c.wind {
                        speed = 23.;
                        delta = c.aim;
                    } else if p.class == 0 && c.op == Op::Skill && c.elapsed <= c.wind {
                        speed = 14.;
                        delta = c.aim;
                    } else if p.class <= 1 && c.op == Op::Primary && c.elapsed < c.wind {
                        speed = 6.4;
                        delta = c.aim;
                    }
                }
            }
        } else if moving {
            p.face = delta.unit().cm();
            if input.sprint && p.energy >= 2 {
                speed = 13.8;
                if tick.is_multiple_of(3) {
                    p.energy -= 1
                }
                p.fatigue = 5;
            }
        }
        if p.fatigue == 0 && tick.is_multiple_of(2) && p.guard == 0 {
            p.energy = (p.energy + 1).min(100)
        }
        if !arena && p.lift < 0.8 && moving {
            if world::spillway(p.pos) {
                speed *= 0.53
            }
            if p.cast.is_none() {
                let grade = (world::support(p.pos + delta * 1.75, p.base + p.drop) - p.base) * 0.57143;
                speed *= 1. - (grade * 0.34).clamp(-0.17, 0.44);
            }
        }

        p.pos = world::travel(p.pos, delta * (speed / HZ as f32), arena, 0.72);
        // A pressure wave or tractor winds down over several steps. The
        // collision solver sees each stroke, even against a small chassis.
        // Spend blocked motion too. There is no stored energy behind a wall.
        if let Some(left) = p.impulse {
            let shift = left.limit((left.len() * 0.38).clamp(0.24, 0.95));
            p.pos = world::travel(p.pos, shift, arena, 0.72);
            let rest = (left - shift).snap();
            p.impulse = (rest.len2() > 0.0001).then_some(rest);
        }
        if let Some((_, foot, radius, release)) = p.tether {
            if tick < release {
                // The capstan can only pull in a short length per tick.
                // A dodge still has its invulnerable frames under tension.
                let offset = foot - p.pos;
                let pull = (offset.len() - radius).clamp(0., 0.53);
                if pull > 0. {
                    p.pos = world::travel(p.pos, offset.unit() * pull, arena, 0.72);
                }
            }
        }
        for (pos, base, radius, wreck) in bodies {
            if let Some(hull) = wreck {
                p.pos = hull.separate(p.pos, 0.72);
                continue;
            }
            if (p.height() - base).abs() > radius * 1.2 + 2.2
                || (pos - p.pos).len2() > (radius + 0.7) * (radius + 0.7)
            {
                continue;
            }
            let v = (p.pos - pos).unit();
            p.pos = world::travel(pos, v * (radius + 0.7), arena, 0.72);
        }

        c
    }
    pub(crate) fn elevation(&mut self, old: V, arena: bool) {
        let p = self;
        let delta = p.pos - old;
        let jumped = delta.len2() > 16.;
        p.velocity = if p.travel.is_some() {
            delta * HZ as f32
        } else if jumped {
            V::ZERO
        } else {
            (delta * HZ as f32).limit(28.)
        };
        if p.living() && !jumped && p.travel.is_none() {
            p.stats.movement += (delta.len() * 100.) as u32
        }
        if arena {
            p.base = 0.;
            p.drop = 0.;
            p.fall_speed = 0.;
            return;
        }
        let y = p.base + p.drop;
        if jumped || p.travel.is_some() {
            p.base = world::surface(p.pos);
            p.drop = 0.;
            p.fall_speed = 0.;
            if let Some((from, to, n)) = p.travel {
                // A ballistic rail is independent of the relief it overflies.
                // Constant effective acceleration on every line.
                let total = world::rail_ticks(to);
                let f = n as f32 / total as f32;
                let arc = world::surface(from) * (1. - f)
                    + world::surface(to) * f
                    + (n * (total - n)) as f32 / 15.;
                p.lift = (arc - p.base).max(0.1);
            }
            return;
        }
        p.base = world::support(p.pos, y + p.lift);
        if y > p.base + 1.25 || p.drop > 0. {
            p.fall_speed = (p.fall_speed + 1.38).min(36.);
            p.drop = (y - p.base - p.fall_speed / HZ as f32).max(0.);
        }
        if p.drop == 0. {
            p.fall_speed = 0.
        }
    }
}
