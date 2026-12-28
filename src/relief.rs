//! Public, cable-hauled relief loads approaching a night site. The power line
//! keeps moving even when the weapon has been staggered. All attack windups,
//! contacts and recoveries still use the ordinary combat systems.
use crate::{
    content::{Design, SCREEN, TENDER},
    *,
};
use serde_json::json;

impl Game {
    pub(crate) fn haul(&mut self) {
        let remaining = self.limit - self.tick;
        let windows = match self.setup.profile {
            Profile::Fixture => return,
            Profile::Compact => [(TENDER, 51, 27), (SCREEN, 30, 4)],
            _ => [(TENDER, 73, 38), (SCREEN, 41, 5)],
        };
        if remaining > windows[0].1 * HZ {
            return;
        }
        for (kind, release, destination) in windows {
            if remaining != release * HZ {
                continue;
            }
            let shift = if kind == SCREEN { 4 } else { 0 };
            let heading = (2 * world::region(self.center) + shift + usize::from(self.stage.second())) % 8;
            let origin = (self.center + DIRS[heading] * 41.).snap();
            let mut hp = Design::for_kind(kind, 1).hp;
            if self.stage.second() {
                hp = hp * 6 / 5;
            }
            if self.setup.profile == Profile::Compact {
                hp = hp * 7 / 10;
            }
            let dock = self.limit - destination * HZ;
            self.spawn(kind, origin, None, if kind == TENDER { 0 } else { 1 }, hp);
            let e = self.enemies.last_mut().unwrap();
            e.tow = Some([self.tick, dock]);
            e.cooldown = 48;
            e.face = -DIRS[heading];
            e.braced = Some(e.face);
            let id = e.id;
            self.log("dispatch", json!({"id":id,"enemy":kind,"x":origin.0,"y":origin.1,"dock":dock}));
        }
        let mut delivery = None;
        for e in &mut self.enemies {
            let Some([start, end]) = e.tow else { continue };
            // A lethal strike on the docking tick wins the race.
            if e.hp <= 0 {
                continue;
            }
            let t = (self.tick - start) as f32 / (end - start) as f32;
            e.pos = (e.home + (self.center - e.home) * (0.76 * t)).snap();
            if self.tick == end {
                delivery = Some((e.kind, e.id, e.pos));
            }
        }
        if let Some((kind, id, pos)) = delivery {
            self.docked += 1;
            self.enemies.retain(|e| e.id != id);
            self.hazards.retain(|h| h.source != id);
            self.log("dock", json!({"enemy":kind,"id":id,"x":pos.0,"y":pos.1,"docked":self.docked}));
        }
    }
    pub(crate) fn salvage_delivery(&mut self, kind: u8, id: u16, pos: V) {
        // The tender carries a single spare kit. Prioritise a pilot with the
        // fewest kits in range, then prefer the closer pilot and lower seat.
        let inside =
            self.team.each_ref().map(|p| p.living() && p.travel.is_none() && p.pos.dist(pos) < 24.);
        let mut kit = None;
        if kind == TENDER {
            kit = (0..3)
                .filter(|&i| inside[i] && self.team[i].kits < 4)
                .min_by_key(|&i| (self.team[i].kits, (self.team[i].pos.dist(pos) * 100.).round() as i32));
            if let Some(i) = kit {
                self.team[i].kits += 1;
            }
        }
        for (i, covered) in inside.iter().enumerate() {
            if !covered {
                continue;
            }
            if kind == TENDER {
                self.heal(i, i, 32)
            } else {
                self.reinforce(i, i, 24, 48)
            }
        }
        self.log("recover", json!({"enemy":kind,"id":id,"x":pos.0,"y":pos.1,"crew":inside,"kit":kit}));
    }
}
