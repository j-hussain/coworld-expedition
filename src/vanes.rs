//! Twelve reversible shutters on a camp leader, field installation
//! or opened accelerator.
//! Each active escort drives three, with power shared where arcs overlap.
//! A shutter protects against attacks from its bearing, irrespective of
//! the direction in which the carriage underneath is facing.
use crate::{
    content::{plant, Pattern},
    Enemy, Game, V,
};

const H: f32 = 0.866_025_4;
pub(crate) const NORMALS: [V; 12] = [
    V(1., 0.),
    V(H, 0.5),
    V(0.5, H),
    V(0., 1.),
    V(-0.5, H),
    V(-H, 0.5),
    V(-1., 0.),
    V(-H, -0.5),
    V(-0.5, -H),
    V(0., -1.),
    V(0.5, -H),
    V(H, -0.5),
];

/// East is zero. Positive angles run towards +Z (south).
pub(crate) fn sector(delta: V) -> usize {
    let mut best = 0;
    for (i, n) in NORMALS.iter().enumerate().skip(1) {
        if n.dot(delta) > NORMALS[best].dot(delta) {
            best = i;
        }
    }
    best
}
impl Game {
    pub(crate) fn vanes(&self, leader: &Enemy) -> u16 {
        if leader.kind == 34 && leader.phase == 2 {
            let Some(lens) = self
                .hazards
                .iter()
                .find(|h| h.pattern == Pattern::Lens && h.source == leader.id && self.tick <= h.impact)
            else {
                return 0;
            };
            let k = lens.port.expect("opposing lens port") as usize;
            return (4..=8).fold(0, |mask, j| mask | (1 << ((k + j) % 12)));
        }
        if leader.site.is_none()
            || !(matches!(leader.kind, 12..=19) || plant(leader.kind))
            || leader.break_left != 0
            || leader.vulnerable != 0
            || leader.change != 0
        {
            return 0;
        }
        let mut mask = 0;
        for e in &self.enemies {
            if e.kind >= 12 || e.site != leader.site || e.hp <= 0 || e.break_left > 0 {
                continue;
            }
            let dir = e.pos - leader.pos;
            if dir.len2() > 32. * 32. || (e.base - leader.base).abs() > 9. {
                continue;
            }
            let k = sector(dir);
            mask |= 1 << ((k + 11) % 12) | 1 << k | 1 << ((k + 1) % 12);
        }
        mask
    }
    /// Resolve in the same frame as the hit. A friendly strike that
    /// staggered an escort may already have opened this sector.
    pub(crate) fn guarded(&self, e: &Enemy, from: V) -> bool {
        let mask = self.vanes(e);
        mask != 0 && mask & (1 << sector(from - e.pos)) != 0
    }
}

#[test]
fn bearings_and_wrap_are_consistent() {
    for (i, v) in NORMALS.iter().enumerate() {
        for x in [-0.267, 0., 0.267] {
            assert_eq!(sector(v.rot(1., x)), i);
        }
        assert_eq!(sector(v.rot(1., 0.269)), (i + 1) % 12);
        assert_eq!(sector(v.rot(1., -0.269)), (i + 11) % 12);
    }
}

impl Game {
    /// A full primary impact on the opposing contact interrupts just
    /// this discharge. It does not erase other attacks already in flight.
    pub(crate) fn short_lens(&mut self, agent: usize, index: usize, point: V) {
        let e = &self.enemies[index];
        if e.kind != 34 || e.phase != 2 || e.hp <= 0 || e.break_left != 0 {
            return;
        }
        let port = sector(point - e.pos);
        let Some(n) = self.hazards.iter().position(|h| {
            h.pattern == Pattern::Lens
                && h.port == Some(port as u8)
                && h.source == e.id
                && self.tick >= h.start + 9
                && self.tick <= h.impact
        }) else {
            return;
        };
        let current = self.hazards.remove(n);
        let e = &mut self.enemies[index];
        let force = (e.max_stability / 10).min((e.stability - 1).max(0));
        e.stability -= force;
        e.vulnerable = e.vulnerable.max(53);
        let pos = e.pos.cm();
        self.contact(
            "short",
            serde_json::json!({"agent":agent,"port":port,"force":force,
            "x":pos.0,"y":pos.1,"from":point.cm()}),
            Some(&current),
        );
    }
}
