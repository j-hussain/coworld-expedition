//! Auxiliary machinery has its own slower clock. Its aim is fixed at the
//! moment of announcement, even if the player moves during the warning.
use super::*;

impl Game {
    pub(crate) fn secondary_pressure(&mut self) {
        let Some(e) = self.enemies.iter().find(|e| e.major()) else { return };
        let Some((seat, target)) = self
            .team
            .iter()
            .enumerate()
            .filter(|(_, p)| p.living())
            .max_by_key(|(_, p)| (p.pos.dist(e.pos) * 100.) as i32)
        else {
            return;
        };
        let a = e.pos;
        let b = target.pos;
        let f = (b - a).unit();
        let tangent = f.perpendicular();
        let second = e.phase == 2;
        let lead = target.velocity.limit(9.);
        let mut t = Attack {
            tick: self.tick,
            id: e.id,
            pattern: Beam,
            power: if self.arena() { 28 } else { 22 },
            aff: e.affinity,
            casts: vec![],
        };
        match e.kind {
            // Precipia. Paired beams, two moving axes, three-way ranging.
            20 => {
                for sign in [-1., 1.] {
                    t.line(a + tangent * (5.6 * sign), b + f * 11., 1.73, 27, 0.9);
                }
                if second {
                    t.disk(b + lead * 0.73, 4.82, 41, 0.86)
                }
            }
            21 => {
                t.pattern = Orbit;
                for i in 0..2 {
                    let centre = if i == 0 { b } else { a + f * 14. };
                    let axis = if i == 0 { tangent } else { f };
                    t.line(centre - axis * 31., centre + axis * 31., 2.35, 30 + i * 12, 0.84);
                }
                if second {
                    t.ring(a, e.radius, e.radius + 5., 54)
                }
            }
            22 => {
                t.pattern = Satellite;
                for i in 0..3 {
                    let origin = self.center + DIRS[[0, 3, 5][i]] * 39.;
                    let p = if self.team[i].living() { self.team[i].pos } else { b };
                    t.line(origin, p + (p - origin).unit() * 8., 1.9, 28 + i as u32 * 6, 0.74);
                }
                if second {
                    t.disk(b, 7., 52, 1.)
                }
            }
            // HEV-128B. Offset cutting rows, return flow, pressure drop.
            23 => {
                t.pattern = Sweep;
                for j in -1..=1 {
                    let origin = b + tangent * (j as f32 * 10.);
                    t.line(origin - f * 40., origin + f * 12., 2.8, 26 + (j + 1) as u32 * 5, 0.79);
                }
                if second {
                    t.put(Shape::Low, a, V::ZERO, 18., 0., 49, 4, 0.84, -3.5)
                }
            }
            24 => {
                t.pattern = Flood;
                t.put(Shape::Disk, b, V::ZERO, 12., 0., 28, 4, 0.61, 5.);
                t.pool(b, 5.8, 38);
                if second {
                    t.ring(b, 6., 14.5, 52)
                }
            }
            25 => {
                t.pattern = Surge;
                t.put(Shape::Low, b, V::ZERO, 11., 0., 31, 6, 0.94, -5.1);
                if second {
                    for sign in [-1., 1.] {
                        let p = b + tangent * (sign * 9.);
                        t.put(Shape::Line, p - f * 55., p + f * 11., 2.3, 0., 46, 3, 0.83, 5.);
                    }
                }
            }
            // Soots. Alternating press plates, paired winches, pressure vents.
            26 => {
                t.pattern = Hammer;
                for (i, sign) in [1., -1.].into_iter().enumerate() {
                    let position = b + tangent * (sign * 5.65);
                    t.disk(position, 6.5, 32 + i as u32 * 11, 1.11);
                }
                if second {
                    t.ring(a, e.radius + 2., e.radius + 12., 49)
                }
            }
            27 => {
                t.pattern = Chains;
                t.put(Shape::Line, a, b + f * 7., 2.85, 0., 31, 4, 0.72, 9.);
                if second {
                    let anchor = self.center + tangent * 32.;
                    t.put(Shape::Line, anchor, b, 2.4, 0., 41, 3, 0.73, 6.);
                    t.disk(a, e.radius + 5., 53, 1.);
                }
            }
            28 => {
                t.pattern = Furnace;
                t.pool(b, 6., 29);
                if second {
                    for sign in [-1., 1.] {
                        let side = f.rot(0.72, 0.694 * sign);
                        t.line(a, a + side * 52., 3.2, 42, 1.);
                    }
                }
            }
            // Monuma. Closing road blocks, tram shock and a chained relay.
            29 => {
                t.pattern = Barricade;
                let left = b - tangent * 15.;
                let right = b + tangent * 15.;
                t.line(left, right, 3.45, 30, 0.93);
                if second {
                    t.line(left - f * 11., left + f * 11., 3.85, 39, 0.95);
                    t.line(right - f * 11., right + f * 11., 3.85, 39, 0.95);
                    t.disk(b, 6.1, 50, 1.06);
                }
            }
            30 => {
                t.pattern = Wake;
                let track = b + lead * 0.66;
                t.line(track - f * 52., track + f * 15., 3., 29, 1.);
                if second {
                    t.put(Shape::Low, track, V::ZERO, 16., 0., 40, 4, 0.86, -3.)
                }
            }
            31 => {
                t.pattern = Ricochet;
                t.disk(b, 6.3, 30, 0.9);
                if second {
                    for (i, p) in self.team.iter().enumerate() {
                        if i != seat && p.living() {
                            t.line(b, p.pos, 2.1, 43, 0.83);
                        }
                    }
                }
            }
            // The siege guns keep tracking even after their plating detaches.
            32 => {
                t.pattern = Salvo;
                for sign in [-1., 1.] {
                    t.line(a + tangent * (sign * 8.), b + f * 12., 1.8, 27, 0.9);
                    if second {
                        t.disk(b + tangent * sign * 4., 5., 39, 0.92);
                    }
                }
            }
            // Each working relay conducts its own attack. A destroyed
            // one leaves a receiver that can be used against the core.
            33 => {
                t.pattern = Satellite;
                if second {
                    for m in &self.enemies {
                        if (38..=40).contains(&m.kind) && m.hp > 0 && m.break_left == 0 {
                            // A working module is the emitter. Breaking it
                            // before contact cancels only its own beam.
                            t.id = m.id;
                            t.line(m.pos, a, 2.1, 31, 1.);
                        }
                    }
                    if let Some(relays) = e.relays {
                        let first = ((self.tick - self.since) / crate::content::FINAL_AUX_TICKS) as usize;
                        if let Some((j, origin)) =
                            (0..3).map(|i| (first + i) % 3).find_map(|j| relays[j].map(|p| (j, p)))
                        {
                            t.id = e.id;
                            t.pattern = Backfeed;
                            let ray = if b.dist(origin) > 0.1 { b - origin } else { V(1., 0.) };
                            t.put(Shape::Line, origin, origin + ray.unit(), 3.3, 4.4, 51, 0, 1.22, 0.);
                            let link = t.casts.last_mut().unwrap();
                            link.port = Some(j as u8);
                            link.guide = Some((seat, self.tick + 28));
                            link.aim_instrument(b);
                        }
                    }
                } else {
                    let origin = enemies::orbit(a, self.tick)[(self.tick / 162 % 3) as usize];
                    t.line(origin, b, 3., 30, 1.);
                }
            }
            // An open containment shell discharges beyond its former radius.
            34 => {
                t.pattern = Pulse;
                if second {
                    t.put(Shape::Low, a, V::ZERO, 48., 0., 36, 5, 1., -3.);
                    if ((self.tick - self.since) / crate::content::FINAL_AUX_TICKS).is_multiple_of(2) {
                        // A fan of five illuminated shutters turns toward
                        // the farthest hull. The contact on the far side
                        // remains open right up to the discharge.
                        let bearing = crate::vanes::sector(f);
                        let axis = crate::vanes::NORMALS[bearing];
                        t.pattern = Lens;
                        t.put(Shape::Fan, a, axis, 58., 0.258819, 71, 6, 1.79, -6.);
                        let h = t.casts.last_mut().unwrap();
                        h.b = axis;
                        h.port = Some(((bearing + 6) % 12) as u8);
                    } else {
                        t.ring(a, 14., 22., 49);
                    }
                } else {
                    t.ring(a, e.radius + 3., e.radius + 12., 32);
                }
            }
            // Bomb drop lanes become leaking conduits on the fallen deck.
            35 => {
                t.pattern = if second { Scorch } else { Barrage };
                if second {
                    t.pool(b, 6., 24);
                    t.line(a, b, 2., 37, 1.);
                } else {
                    for i in -1..=1 {
                        t.disk(b + tangent * i as f32 * 7., 5., 26 + (i + 1) as u32 * 5, 0.87);
                    }
                }
            }
            // The ruptured bands fling debris radially and draw in the crew.
            36 => {
                t.pattern = Furnace;
                if second {
                    // Each detached sleeve ejects a hot magnetic rail.
                    // The farthest pilot sets the first bearing. The next
                    // sleeves use the last velocity of the other pilots,
                    // so changing course can lead a shot away from allies.
                    for i in 0..3 {
                        let p = &self.team[(seat + i) % 3];
                        if !p.living() {
                            continue;
                        }
                        let point = p.pos + p.velocity.limit(11.) * (0.38 * i as f32);
                        let axis = if point.dist(a) < 0.1 { f } else { (point - a).unit() };
                        let axis = if axis.len() < 0.5 { DIRS[i * 3] } else { axis };
                        t.put(Shape::Line, a, a + axis * 67., 3.22, 0., 29 + i as u32 * 11, 3, 1.1, 6.);
                        t.casts.last_mut().unwrap().port = Some(i as u8);
                    }
                } else {
                    t.pool(b, 6., 28);
                }
            }
            // Old irrigation lines follow the target's last measured velocity.
            37 => {
                t.pattern = Seeds;
                for i in 0..4 {
                    t.disk(b + lead * (0.34 * i as f32), 4.2, 24 + i * 8, 0.77);
                }
                if second {
                    t.pool(b, 5., 52);
                }
            }
            _ => return,
        }
        let source = e.id;
        // Parallel systems can announce two independent patterns.
        for (i, h) in t.casts.iter().enumerate() {
            if t.casts[..i].iter().any(|q| q.pattern == h.pattern) {
                continue;
            }
            let at =
                t.casts[i..].iter().filter(|q| q.pattern == h.pattern).map(|h| h.impact).min().unwrap();
            self.log("auxiliary", json!({"source":source,"pattern":h.pattern,"agent":seat,"impact":at}));
        }
        for mut h in t.casts {
            self.sequence += 1;
            h.id = self.sequence;
            self.hazards.push(h);
        }
    }
}

