//! The tool exposed at a night machine's phase change. Power, focus and
//! warning geometry are the same on its opening stroke and on later uses.
use super::*;

impl Attack {
    pub(super) fn night_tool(&mut self, e: &Enemy, team: &[Player; 3], seat: usize, at: u32) {
        let o = e.pos;
        let target = team[seat].pos;
        let axis = if target.dist(o) < 0.1 { V(0., 1.) } else { (target - o).unit() };
        let cross = axis.perpendicular();
        match self.pattern {
            Meridian => {
                // The two tracking arms cross in opposite directions.
                // A shield intercepts one pass at a time.
                self.aff = 1;
                for s in [-1., 1.] {
                    let a = o + axis.rot(0.34202, 0.939693 * s) * 53.;
                    let b = o + axis.rot(0.5, -0.866025 * s) * 53.;
                    self.put(Shape::Line, o, a, 2.38, 0., at, 39, 1.06, -4.);
                    let h = self.casts.last_mut().unwrap();
                    h.sweep = Some([a.cm(), b.cm()]);
                    h.beam = true;
                    h.port = Some(u8::from(s > 0.));
                }
            }
            Aperture => {
                // Collapsing shutters leave a single clear band. It heats
                // up in turn before the shutter opens again.
                self.disk(o, 14.5, at, 1.03);
                self.ring(o, 24.5, 58., at);
                self.ring(o, 13.5, 25.5, at + 24);
                self.put(Shape::Low, o, V::ZERO, 16., 0., at + 39, 3, 1., -7.);
            }
            Parallax => {
                // Three range marks form a triangle around the tripod.
                // Each sees a different pilot through the remote mirror.
                self.aff = 1;
                for i in 0..3 {
                    let u = match i {
                        0 => -axis,
                        1 => axis.rot(0.5, 0.8660254),
                        _ => axis.rot(0.5, -0.8660254),
                    };
                    let mirror = o + u * 28.;
                    let aim = &team[(i + seat) % 3];
                    let p = if aim.living() { aim.pos } else { target };
                    let ray = if p.dist(mirror) < 0.1 { -u } else { (p - mirror).unit() };
                    self.line(mirror, p + ray * 16., 3.21, at + 14 * i as u32, 1.07);
                    let h = self.casts.last_mut().unwrap();
                    h.port = Some(i as u8);
                    h.beam = true;
                }
                self.disk(target, 7.3, at + 43, 0.89);
            }
            Windrow => {
                // The middle row goes first. The flights of the cutters
                // then run out along opposite sides of the header.
                self.aff = 2;
                for i in -2_i32..=2 {
                    let row = o + cross * (i as f32 * 10.5);
                    self.put(
                        Shape::Line,
                        row - axis * 38.,
                        row + axis * 53.,
                        4.72,
                        0.,
                        at + i.unsigned_abs() * 13,
                        5,
                        1.14,
                        -4.,
                    );
                }
            }
            Drawdown => {
                // An inward pressure wave precedes the rising water.
                self.put(Shape::Low, o, V::ZERO, 51., 3., at, 34, 0.94, 11.);
                self.casts.last_mut().unwrap().front = Some([48., 4.]);
                self.disk(o, 17., at + 40, 1.27);
                for i in [-1., 1.] {
                    self.pool(o + axis.rot(0.809017, i * 0.587785) * 17., 6.6, at + 44);
                }
            }
            Downburst => {
                // Three divergent air columns push towards the storm.
                // The opposite passages are exposed on the return stroke.
                for i in 0..3 {
                    let f = match i {
                        0 => axis,
                        1 => axis.rot(-0.5, 0.8660254),
                        _ => axis.rot(-0.5, -0.8660254),
                    };
                    self.put(Shape::Fan, o, f, 46., 0.906308, at, 4, 0.87, -11.);
                    self.put(Shape::Fan, o, -f, 46., 0.906308, at + 25, 3, 1., -8.);
                }
            }
            Compactor => {
                // A pair of guided dies. The first follower can lead
                // both stamps away from the central ram.
                self.aff = 2;
                for i in 0..2 {
                    self.disk(target, 7.7, at + 21 * i, 1.23);
                    let h = self.casts.last_mut().unwrap();
                    h.guide = Some((seat, h.impact - 19));
                    h.port = Some(i as u8);
                }
                self.put(Shape::Low, o, V::ZERO, 22.5, 0., at + 38, 4, 1., -5.);
            }
            Trawl => {
                // The outgoing counterweights turn in opposite halves of
                // the court. A hit reels the pilot into the capstan.
                self.aff = 2;
                for s in [-1., 1.] {
                    let a = o + axis.rot(0.642788, -0.766044) * (41. * s);
                    let b = o + axis.rot(0.258819, 0.965926) * (41. * s);
                    self.put(Shape::Line, o, a, 3.15, 0., at, 34, 1.04, 12.);
                    self.casts.last_mut().unwrap().sweep = Some([a.cm(), b.cm()]);
                }
                self.disk(o, 17., at + 42, 1.26);
            }
            Flashover => {
                // Slag lands at three shutters. Each lifts a brief
                // outward tongue before leaving a persistent hot bed.
                self.aff = 0;
                for i in 0..3 {
                    let f = match i {
                        0 => axis,
                        1 => axis.rot(-0.5, 0.8660254),
                        _ => axis.rot(-0.5, -0.8660254),
                    };
                    let p = o + f * 17.;
                    self.line(o + f * 5., o + f * 43., 5.24, at + i * 12, 1.11);
                    self.casts.last_mut().unwrap().port = Some(i as u8);
                    self.pool(p, 6.3, at + 12 + i * 12);
                    self.casts.last_mut().unwrap().port = Some(i as u8);
                }
                self.ring(o, 21., 46., at + 41);
            }
            Lockdown => {
                // Two parallel barriers close on a cargo lane. The final
                // breaching shot travels down the open middle.
                for s in [-1., 1.] {
                    for i in 0..2 {
                        let m = o + cross * (s * (16. - i as f32 * 8.));
                        self.put(
                            Shape::Line,
                            m - axis * 41.,
                            m + axis * 47.,
                            4.38,
                            0.,
                            at + i * 14,
                            4,
                            0.99,
                            5.,
                        );
                    }
                }
                self.line(o, o + axis * 50., 5.8, at + 37, 1.28);
                self.casts.last_mut().unwrap().beam = true;
            }
            Crossing => {
                // The wheels uncouple and run in opposite directions.
                // Occupancy moves with them, including between steps.
                self.aff = 2;
                for s in [-1., 1.] {
                    let start = o + cross * (s * 7.3);
                    self.put(
                        Shape::Line,
                        start - axis * (s * 38.),
                        start + axis * (s * 43.),
                        5.1,
                        0.,
                        at,
                        34,
                        1.19,
                        -6.,
                    );
                }
                self.put(Shape::Line, o - axis * 41., o + axis * 42., 3.63, 0., at + 16, 28, 1.08, -4.);
            }
            Cascade => {
                // A relay passes the overload from the designated
                // pilot to a distant one. A grounded pair divides the load.
                self.aff = 1;
                let other = team
                    .iter()
                    .enumerate()
                    .filter(|(i, p)| *i != seat && p.living())
                    .max_by_key(|(_, p)| (p.pos.dist(target) * 100.) as i32)
                    .map_or(seat, |(i, _)| i);
                for (i, who) in [seat, other].into_iter().enumerate() {
                    self.put(
                        Shape::Share,
                        team[who].pos,
                        V::ZERO,
                        9.3,
                        0.,
                        at + i as u32 * 39,
                        0,
                        2.,
                        0.,
                    );
                    self.casts.last_mut().unwrap().bound = Some(who);
                }
            }
            _ => unreachable!(),
        }
    }
}
