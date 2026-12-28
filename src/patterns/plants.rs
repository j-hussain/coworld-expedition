//! The heavy installations serve a pair of camps. Intact return lines
//! feed the station's shield. Taking the station out first removes both
//! camp discharges. The third camp in each region is independent.
use super::*;
use crate::{content::plant, world::SiteKind};

impl Game {
    pub(crate) fn refresh_grid(&mut self) {
        for e in &mut self.enemies {
            let Some(site) = e.site else { continue };
            let post = &self.sites[site as usize];
            if post.installation != Some(e.kind) {
                continue;
            }
            if plant(e.kind) {
                e.links = self.sites.iter().filter(|s| !s.cleared && s.grid == Some(site)).count() as u8;
            } else if post.kind == SiteKind::Camp {
                let live = post.grid.is_some_and(|id| !self.sites[id as usize].cleared);
                if live && e.links == 0 {
                    e.discharge = 51;
                }
                if !live && e.links > 0 {
                    e.discharge = 0;
                    self.hazards
                        .retain(|h| h.source != e.id || h.pattern != Discharge || h.impact <= self.tick);
                }
                e.links = u8::from(live);
            }
        }
    }

    pub(crate) fn camp_defences(&mut self) {
        for n in 0..self.enemies.len() {
            let e = &mut self.enemies[n];
            if e.links == 0 || !(12..16).contains(&e.kind) || e.hp <= 0 {
                continue;
            }
            if !e.aggro || e.sleep > 0 {
                e.discharge = 51;
                continue;
            }
            if e.break_left > 0 {
                continue;
            }
            e.discharge = e.discharge.saturating_sub(1);
            if e.discharge != 0 {
                continue;
            }
            let Some((focus, target)) = self
                .team
                .iter()
                .enumerate()
                .filter(|(_, p)| p.living() && p.travel.is_none() && p.pos.dist(e.home) < 45.)
                .max_by_key(|(_, p)| (p.pos.dist(e.home) * 100.) as i32)
            else {
                continue;
            };
            let id = e.id;
            let aff = e.affinity;
            let pos = target.pos;
            let foot = e.home;
            let side = (pos - foot).unit().perpendicular();
            let mut a = Attack {
                tick: self.tick,
                id,
                pattern: Discharge,
                power: if self.stage.second() { 24 } else { 20 },
                aff,
                casts: vec![],
            };
            let wind = match aff {
                0 => {
                    // Piercing jets bracket the pilot. The last burst
                    // leaves the metal hot even if the camp falls.
                    for sign in [-1., 1.] {
                        a.disk(pos + side * (sign * 3.41), 4.77, 29, 0.84);
                    }
                    a.pool(pos, 5.3, 43);
                    29
                }
                1 => {
                    // A mobile circuit breaker gives the crew a choice
                    // between an individual dodge and a shared discharge.
                    a.put(Shape::Share, pos, V::ZERO, 8.2, 0., 46, 0, 2.42, 0.);
                    a.casts[0].bound = Some(focus);
                    46
                }
                _ => {
                    // Pressure from the outer drum drives pilots across
                    // the inner deck before the travelling weight lands.
                    a.put(Shape::Low, pos, V::ZERO, 15.2, 0., 33, 3, 0.79, 4.);
                    a.disk(pos, 7., 48, 1.07);
                    33
                }
            };
            e.discharge = if self.stage.second() { 121 } else { 144 };
            self.log(
                "auxiliary",
                json!({"source":id,"agent":focus,"pattern":Discharge,"impact":self.tick+wind}),
            );
            for mut h in a.casts {
                self.sequence += 1;
                h.id = self.sequence;
                self.hazards.push(h);
            }
        }
    }
}

impl Attack {
    /// The rotating reflector crosses once. With the carriage split,
    /// the second mirror traverses the same bearing in reverse.
    pub(super) fn traverse(&mut self, e: &Enemy, dir: V, delay: u32) {
        let count = if e.phase == 1 { 1 } else { 2 };
        let spin = if e.step.is_multiple_of(2) { 1. } else { -1. };
        for pass in 0..count {
            let hand = if pass == 0 { spin } else { -spin };
            let start = (e.pos + dir.rot(0.5735764, -0.81915206 * hand) * 37.).cm();
            let end = (e.pos + dir.rot(0.5735764, 0.81915206 * hand) * 37.).cm();
            self.put(Shape::Line, e.pos, start, 2.18, 0., delay + 19 * pass, 32, 1., 0.);
            let h = self.casts.last_mut().unwrap();
            h.sweep = Some([start, end]);
            h.beam = true;
            h.port = Some(pass as u8);
        }
    }

    pub(super) fn winnow(&mut self, e: &Enemy, dir: V, wind: u32) {
        self.put(Shape::Fan, e.pos, dir, 35., 0.31, wind, 4, 0.73, 10.6);
        self.put(Shape::Low, e.pos, V::ZERO, 15., 0., wind + 14, 5, 1.18, -7.);
        if e.phase == 2 {
            // Counterflow through two triangular side intakes.
            for side in [-1., 1.] {
                self.put(
                    Shape::Fan,
                    e.pos,
                    dir.rot(-0.5, 0.8660254 * side),
                    31.,
                    0.53,
                    wind + 23,
                    4,
                    1.12,
                    -6.7,
                );
            }
        }
    }

    pub(super) fn pour(&mut self, e: &Enemy, dir: V, target: V, wind: u32) {
        let sign = if e.step.is_multiple_of(2) { 1. } else { -1. };
        let reach = e.pos.dist(target).clamp(11., 30.);
        let slide = dir.perpendicular() * sign;
        for i in 0..if e.phase == 1 { 3 } else { 5 } {
            let offset = i as f32 - 1.;
            let site = e.pos + dir * (reach + offset.abs() * 1.47) + slide * (offset * 6.81);
            let fall = wind + 9 * i;
            self.disk(site, 5., fall, 0.79);
            self.pool(site, 4.36, fall + 5);
        }
        if e.phase == 2 {
            self.put(Shape::Fan, e.pos, -slide, 23., 0.41, wind + 31, 4, 0.98, -6.);
        }
    }

    pub(super) fn sluice(&mut self, e: &Enemy, wind: u32) {
        self.put(Shape::Low, e.pos, V::ZERO, 43., 2.9, wind, 33, 1.02, -8.);
        self.casts.last_mut().unwrap().front = Some([4., 40.]);
        if e.phase == 2 {
            self.put(Shape::Low, e.pos, V::ZERO, 43., 2.9, wind + 43, 39, 1., 8.);
            self.casts.last_mut().unwrap().front = Some([40., 4.]);
        }
    }
}
