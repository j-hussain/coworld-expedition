//! The pale lane tracks a visible pilot. Once the mechanism clamps,
//! the lane is fixed and the pilot has a final chance to leave it.
use super::*;

impl Hazard {
    pub(super) fn aim_instrument(&mut self, target: V) {
        if self.shape == Shape::Line {
            let heading = (target - self.a).unit();
            if heading.len2() < 0.5 {
                return;
            }
            // Clip at the rim. A pilot crossing close to the emitter can
            // swing the guide rapidly, but never change it after lock.
            let along = self.a.dot(heading);
            let length = (along * along + 52. * 52. - self.a.len2()).max(0.).sqrt() - along;
            self.b = (self.a + heading * length.max(1.)).cm();
        } else {
            self.a = target.cm();
        }
    }
}

impl Attack {
    fn track(&mut self, seat: usize, point: V, notice: u32) {
        let h = self.casts.last_mut().expect("an instrument needs a footprint");
        h.guide = Some((seat, h.impact - notice));
        h.aim_instrument(point);
    }

    pub(super) fn bore(&mut self, e: &Enemy, point: V, seat: usize, delay: u32) {
        // The main barrel stays on the selected pilot, then clamps. The
        // unarmoured side tubes each acquire their own later firing solution.
        self.aff = 2;
        self.put(Shape::Line, e.pos, point, 4.15, 0., delay, 5, 1.56, -5.5);
        self.track(seat, point, 19);
        if e.phase == 2 {
            for gap in [15, 32] {
                self.disk(point, 6.23, delay + gap, 0.74);
                self.track(seat, point, 21);
            }
        }
    }

    pub(super) fn triangulate(&mut self, e: &Enemy, point: V, seat: usize, delay: u32) {
        // Three remote optics plant independent mirrors on the deck. A
        // pilot can lead successive shots away from the others or take
        // cover behind a braced shield. Each can be intercepted separately.
        self.aff = 1;
        for (i, port) in enemies::orbit(e.pos, self.tick).into_iter().enumerate() {
            self.line(port, point, 2.95, delay + 16 * i as u32, 1.09);
            self.track(seat, point, 18);
            self.casts.last_mut().unwrap().port = Some(i as u8);
        }
    }
}

impl Attack {
    /// Two draw chains close on a single bearing. After rupture three
    /// detached drums rotate together, leaving wedges of open floor.
    pub(super) fn winch(&mut self, e: &Enemy, axis: V, wind: u32) {
        self.aff = 2;
        let second = e.phase == 2;
        let travel = if second { 48 } else { 38 };
        let length = if second { 36. } else { 32. };
        let width = if second { 2.83 } else { 3.15 };
        let count = if second { 3 } else { 2 };
        for i in 0..count {
            let (start, end) = if second {
                let spin = if (e.step / 6).is_multiple_of(2) { 1. } else { -1. };
                let normal = match i {
                    0 => axis,
                    1 => axis.rot(-0.5, 0.8660254),
                    _ => axis.rot(-0.5, -0.8660254),
                };
                (normal.rot(0.642788, -0.766044 * spin), normal.rot(0.642788, 0.766044 * spin))
            } else {
                let sign = if i == 0 { 1. } else { -1. };
                (axis.rot(0.258819, 0.965926 * sign), axis.rot(0.987688, -0.156434 * sign))
            };
            let a = e.pos;
            let from = (a + start * length).cm();
            let to = (a + end * length).cm();
            self.put(
                Shape::Line,
                a,
                from,
                width,
                0.,
                wind,
                travel,
                1.12,
                if second { -6.4 } else { 7.1 },
            );
            self.casts.last_mut().unwrap().sweep = Some([from, to]);
        }
        if !second {
            self.put(Shape::Low, e.pos, V::ZERO, 18.5, 0., wind + travel + 18, 5, 0.83, -3.);
        }
    }
}

use crate::hull::keel;

