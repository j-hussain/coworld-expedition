//! The auxiliary drives rebuild pressure near the end of a stagger.
//! The first hit is always after the whole earned damage window. The
//! release time is fixed, so a pilot can finish a swing and lift away.
use super::*;

impl Game {
    pub(crate) fn restart_pressure(&mut self) {
        if !matches!(self.stage, Stage::Night2 | Stage::Final) {
            return;
        }
        let Some(e) =
            self.enemies.iter().find(|e| e.major() && e.hp > 0 && e.break_left == 24 && e.change == 0)
        else {
            return;
        };
        let a = e.pos;
        let Some((i, p)) = self
            .team
            .iter()
            .enumerate()
            .filter(|(_, q)| q.living())
            .min_by_key(|(_, q)| (q.pos.dist(a) * 100.) as i32)
        else {
            return;
        };
        let aim = p.pos;
        let dir = if aim.dist(a) > 0.1 { (aim - a).unit() } else { V(0., 1.) };
        let second = e.phase == 2;
        let mut t = Attack {
            tick: self.tick,
            id: e.id,
            pattern: Recoil,
            power: if self.arena() { 38 } else { 29 },
            aff: e.affinity,
            casts: vec![],
        };
        // A travelling floor shock. The launch collar sits inside the
        // footprint. It reaches the far side later than the melee line.
        let outer = if second { 51. } else { 38. };
        let origin = e.wreck().map_or(a, |h| h.closest(aim));
        t.put(Shape::Low, origin, V::ZERO, outer + 2.8, 2.8, 30, if second { 32 } else { 28 }, 1., -4.);
        t.casts[0].front = Some([1., outer]);
        if second {
            match e.kind {
                32 => {
                    // Piston heads drive into the ground on the approach
                    // vector chosen by the nearest attacker.
                    t.pattern = Hammer;
                    for j in 0..3 {
                        t.disk(a + dir * (e.radius + 4. + j as f32 * 6.7), 6.4, 55 + 5 * j, 1.16);
                    }
                }
                33 => {
                    // Live satellites and grounded receivers take a
                    // bearing on the nearest pilot. Outrun the convergence
                    // or lead it away. Broken satellites cannot fire.
                    t.pattern = Satellite;
                    for k in 0..3 {
                        let pos = e.relays.and_then(|r| r[k]).or_else(|| {
                            self.enemies
                                .iter()
                                .find(|m| m.kind == 38 + k as u8 && m.hp > 0 && m.break_left == 0)
                                .map(|m| m.pos)
                        });
                        if let Some(pos) = pos {
                            let axis = if aim.dist(pos) > 0.1 { (aim - pos).unit() } else { dir };
                            t.line(pos, aim + axis * 25., 2.94, 55 + k as u32 * 6, 0.87);
                            t.casts.last_mut().unwrap().feed = self
                                .enemies
                                .iter()
                                .find(|m| m.kind == 38 + k as u8 && m.hp > 0)
                                .map(|m| m.id);
                        }
                    }
                }
                35 => {
                    // A hot valve follows the impact. The cold end of
                    // the grounded hull is safe.
                    t.pattern = Vents;
                    let axis = if aim.dist(origin) > 0.01 { (aim - origin).unit() } else { dir };
                    t.put(Shape::Fan, origin, axis, 31., 0.26, 55, 4, 1.18, -5.);
                    t.pool(origin, 10., 62);
                }
                36 => {
                    t.pattern = Furnace;
                    t.put(Shape::Ring, a, V::ZERO, 28., e.radius + 7., 56, 4, 1.12, 7.);
                }
                37 => {
                    // Vents at the root tips. Do not lead a row of knots
                    // across an ally's retreat.
                    t.pattern = Seeds;
                    let side = dir.perpendicular();
                    for j in -1..=1 {
                        t.disk(aim + side * (j as f32 * 7.5), 6.5, 58, 1.01);
                    }
                }
                _ => {}
            }
        }
        let source = e.id;
        self.log("auxiliary", json!({"source":source,"pattern":Recoil,"agent":i,"impact":self.tick+30}));
        if t.casts.len() > 1 {
            self.log(
                "auxiliary",
                json!({"source":source,"pattern":t.pattern,"agent":i,"impact":t.casts[1].impact}),
            );
        }
        for mut h in t.casts {
            self.sequence += 1;
            h.id = self.sequence;
            self.hazards.push(h);
        }
    }
}
