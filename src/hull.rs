//! Horizontal contact geometry for the downed carrier. The core keeps
//! its own centre and radius for attack patterns. Pilots collide with
//! and can strike any point along the buried hull.
use crate::{Enemy, V};
use serde::{Deserialize, Serialize};

pub(crate) const FALL: u32 = 69;
const HULL: [V; 9] = [
    V(-17., 3.7),
    V(-14.86, -13.7),
    V(-12.47, -24.22),
    V(9.82, -29.94),
    V(10.46, -28.31),
    V(14.19, 2.46),
    V(10.99, 13.15),
    V(1.53, 34.46),
    V(-0.14, 34.46),
];

/// (+x transverse, +z forward) deck relative to the tracked instrument.
pub(crate) fn keel(bearing: V) -> V {
    let front = if bearing.len2() < 0.01 { V(0., 1.) } else { bearing.unit() };
    front * 0.338005 - front.perpendicular() * 0.941144
}

#[derive(Debug, Serialize, Deserialize, Copy, Clone)]
pub(crate) struct Hull(pub [V; 9]);

impl Hull {
    /// Trim the gliding approach just enough to leave a walkable lane
    /// around the wreck. Each constraint puts one vertex inside the
    /// circle. Their intersection is convex and contains the dock centre.
    pub(crate) fn landing(pos: V, bearing: V) -> (V, Self) {
        let axis = keel(bearing);
        let offsets = HULL.map(|v| axis * v.1 - axis.perpendicular() * v.0);
        let mut end = pos;
        for _ in 0..8 {
            let before = end;
            for offset in offsets {
                let p = end + offset;
                if p.len2() > 46. * 46. {
                    end = p.limit(46.) - offset;
                }
            }
            if end == before {
                break;
            }
        }
        let end = if end == pos { pos } else { end.snap() };
        (end, Self(offsets.map(|v| (end + v).cm())))
    }
    fn edges(&self) -> impl Iterator<Item = (V, V)> + '_ {
        self.0.iter().copied().zip(self.0.iter().copied().cycle().skip(1))
    }
    fn projection(&self, p: V) -> (V, V, bool) {
        let mut nearest = (V::ZERO, V::ZERO, true);
        let mut best = f32::MAX;
        for (a, b) in self.edges() {
            let d = b - a;
            let inward = d.perpendicular();
            if inward.dot(p - a) < 0. {
                nearest.2 = false;
            }
            let q = a + d * ((p - a).dot(d) / d.len2().max(0.0001)).clamp(0., 1.);
            let dist = (p - q).len2();
            if dist < best {
                best = dist;
                nearest.0 = q;
                nearest.1 = -inward;
            }
        }
        nearest
    }
    pub(crate) fn closest(&self, p: V) -> V {
        self.projection(p).0
    }
    pub(crate) fn distance(&self, p: V) -> f32 {
        let (q, _, inside) = self.projection(p);
        if inside {
            0.
        } else {
            p.dist(q)
        }
    }
    pub(crate) fn separate(&self, p: V, gap: f32) -> V {
        let (q, normal, inside) = self.projection(p);
        if inside || p.dist(q) < 0.001 {
            return (q + normal.unit() * gap).snap();
        }
        if (p - q).len2() < gap * gap {
            return (q + (p - q).unit() * gap).snap();
        }
        p
    }
    /// First contact of a finite thick ray against a convex outline.
    /// Offset segments plus their rounded ends also cover grazing hits.
    pub(crate) fn beam(&self, p: V, dir: V, length: f32, r: f32) -> Option<f32> {
        if self.distance(p) <= r {
            return Some(0.);
        }
        if dir.len2() < 0.001 {
            return None;
        }
        let dir = dir.unit();
        let mut best = f32::INFINITY;
        for (a, b) in self.edges() {
            let along = b - a;
            let out = -along.perpendicular().unit();
            let approach = -dir.dot(out);
            if approach > 0.0001 {
                let t = ((p - a).dot(out) - r) / approach;
                let near = (p + dir * t - a).dot(along);
                if t >= 0. && near >= 0. && near <= along.len2() {
                    best = best.min(t);
                }
            }
            let offset = a - p;
            let reach = offset.dot(dir);
            let slack = r * r - (offset - dir * reach).len2();
            if slack >= 0. && reach > 0. {
                best = best.min((reach - slack.sqrt()).max(0.));
            }
        }
        (best <= length).then_some(best)
    }
}

impl Enemy {
    pub(crate) fn wreck(&self) -> Option<&Hull> {
        if self.change > 77 - FALL {
            return None;
        }
        self.hull.as_deref()
    }
    pub(crate) fn contact(&self, pos: V) -> (V, f32) {
        match self.wreck() {
            Some(h) => (h.closest(pos), 0.),
            None => (self.pos, self.radius),
        }
    }
}
