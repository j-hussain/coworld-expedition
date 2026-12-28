//! Two conducting grapples catch on pilot hulls. Before the magnetic surge,
//! their owners can lay the chain across the spindle to foul the drive.
use super::*;

impl Attack {
    pub(super) fn haul(&mut self, e: &Enemy, team: &[Player; 3], focus: usize, wind: u32) {
        let other = (1..=2).map(|k| (focus + k) % 3).find(|&j| team[j].living());
        let a = team[focus].pos;
        // With one survivor the second end catches a deadweight. Keep
        // it on the deck and outside the spindle, even close to the rim.
        let b = other.map_or_else(
            || {
                let axis = (a - e.pos).unit().perpendicular();
                let offset = if axis.len2() < 0.9 { V(1., 0.) } else { axis };
                e.pos + offset * if e.pos.dot(offset) > 0. { -21. } else { 21. }
            },
            |j| team[j].pos,
        );
        self.aff = 0;
        self.put(Shape::Line, a, b, 4.25, 5., wind, 27, 1.34, 0.);
        self.casts.last_mut().unwrap().haul = Some((focus, other, self.tick + wind - 17));
    }
}

impl Game {
    /// Advances just this cable before the contact pass. Ordinary attacks
    /// and auxiliary threats already in flight keep their own schedules.
    pub(super) fn tighten(&mut self, index: usize) -> bool {
        let current = &mut self.hazards[index];
        let (i, other, lock) = current.haul.unwrap();
        if self.tick > lock {
            return false;
        }
        if self.team[i].living() {
            current.a = self.team[i].pos.cm();
        }
        if let Some(j) = other.filter(|&j| self.team[j].living()) {
            current.b = self.team[j].pos.cm();
        }
        if self.tick < lock {
            return false;
        }
        let h = *current;
        let Some(drive) = self.enemies.iter_mut().find(|e| e.id == h.source) else { return false };
        let pos = drive.pos.cm();
        if pos.near_segment(h.a, h.b) <= h.inner {
            let force = (drive.max_stability / 4).min((drive.stability - 1).max(0));
            drive.stability -= force;
            drive.vulnerable = drive.vulnerable.max(99);
            drive.charge = 0;
            drive.pattern = None;
            current.end = self.tick - 1;
            self.contact(
                "snag",
                json!({"agent":i,"partner":other,"a":h.a,"b":h.b,"x":pos.0,"y":pos.1,"force":force}),
                Some(&h),
            );
            return true;
        }
        // The iron dogs lie where the chain locked. Step off the firing
        // line, then leave both heaps of hot slag or jump over their pulses.
        let mut heat = Attack {
            tick: self.tick,
            id: h.source,
            pattern: Haul,
            power: h.damage,
            aff: 0,
            casts: vec![],
        };
        heat.pool(h.a, 7.35, 38);
        if h.a.dist(h.b) > 4. {
            heat.pool(h.b, 7.35, 38);
        }
        for mut pool in heat.casts {
            self.sequence += 1;
            pool.id = self.sequence;
            self.hazards.push(pool);
        }
        self.contact("taut", json!({"agent":i,"partner":other,"a":h.a,"b":h.b}), Some(&h));
        false
    }
}
