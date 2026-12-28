//! Fixed survey. Elevation is a shared, decimetre height field. Travel across the
//! two spillways is legal everywhere, but road decks and throws avoid the drag.
use crate::{content::FIRST_PLANT, math::*, protocol::*};
use serde::{Deserialize, Serialize};
use std::sync::OnceLock;
#[derive(Deserialize)]
pub struct Geography {
    pub extent: f32,
    pub landmarks: Vec<(String, f32, f32, f32, f32)>,
    pub sites: Vec<(SiteKind, f32, f32)>,
    pub night: [V; 4],
    pub rails: Vec<[V; 2]>,
    pub launch_ticks: Vec<u32>,
    pub bridges: Vec<f32>,
    pub causeways: Vec<[f32; 5]>,
}
pub fn geo() -> &'static Geography {
    static GEO: OnceLock<Geography> = OnceLock::new();
    GEO.get_or_init(|| serde_json::from_str(include_str!("../data/geography.json")).unwrap())
}
#[derive(Serialize, Deserialize, Clone, Copy, PartialEq, Debug)]
#[serde(rename_all = "snake_case")]
pub enum SiteKind {
    Patrol,
    Camp,
    Field,
    Station,
    Cache,
    Rail,
}
#[derive(Serialize, Clone, Debug)]
pub struct Site {
    pub id: u8,
    pub kind: SiteKind,
    pub pos: V,
    pub affinity: u8,
    pub cleared: bool,
    pub to: Option<V>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub launch_ticks: Option<u32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub salvage: Option<u8>,
    /// Revealed cache module. Only one copy of a sealed break relay.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub stock: Option<u8>,
    /// Surveyed machine type, plus the supplying station's site for
    /// paired work camps. Never reveals the positions of individual units.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub installation: Option<u8>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub grid: Option<u8>,
}
/// A landing pad belongs to exactly one two-way line. The public
/// travel triple and this survey also suffice for the local WASM preview.
pub fn rail_ticks(to: V) -> u32 {
    // The fallback bounds a malformed preview, never an in-game endpoint.
    geo().rails.iter().position(|p| p.contains(&to)).map_or(51, |i| geo().launch_ticks[i])
}
pub fn region(p: V) -> usize {
    usize::from(p.0 >= 0.) + 2 * usize::from(p.1 >= 0.)
}
pub fn survey(rng: &mut Rng, profile: Profile) -> Vec<Site> {
    let mut out = Vec::new();
    for &(kind, x, z) in &geo().sites {
        let mut pos = V(x, z);
        let offset = match kind {
            SiteKind::Cache => 19.,
            SiteKind::Patrol => 12.,
            _ => 0.,
        };
        let p = pos + DIRS[rng.pick(8) as usize] * offset;
        if !blocked(p, 7.) {
            pos = p;
        }
        let id = out.len() as u8;
        out.push(Site {
            id,
            kind,
            pos,
            affinity: rng.pick(3) as u8,
            cleared: false,
            to: None,
            launch_ticks: None,
            stock: None,
            installation: (kind == SiteKind::Camp).then_some(12 + region(pos) as u8),
            grid: None,
            salvage: (kind == SiteKind::Field).then_some(12 + region(pos) as u8),
        });
    }
    for pair in &geo().rails {
        for n in 0..2 {
            out.push(Site {
                id: out.len() as u8,
                kind: SiteKind::Rail,
                pos: pair[n],
                affinity: 1,
                cleared: false,
                to: Some(pair[1 - n]),
                launch_ticks: Some(rail_ticks(pair[1 - n])),
                salvage: None,
                stock: None,
                installation: None,
                grid: None,
            });
        }
    }
    // Use an isolated draw for the grid layout. Changing a connection
    // never consumes any of the night encounter or equipment sequence.
    let mut circuit = Rng(rng.0 ^ 0x4bb3_e831_84d9_2361);
    for r in 0..4 {
        let fields: Vec<_> = out
            .iter()
            .enumerate()
            .filter(|(_, s)| s.kind == SiteKind::Field && region(s.pos) == r)
            .map(|(i, _)| i)
            .collect();
        let index = circuit.pick(2) as usize;
        let plant = fields[index];
        out[plant].installation = Some(FIRST_PLANT + r as u8);
        out[fields[1 - index]].installation = Some(16 + r as u8);
        let mut camps: Vec<_> = out
            .iter()
            .enumerate()
            .filter(|(_, s)| s.kind == SiteKind::Camp && region(s.pos) == r)
            .map(|(i, _)| i)
            .collect();
        camps.sort_by_key(|i| (out[*i].pos.dist(out[plant].pos) * 100.) as u32);
        for i in camps.into_iter().take(2) {
            out[i].grid = Some(plant as u8);
        }
    }
    // Each region holds one work camp per core. Visiting the nearest
    // cache is a way to find tools, not a source of a free boss counter.
    // A separate stream keeps the map, grid and first enemies identical.
    let mut freight = Rng(rng.0 ^ 0x81a4_1693_eb31_6459);
    for r in 0..4 {
        let first = freight.pick(3) as u8;
        let step = 1 + freight.pick(2) as u8;
        for (i, s) in
            out.iter_mut().filter(|s| s.kind == SiteKind::Camp && region(s.pos) == r).enumerate()
        {
            s.affinity = (first + i as u8 * step) % 3;
        }
    }
    // Draw modules without replacement from a shipment of nine.
    let mut order: Vec<_> = (0..out.len()).collect();
    for i in (1..order.len()).rev() {
        order.swap(i, freight.pick(i as u32 + 1) as usize);
    }
    let mut stock: Vec<u8> = Vec::new();
    for i in order {
        if out[i].kind != SiteKind::Cache {
            continue;
        }
        if stock.is_empty() {
            stock.extend(3..12);
        }
        out[i].stock = Some(stock.swap_remove(freight.pick(stock.len() as u32) as usize));
    }
    if profile == Profile::Fixture {
        out.retain(|s| s.pos.dist(START) < 100.);
        for (i, s) in out.iter_mut().enumerate() {
            s.id = i as u8;
            s.grid = None;
        }
    }
    out
}
pub const START: V = V(72., -86.);
pub fn blocked(p: V, pad: f32) -> bool {
    geo().landmarks.iter().any(|(_, x, z, r, _)| (p - V(*x, *z)).len2() < (r + pad) * (r + pad))
}
pub fn travel(mut pos: V, delta: V, arena: bool, pad: f32) -> V {
    if arena {
        return (pos + delta).limit(52. - pad).snap();
    }
    let e = geo().extent - pad;
    pos = pos + delta;
    pos = V(pos.0.clamp(-e, e), pos.1.clamp(-e, e));
    for &(_, x, z, r, _) in &geo().landmarks {
        let centre = V(x, z);
        let v = pos - centre;
        if v.len2() < (r + pad) * (r + pad) {
            let normal = if v.len() < 0.01 { V(1., 0.) } else { v.unit() };
            // Slide along the nearest tangent even on an almost head-on approach.
            let side = if normal.perpendicular().dot(delta) >= 0. { 1. } else { -1. };
            pos = centre
                + (normal * (r + pad)
                    + normal.perpendicular() * (side * 0.72 * (-delta.dot(normal)).max(0.)))
                .unit()
                    * (r + pad);
        }
    }
    pos.snap()
}
/// Clip a committed charge along its advertised bearing. Normal travelling
/// machinery slides around a support, but an announced straight stroke must
/// stop at the first obstruction, even if the endpoint beyond it is clear.
pub(crate) fn rush_end(start: V, dir: V, length: f32, pad: f32, arena: bool, night: Option<V>) -> V {
    let mut distance = length;
    if arena || night.is_some() {
        // Find the first ray intersection, not a radial projection of
        // the end. Keep the centreline aligned with the telegraph.
        let safe = if arena { 52. - pad } else { NIGHT_RADIUS - pad - 2. };
        let offset = start - night.unwrap_or(V::ZERO);
        let along = dir.dot(offset);
        let sideways = dir.perpendicular().dot(offset);
        let exit = (safe * safe - sideways * sideways).max(0.).sqrt() - along;
        distance = distance.min(exit.max(0.));
        if arena {
            return (start + dir * distance).snap();
        }
    }
    let edge = geo().extent - pad;
    for (position, speed) in [(start.0, dir.0), (start.1, dir.1)] {
        if speed.abs() > 0.0001 {
            distance = distance.min((edge - position * speed.signum()) / speed.abs());
        }
    }
    for &(_, x, z, r, _) in &geo().landmarks {
        let offset = V(x, z) - start;
        let along = dir.dot(offset);
        let radius = pad + r + 0.012;
        if along <= 0. || along >= distance + radius {
            continue;
        }
        let sideways = dir.perpendicular().dot(offset);
        let chord = radius * radius - sideways * sideways;
        if chord > 0. {
            distance = distance.min(along - chord.sqrt());
        }
    }
    (start + dir * distance.max(0.)).snap()
}
pub const NIGHT_RADIUS: f32 = 45.;
pub fn occluded(pos: V, dest: V) -> bool {
    geo().landmarks.iter().any(|&(_, x, z, r, _)| V(x, z).near_segment(pos, dest) < r - 0.15)
}
pub fn spillway(p: V) -> bool {
    let a = p.0.abs().min(p.1.abs());
    let b = p.0.abs().max(p.1.abs());
    a < 12. && geo().bridges.iter().all(|v| (b - v).abs() > 8.)
}
fn smooth(a: f32, b: f32, v: f32) -> f32 {
    let t = ((v - a) / (b - a)).clamp(0., 1.);
    t * t * (3. - 2. * t)
}
fn hill(p: V, c: V, r: f32) -> f32 {
    let t = (1. - (p - c).len2() / (r * r)).max(0.);
    t * t
}
const PLATEAUS: [f32; 4] = [62., 16., 17., 10.];
fn height_raw(p: V) -> f32 {
    let V(x, z) = p;
    let a = x.abs().min(z.abs());
    let b = x.abs().max(z.abs());
    let road = geo().bridges.iter().map(|v| (b - v).abs()).fold(99., f32::min);
    let channel = -4.4 * (1. - smooth(11., 23., a)) * smooth(7., 12., road);
    let t = (x * 0.031).sin() * (z * 0.024).sin()
        + 0.45 * ((x + z) * 0.071).cos()
        + 0.2 * (z * 0.117 - x * 0.037).sin();
    let h = match region(p) {
        0 => {
            22. + 0.095 * (-x - z)
                + 8. * t
                + 38. * hill(p, V(-264., -346.), 111.)
                + 30. * hill(p, V(-404., -133.), 138.)
                - 27. * hill(p, V(-161., -131.), 69.)
        }
        1 => {
            7. + 0.018 * (x - z)
                + 4.4 * t
                + 14. * hill(p, V(407., -400.), 120.)
                + 12. * hill(p, V(192., -122.), 99.)
        }
        2 => {
            let d = p.dist(V(-280., 253.));
            6. + t * 1.6
                + 11. * smooth(70., 101., d)
                + 14. * smooth(155., 191., d)
                + 11. * smooth(249., 280., d)
        }
        _ => {
            1.8 + 1.1 * t
                + 8. * smooth(312., 357., x + z)
                + 9. * smooth(515., 554., x + z)
                + 12. * smooth(717., 765., x + z)
        }
    };
    let flat = geo().night[region(p)];
    let plateau = PLATEAUS[region(p)];
    let h = plateau + (h - plateau) * smooth(47., 80., flat.dist(p));
    let ripple = (x * 0.23 + z * 0.14).cos() * (z * 0.292).sin() + 0.45 * (x * 0.405 - z * 0.221).cos();
    let broken = if region(p) == 0 {
        1.55
    } else if region(p) == 1 {
        0.41
    } else {
        0.26
    };
    let relief = smooth(53., 71., flat.dist(p)) * broken * ripple;
    channel + (h + relief) * smooth(25., if region(p) == 0 { 162. } else { 95. }, a)
}
pub const WIDTH: usize = 481;
// A shelf at the old work sites provides space to read an attack. Retain
// some of the slope so the outer routes still feed into the same hills.
fn terrace(p: V) -> f32 {
    let mut h = height_raw(p);
    for &(kind, x, z) in &geo().sites {
        let (inner, outer, gain) = match kind {
            SiteKind::Camp | SiteKind::Field => (18., 41., 0.86),
            SiteKind::Station => (6., 17., 0.72),
            SiteKind::Patrol => (8., 21., 0.39),
            _ => continue,
        };
        let center = V(x, z);
        let d = (p - center).len2();
        if d < outer * outer {
            let w = (1. - smooth(inner, outer, d.sqrt())) * gain;
            h += (height_raw(center) - h) * w;
        }
    }
    h
}
pub(crate) fn flood_line(p: V) -> f32 {
    -0.44 + 2.12 * smooth(22., 80., p.0.min(p.1))
}
fn etched(p: V) -> f32 {
    let mut y = terrace(p);
    // Silt fills the lowest depressions of the drowned avenues. Keep
    // the roadbed in the authoritative survey so movement, projectiles
    // and renderers all use the same immersed height.
    if p.0 > 20. && p.1 > 20. && p.0 < 300. && p.1 < 300. {
        let water = flood_line(p);
        let silt = 0.12 * (p.0 * 0.143).cos() * (p.1 * 0.211).sin() + 0.047 * ((p.0 + p.1) * 0.117).cos();
        y = y.max(water - 0.438 + silt);
    }
    for &[x, z, u, v, drop] in &geo().causeways {
        let (start, end) = (V(x, z), V(u, v));
        let line = end - start;
        let t = (p - start).dot(line) / line.len2();
        if !(-0.15..1.15).contains(&t) {
            continue;
        }
        let d = p.dist(start + line * t);
        if d > 34. {
            continue;
        }
        let deck = (1. - t) * terrace(start) + t * terrace(end);
        let ease = smooth(-0.145, 0.08, t) * smooth(1.145, 0.92, t) * (1. - smooth(6., 34., d));
        let depth = smooth(0.015, 0.42, t) * smooth(0.985, 0.58, t) * drop;
        y += (deck - depth - y) * ease;
    }
    y
}
// The surface travels under elevated decks. Avoid near-vertical slopes in
// a navigable cell by blending equal uphill and downhill grade envelopes.
// Forward and reverse sweeps use the map's two-metre grid spacing.
fn grade(v: &mut [f32]) {
    let step = 1.52;
    let slant = step * std::f32::consts::SQRT_2;
    for _ in 0..2 {
        for i in 1..WIDTH {
            v[i] = v[i].min(v[i - 1] + step);
        }
        for i in WIDTH..v.len() {
            let col = i % WIDTH;
            let mut h = v[i].min(v[i - WIDTH] + step);
            if col > 0 {
                h = h.min(v[i - 1] + step).min(v[i - 1 - WIDTH] + slant);
            }
            if col + 1 < WIDTH {
                h = h.min(v[i + 1 - WIDTH] + slant);
            }
            v[i] = h;
        }
        v.reverse();
    }
}
pub fn bake() -> Vec<i16> {
    let mut low: Vec<_> = (0..WIDTH * WIDTH)
        .map(|i| {
            let p = V((i % WIDTH) as f32 * 2. - 480., (i / WIDTH) as f32 * 2. - 480.);
            etched(p)
        })
        .collect();
    let mut high: Vec<_> = low.iter().map(|v| -v).collect();
    grade(&mut low);
    grade(&mut high);
    let mut output: Vec<_> = low.into_iter().zip(high).map(|(a, b)| (a - b) * 0.5).collect();
    let clamp_disc = |ground: &mut [f32], centre: V, level: f32, radius: f32, inner: f32| {
        for (i, h) in ground.iter_mut().enumerate() {
            let pos = V((i % WIDTH) as f32 * 2. - 480., (i / WIDTH) as f32 * 2. - 480.);
            let dist = pos.dist(centre);
            let range = inner * dist.min(radius) + 0.754 * (dist - radius).max(0.);
            *h = h.clamp(level - range, level + range);
        }
    };
    for &(kind, x, z) in &geo().sites {
        if matches!(kind, SiteKind::Field | SiteKind::Camp) {
            let c = V(x, z);
            let i = ((z + 480.) * 0.5).round() as usize * WIDTH + ((x + 480.) * 0.5).round() as usize;
            let y = output[i];
            clamp_disc(&mut output, c, y, 16., 0.14);
        }
    }
    // A repair gantry needs a level plinth. Its eastern installation
    // has a separate deck and must leave the road beneath it intact.
    for &(kind, x, z) in &geo().sites {
        let c = V(x, z);
        if kind == SiteKind::Station && crossing(c).is_none() {
            let i = ((z + 480.) * 0.5).round() as usize * WIDTH + ((x + 480.) * 0.5).round() as usize;
            let y = output[i];
            clamp_disc(&mut output, c, y, 6.85, 0.);
        }
    }
    // Level the receiving cradle and taper the shelf back into the grade.
    for &c in geo().rails.iter().flatten() {
        let i = ((c.1 + 480.) * 0.5).round() as usize * WIDTH + ((c.0 + 480.) * 0.5).round() as usize;
        let y = output[i];
        clamp_disc(&mut output, c, y, 6.4, 0.);
    }
    for (c, h) in geo().night.iter().zip(PLATEAUS) {
        clamp_disc(&mut output, *c, h, 47., 0.);
    }
    output.into_iter().map(|h| (h * 10.).round() as i16).collect()
}
// Survey bytes are shared by native, AMD64 and wasm. Platform trigonometric
// implementations never participate in runtime collision or movement.
pub fn field() -> &'static [i16] {
    static GRID: OnceLock<Vec<i16>> = OnceLock::new();
    GRID.get_or_init(|| {
        include_bytes!("../public/elevation.bin")
            .chunks_exact(2)
            .map(|v| i16::from_le_bytes([v[0], v[1]]))
            .collect()
    })
}
fn crossing(p: V) -> Option<(V, V, f32)> {
    for &[x, z, u, v, _] in &geo().causeways {
        let (start, end) = (V(x, z), V(u, v));
        let line = end - start;
        let t = (p - start).dot(line) / line.len2();
        if (0.0..=1.).contains(&t) && (p - (start + line * t)).len2() < 27.04 {
            return Some((start, end, t));
        }
    }
    None
}
pub fn deck(p: V) -> Option<f32> {
    crossing(p).map(|(start, end, t)| (1. - t) * height(start) + t * height(end))
}
pub fn surface(p: V) -> f32 {
    let h = height(p);
    deck(p).map_or(h, |v| v.max(h))
}
pub fn height(p: V) -> f32 {
    let lo = V(p.0.clamp(-480., 480.), p.1.clamp(-480., 480.));
    let V(x, z) = (lo + V(480., 480.)) * 0.5;
    let (i, j) = ((x as usize).min(WIDTH - 2), (z as usize).min(WIDTH - 2));
    let (u, v) = (x - i as f32, z - j as f32);
    let h = &field()[i + j * WIDTH..];
    ((1. - v) * ((1. - u) * h[0] as f32 + u * h[1] as f32)
        + v * ((1. - u) * h[WIDTH] as f32 + u * h[WIDTH + 1] as f32))
        * 0.1
}