impl Game {
    /// Ground the live winding on the exact tick of release. One circuit,
    /// one recipient. A grounded occupant protects the entire lane.
    pub(super) fn shunt(&mut self, h: &Hazard) -> bool {
        let Some((i, p)) = self
            .team
            .iter_mut()
            .enumerate()
            .filter(|(_, p)| {
                p.living()
                    && p.invuln == 0
                    && p.stagger == 0
                    && p.travel.is_none()
                    && p.lift + p.drop < 0.68
                    && p.pos.dist(h.a) <= h.inner
            })
            .min_by(|(_, a), (_, b)| a.pos.dist(h.a).total_cmp(&b.pos.dist(h.a)))
        else {
            return false;
        };
        let gain = (100 - p.energy).min(28);
        p.energy += gain;
        let mut to = h.a;
        if let Some(b) = self.enemies.iter_mut().find(|e| e.id == h.source) {
            to = b.pos.cm();
            b.vulnerable = b.vulnerable.max(86);
            if b.break_left == 0 {
                b.stability = (b.stability - b.max_stability / 7).max(1);
            }
        }
        self.contact(
            "shunt",
            json!({"agent":i,"port":h.port,"to":to,"amount":gain,"x":h.a.0,"y":h.a.1}),
            Some(h),
        );
        true
    }
}