impl Attack {
    pub(super) fn broadside(&mut self, e: &Enemy, direction: V, delay: u32, escorts: &[Enemy]) {
        let spine = keel(e.braced.unwrap_or(direction.cm()));
        let right = -spine.perpendicular();
        let first = if direction.dot(right) < 0. { -1. } else { 1. };
        let batteries =
            |kind| escorts.iter().find(|q| q.kind == kind && q.hp > 0 && q.break_left == 0).map(|q| q.id);
        let airborne = e.phase == 1;
        // Only the centre port feeds directly from the lift engine.
        // After the crash the dock supplies both flanks in succession.
        self.aff = 0;
        for pass in 0..if airborne { 1 } else { 2 } {
            let side = if pass == 0 { first } else { -first };
            let normal = right * side;
            for (j, (z, x)) in [(-17.07, 9.22), (-5.49, 8.82), (8.34, 6.31)].into_iter().enumerate() {
                let feed = if !airborne || j == 1 {
                    None
                } else {
                    let Some(id) = batteries(if j == 0 { 41 } else { 42 }) else { continue };
                    Some(id)
                };
                let origin = e.pos + spine * z + normal * (x + 1.35);
                let lane = if airborne { [1, 0, 2][j] } else { j as u32 };
                let gap = if airborne { 6 } else { 9 };
                self.line(origin, origin + normal * 67., 4.72, delay + lane * gap + pass * 25, 1.18);
                let h = self.casts.last_mut().unwrap();
                h.port = Some(j as u8 + if side > 0. { 3 } else { 0 });
                h.feed = feed;
            }
        }
    }
}

impl Attack {
    /// The chassis discharges into the deck. After it opens, the detached
    /// plates focus current from the edge of the arena back into the core.
    pub(super) fn refraction(&mut self, e: &Enemy, wind: u32) {
        let open = e.phase == 2;
        self.aff = 1;
        let rims = if open { [72., 0.] } else { [0., 72.] };
        let half = if open { 3.6 } else { 3.1 };
        self.put(
            Shape::Low,
            e.pos,
            V::ZERO,
            72. + half,
            half,
            wind,
            if open { 38 } else { 46 },
            1.19,
            0.,
        );
        self.casts.last_mut().unwrap().front = Some(rims);
    }
}

impl Game {
    /// The first integrity loss closes the return circuit. Shielding or
    /// crossing in the air can deny it. The reflection has its own
    /// warning and may still be interrupted before the new pulse releases.
    pub(super) fn reflect(&mut self, h: Hazard, pilot: usize) {
        let Some([from, to]) = h.front else { return };
        let Some(source) =
            self.enemies.iter_mut().find(|e| e.id == h.source && e.break_left == 0 && e.hp > 0)
        else {
            return;
        };
        let impact = h.end + 19;
        let end = impact + 42;
        source.locked = source.locked.max(end - self.tick + 1);
        source.cooldown =
            source.cooldown.max(end - self.tick + Design::for_kind(source.kind, source.phase).gap);
        self.sequence += 1;
        let echo = Hazard {
            id: self.sequence,
            front: Some([to, from]),
            echo: Some(h.id),
            damage: h.damage * 9 / 10,
            start: self.tick,
            impact,
            end,
            charged: false,
            struck: 0,
            ..h
        };
        self.hazards.push(echo);
        self.contact(
            "echo",
            json!({"agent":pilot,"return":echo.id,"returns_at":impact,"end":end}),
            Some(&h),
        );
    }

    pub(super) fn overload(&mut self, h: Hazard) {
        let Some(source) = self.enemies.iter_mut().find(|e| e.id == h.source && e.hp > 0) else { return };
        source.vulnerable = source.vulnerable.max(81);
        if source.break_left == 0 {
            source.stability = (source.stability - source.max_stability / 6).max(1);
        }
        self.log(
            "overload",
            json!({"source":h.source,"hazard":h.id,"until":self.tick+81,
                                    "x":h.a.0,"y":h.a.1}),
        );
    }
}
