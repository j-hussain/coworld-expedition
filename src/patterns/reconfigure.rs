//! Geometry and release dates of the six mechanical transitions. The same
//! warning stream is used for ordinary attacks and every beat of a collapse.
use super::*;

const CHANGE: u32 = 77;
use crate::hull::{keel, Hull, FALL};

// The forward axis in the survey is (sin(yaw), cos(yaw)). The transverse
// direction is the negative perpendicular of the forward axis.
const SKIRT: [(f32, f32); 11] = [
    (0.5, 0.8660254),
    (0.8660254, 0.5),
    (1., 0.),
    (0.8660254, -0.5),
    (0.5, -0.8660254),
    (0., -1.),
    (-0.5, -0.8660254),
    (-0.8660254, -0.5),
    (-1., 0.),
    (-0.8660254, 0.5),
    (-0.5, 0.8660254),
];

fn commitment(e: &mut Enemy, now: u32, pattern: Pattern, delay: u32) {
    e.charge = delay;
    e.locked = delay + 6;
    e.cooldown = delay + 36;
    e.timing = [now, now + delay];
    e.pattern = Some(pattern);
    e.destination = None;
}

impl Game {
    pub(crate) fn reconfigure(&mut self, index: usize) {
        let e = &mut self.enemies[index];
        let p = e.pos;
        let front = if e.face.len2() > 0.001 { e.face.unit() } else { V(0., 1.) };
        let right = -front.perpendicular();
        let kind = e.kind;
        let mut seq = Attack {
            tick: self.tick,
            id: e.id,
            pattern: Jettison,
            power: 38,
            aff: e.affinity,
            casts: vec![],
        };
        match kind {
            32 => {
                // Fasteners burst in four banks. The forward gun port
                // leaves a lane in the ellipse of falling armour.
                seq.aff = 2;
                for (i, &(s, c)) in SKIRT.iter().enumerate() {
                    let panel = i as u32 + 1;
                    let d = 16.63 + (panel % 3) as f32;
                    let here = p + right * (d * s * 1.411) + front * (d * c);
                    seq.disk(here, 4.35, 55 + 3 * (panel % 4), 0.92);
                }
                seq.put(Shape::Low, p, V::ZERO, 14.75, 0., 72, 3, 0.81, -5.);
                e.vulnerable = e.vulnerable.max(50);
            }
            33 => {
                // Each freed satellite discharges on a different beat.
                // Its own stability break is enough to cut the live link.
                seq.pattern = Link;
                seq.aff = 1;
                for m in &mut self.enemies {
                    if !(38..=40).contains(&m.kind) {
                        continue;
                    }
                    let delay = 49 + u32::from(m.kind - 38) * 11;
                    commitment(m, self.tick, Link, delay);
                    m.face = (p - m.pos).unit().cm();
                    seq.id = m.id;
                    seq.line(m.pos, p, 2.72, delay, 0.92);
                }
            }
            34 => {
                // The opening shell first sweeps the outer gallery, then
                // discharges along the ground inside the new aperture.
                seq.pattern = Inversion;
                seq.aff = 1;
                seq.put(Shape::Ring, p, V::ZERO, 42., 19., 45, 5, 1.08, -3.);
                seq.put(Shape::Low, p, V::ZERO, 22., 0., 71, 5, 0.93, -4.);
                e.vulnerable = e.vulnerable.max(61);
            }
            35 => {
                seq.pattern = Keel;
                seq.aff = 2;
                // The visible deck has an offset of 1.226 radians. Its
                // landing silhouette is a capsule plus a low pressure wave.
                let axis = keel(front);
                let (landing, outline) = Hull::landing(p, front);
                e.hull = Some(Box::new(outline));
                if p != landing {
                    e.destination = Some((landing, FALL));
                }
                let keel_start = landing + axis.perpendicular() * 1.44;
                seq.line(keel_start - axis * 24.5, keel_start + axis * 22.5, 15.82, FALL, 1.41);
                seq.put(Shape::Low, landing, V::ZERO, 35.5, 0., FALL + 10, 3, 0.81, -5.);
                seq.aff = 0;
                seq.pattern = Capacitor;
                for b in &mut self.enemies {
                    if !matches!(b.kind, 41 | 42) || b.hp <= 0 {
                        continue;
                    }
                    self.hazards.retain(|h| h.source != b.id || h.impact <= self.tick);
                    // A battery already staggered at loss of lift cannot
                    // discharge. A functional battery can still be stopped.
                    b.pattern = None;
                    b.charge = 0;
                    b.locked = CHANGE;
                    b.destination = None;
                    b.cooldown = CHANGE + 50;
                    if b.break_left > 0 {
                        continue;
                    }
                    let delay = 54 + u32::from(b.kind - 41) * 7;
                    commitment(b, self.tick, Capacitor, delay);
                    // Existing batteries receive their think step on this
                    // tick, whereas new orbital satellites start next tick.
                    b.charge += 1;
                    seq.id = b.id;
                    seq.disk(b.pos, 16.3, delay, 1.);
                    seq.pool(b.pos, 6.1, delay + 3);
                }
            }
            36 => {
                // The iron bands become airborne. A magnetic draw then
                // drags the middle ring onto the hot empty firing bed.
                seq.pattern = Vortex;
                seq.aff = 1;
                seq.put(Shape::Ring, p, V::ZERO, 43., 18., 34, 3, 0.56, 9.);
                seq.put(Shape::Ring, p, V::ZERO, 22., 8., 52, 3, 0.52, 7.5);
                seq.aff = 0;
                seq.disk(p, 15., 73, 1.23);
                seq.pool(p, 9., 74);
            }
            37 => {
                // The four tilted supports are rooted in world space.
                // They drop across the diagonals while the vault detaches.
                e.face = V(0., 1.);
                seq.pattern = Fracture;
                seq.aff = 2;
                for sign in [-1., 1.] {
                    for (side, axis) in
                        [V(0.8232 * sign, 0.5678), V(0.6828 * sign, -0.7306)].into_iter().enumerate()
                    {
                        let delay = 48 + 9 * side as u32 + if sign > 0. { 5 } else { 0 };
                        seq.line(p + axis * 9.1, p + axis * 32.9, 4.11, delay, 1.06);
                    }
                }
                seq.put(Shape::Low, p, V::ZERO, 17.8, 0., 73, 3, 0.84, -5.);
            }
            _ => return,
        }
        for mut h in seq.casts {
            self.sequence += 1;
            h.id = self.sequence;
            self.hazards.push(h);
        }
    }

    /// The crash removes surviving batteries. Only those actually destroyed
    /// by the crew pass through normal salvage and destabilise the hull.
    pub(crate) fn wreck_batteries(&mut self) {
        if !self.enemies.iter().any(|e| e.kind == 35 && e.phase == 2 && e.change == CHANGE - FALL) {
            return;
        }
        let mut lost = vec![];
        self.enemies.retain(|e| {
            if e.hp > 0 && matches!(e.kind, 41 | 42) {
                lost.push((e.id, e.kind, e.pos));
                return false;
            }
            true
        });
        for (id, kind, at) in lost {
            self.hazards.retain(|h| h.source != id || h.impact <= self.tick);
            self.log("wreck", json!({"id":id,"enemy":kind,"x":at.0,"y":at.1}));
        }
    }
}