/// Direct lines intersect the landscape and the underside of a bridge.
/// Artillery can arc over a crest but cannot fire through a bridge slab.
/// Positions are centres of the physical emitters, not feet.
pub fn clear_shot(from: V, source: f32, to: V, target: f32, arc: f32) -> bool {
    let line = to - from;
    let len = line.len();
    if len > 66. || occluded(from, to) {
        return false;
    }
    let steps = (len.max((target - source).abs()) / 1.35).ceil().clamp(2., 64.) as u32;
    let mut under = false;
    let mut over = false;
    for i in 0..=steps {
        let s = i as f32 / steps as f32;
        let point = from + line * s;
        let y = source + (target - source) * s + arc * 4. * s * (1. - s);
        let floor = height(point);
        if floor > y + 0.16 {
            return false;
        }
        if let Some(deck) = deck(point).filter(|d| *d > floor + 0.8) {
            if y >= deck - 0.08 {
                over = true
            } else if y <= deck - 1.55 {
                under = true
            } else {
                return false;
            };
            if over && under {
                return false;
            }
        } else {
            over = false;
            under = false;
        }
    }
    true
}
/// A causeway has two traversable levels. Walk onto the deck from its
/// approaches or pass below from the ravine. A jump can clear a low edge.
pub fn support(p: V, feet: f32) -> f32 {
    let deck = surface(p);
    if deck <= feet + 1.24 {
        return deck;
    }
    let below = height(p);
    if deck - below > 2.36 {
        below
    } else {
        deck
    }
}
