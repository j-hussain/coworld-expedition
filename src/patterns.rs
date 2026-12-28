//! Author attack geometry once. The same primitives are sent to policies and
//! drawn by the client, with explicit impact times for multi-beat sequences.
use crate::{
    content::{Design, Pattern, Pattern::*},
    *,
};
use serde_json::json;

struct Attack {
    tick: u32,
    id: u16,
    pattern: Pattern,
    power: i32,
    aff: u8,
    casts: Vec<Hazard>,
}
impl Attack {
    #[allow(clippy::too_many_arguments)]
    fn put(
        &mut self,
        shape: Shape,
        a: V,
        b: V,
        r: f32,
        inner: f32,
        delay: u32,
        duration: u32,
        ratio: f32,
        pull: f32,
    ) {
        self.casts.push(Hazard {
            id: 0,
            source: self.id,
            pattern: self.pattern,
            shape,
            a: a.cm(),
            b: b.cm(),
            radius: r,
            inner,
            start: self.tick,
            impact: self.tick + delay,
            end: self.tick + delay + duration,
            damage: (self.power as f32 * ratio).round() as i32,
            affinity: self.aff,
            pull,
            bound: None,
            front: None,
            echo: None,
            charged: false,
            port: None,
            feed: None,
            sweep: None,
            guide: None,
            haul: None,
            beam: shape == Shape::Line
                && matches!(
                    self.pattern,
                    Beam | Lance | Satellite | Backfeed | Link | Bore | Triangulate | Broadside
                ),
            screen: None,
            struck: 0,
        })
    }
    fn disk(&mut self, p: V, r: f32, delay: u32, force: f32) {
        self.put(Shape::Disk, p, V::ZERO, r, 0., delay, 3, force, 0.);
    }
    fn line(&mut self, a: V, b: V, r: f32, delay: u32, force: f32) {
        self.put(Shape::Line, a, b, r, 0., delay, 3, force, 0.);
    }
    fn ring(&mut self, p: V, inner: f32, r: f32, delay: u32) {
        self.put(Shape::Ring, p, V::ZERO, r, inner, delay, 4, 1., -2.);
    }
    fn pool(&mut self, p: V, r: f32, delay: u32) {
        self.put(Shape::Pool, p, V::ZERO, r, 0., delay, 106, 0.38, 0.);
    }
}
impl Game {
    pub(crate) fn wind_up(&mut self, index: usize, pattern: Pattern, focus: usize) {
        if pattern == Tension {
            return self.plant(index, focus);
        }
        let e = &self.enemies[index];
        let d = Design::for_kind(e.kind, e.phase);
        let arena = self.arena();
        let major = e.major();
        let hard = major && self.stage != Stage::Night1;
        let expanded = e.phase > 1;
        let size = e.radius;
        let start = e.pos;
        let target = &self.team[focus];
        let aim = target.pos;
        let dir = if (aim - start).len() > 0.01 { (aim - start).unit() } else { V(1., 0.) };
        let side = dir.perpendicular();
        let reach = if major { 57. } else { d.reach + 6. };
        let wind = match pattern {
            Meridian | Aperture | Parallax | Windrow | Drawdown | Downburst | Compactor | Trawl
            | Flashover | Lockdown | Crossing | Cascade => 39,
            Blowdown => 43,
            Haul => 80,
            Bore => 54,
            Triangulate => 47,
            Winch => 42,
            Broadside => 39,
            Refraction => 37,
            Traverse => 32,
            Winnow => 30,
            Pour => 34,
            Sluice => 31,
            Cut | Arc => 16,
            Rush | Beam | Lance | Wake => 24,
            Slam | Pulse | Mortar | Salvo | Drill => 30,
            Split | Collapse | Hammer | Tractor | Barricade => 44,
            _ => 34,
        } + if major { 4 } else { 0 };
        let power = if hard {
            d.damage + 7
        } else if major {
            d.damage + 3
        } else {
            d.damage
        };
        let mut a = Attack { tick: self.tick, id: e.id, pattern, power, aff: e.affinity, casts: vec![] };
        let mut destination = None;
        match pattern {
            // These signals have explicit timing tied to a transformation.
            Jettison | Link | Inversion | Keel | Capacitor | Vortex | Fracture | Tension | Discharge
            | Backfeed | Recoil | Lens => return,
            Meridian | Aperture | Parallax | Windrow | Drawdown | Downburst | Compactor | Trawl
            | Flashover | Lockdown | Crossing | Cascade => {
                a.night_tool(e, &self.team, focus, wind);
            }
            Blowdown => {
                // Open the valve facing the selected contact. Two outward
                // bursts of steam, then a low recoil across the deck. The
                // warm side of the wreck remains exposed after release.
                let Some(hull) = e.wreck() else { return };
                let valve = hull.closest(aim).cm();
                let axis = if aim.dist(valve) > 0.05 { (aim - valve).unit() } else { dir };
                a.aff = 0;
                a.put(Shape::Fan, valve, axis, 39., 0.48, wind, 4, 1.37, -7.);
                a.put(Shape::Disk, valve, V::ZERO, 11.94, 0., wind + 16, 4, 1.07, -4.);
                a.put(Shape::Low, valve, V::ZERO, 29.71, 0., wind + 35, 4, 0.96, 5.);
            }
            Tripline => a.return_lines(e, aim, focus, wind, &self.enemies),
            Haul => a.haul(e, &self.team, focus, wind),
            Traverse => a.traverse(e, dir, wind),
            Winnow => a.winnow(e, dir, wind),
            Pour => a.pour(e, dir, aim, wind),
            Sluice => a.sluice(e, wind),
            Refraction => a.refraction(e, wind),
            Broadside => a.broadside(e, dir, wind, &self.enemies),
            Winch => a.winch(e, dir, wind),
            Bore => a.bore(e, target.pos, focus, wind),
            Triangulate => a.triangulate(e, target.pos, focus, wind),
            Cut => a.put(Shape::Fan, start, dir, size + 5.3, 0.08, wind, 5, 1., -2.),
            Slam => {
                a.disk(start, size + 5.8, wind, 1.12);
                if e.kind >= 12 {
                    a.ring(start, size + 5.8, size + 11.8, wind + 11);
                }
            }
            Beam => a.line(start, start + dir * reach, if major { 2.9 } else { 1.45 }, wind, 1.),
            Mortar => {
                a.disk(aim, if major { 8. } else { 4.7 }, wind, 1.);
                if major {
                    a.ring(aim, 8., 16., wind + 11)
                }
            }
            Rush => {
                let len = (start.dist(aim) + 6.).min(if major { 32. } else { 16. });
                let night = matches!(self.stage, Stage::Night1 | Stage::Night2).then_some(self.center);
                let end = world::rush_end(start, dir, len, e.travel_pad(arena), arena, night);
                if start.dist(end) < 1.35 {
                    // There is no run-up. Signal the stationary strike from
                    // the beginning instead of drawing an empty runway.
                    return self.wind_up(index, if major { Slam } else { Cut }, focus);
                }
                // The long stripe warns of the swept route. Impact follows
                // the travelling chassis over thirteen simulation frames.
                a.put(Shape::Line, start, end, size + 1.25, 0., wind, 13, 1., 0.);
                destination = Some((end, 13));
                if major && expanded {
                    a.disk(end, size + 5., wind + 16, 1.1);
                }
            }
            Pulse => {
                a.put(
                    Shape::Low,
                    start,
                    V::ZERO,
                    size + if major { 17. } else { 7. },
                    0.,
                    wind,
                    4,
                    1.,
                    -4.,
                );
                if major {
                    a.ring(start, size + 17., size + 30., wind + 15);
                }
            }
            Orbit => {
                // Crossing rotating cutters with a second offset pass.
                for (n, direction) in DIRS.iter().take(if major { 4 } else { 2 }).enumerate() {
                    let v = dir.rot(direction.0, direction.1);
                    a.line(start - v * reach, start + v * reach, 2.15, wind + n as u32 * 5, 0.78);
                }
                if expanded {
                    a.ring(start, size + 7., size + 15., wind + 27);
                }
            }
            Lance => {
                let s = if major { 2.9 } else { 1.6 };
                a.line(start, start + dir * reach, s, wind, 1.15);
                for x in [-1., 1.] {
                    a.line(
                        start + side * s * 3. * x,
                        start + side * s * 3. * x + dir * reach,
                        s,
                        wind + 9,
                        0.8,
                    );
                }
            }
            Crush => {
                a.disk(aim, 8.3, wind, 1.4);
                a.put(Shape::Low, aim, V::ZERO, 18., 0., wind + 13, 4, 0.67, -4.);
            }
            Mend => a.disk(aim, 4., wind, 0.54),
            Salvo => {
                let count = if major { 5 } else { 3 };
                for n in 0..count {
                    let v = aim + target.velocity.limit(9.) * (n as f32 * 0.25);
                    a.disk(v, if major { 5.3 } else { 3.4 }, wind + n * 8, 0.61);
                }
            }
            Sweep => {
                a.put(Shape::Fan, start, dir, size + 8., -0.33, wind, 5, 1.13, -4.);
                if major || expanded {
                    a.put(Shape::Fan, start, -dir, size + 13., -0.26, wind + 14, 5, 1., -3.);
                }
            }
            Crossfire => {
                let axis = if e.step.is_multiple_of(2) { V(1., 0.) } else { dir };
                for (n, v) in [axis, axis.perpendicular()].iter().enumerate() {
                    a.line(aim - *v * reach, aim + *v * reach, 2.7, wind + n as u32 * 8, 1.);
                }
                if expanded {
                    a.pool(aim, 6., wind + 12);
                }
            }
            Barrage => {
                for (n, p) in self.team.iter().enumerate() {
                    if p.living() {
                        a.disk(p.pos, 6., wind + 4 * n as u32, 0.92);
                    }
                }
                if hard {
                    a.ring(aim, 6., 12., wind + 21);
                }
            }
            Vents => {
                a.pool(aim, if major { 7. } else { 4.2 }, wind);
                if e.kind >= 12 {
                    for v in [dir, side, -side] {
                        a.pool(start + v * (size + 5.), 5.5, wind + 8);
                    }
                }
            }
            Hammer => {
                for x in [-1., 1.] {
                    let edge = start + side * (x * 6.3);
                    a.line(edge, edge + dir * 23., 4.8, wind, 1.18);
                }
                a.disk(start + dir * 12., 8., wind + 14, 1.1);
            }
            Grid => {
                for n in -2..=2 {
                    let m = aim + side * (n as f32 * 8.);
                    a.line(m - dir * reach, m + dir * reach, 1.72, wind, 0.89);
                }
                if major && expanded {
                    for n in -2..=2 {
                        let m = aim + dir * (n as f32 * 9.);
                        a.line(m - side * reach, m + side * reach, 2., wind + 17, 0.91);
                    }
                }
            }
            Chains => {
                a.put(
                    Shape::Line,
                    start,
                    start + dir * reach,
                    if major { 3. } else { 2. },
                    0.,
                    wind,
                    5,
                    0.75,
                    8.,
                );
                a.disk(start, size + 7., wind + 16, 1.21);
            }
            Split => {
                // A marked overload discharges into every chassis in its footprint.
                a.put(Shape::Share, aim, V::ZERO, 8.8, 0., wind, 0, 2.4, 0.);
                a.ring(aim, 8.8, 18., wind);
                for h in &mut a.casts {
                    h.bound = Some(focus)
                }
            }
            Surge => {
                for n in 0..if major { 4 } else { 2 } {
                    a.ring(start, size + n as f32 * 6., size + 6. + n as f32 * 6., wind + n * 8);
                }
            }
            Flood => {
                a.put(Shape::Low, aim, V::ZERO, if major { 17. } else { 6.7 }, 0., wind, 5, 0.85, -6.);
                if major {
                    a.pool(aim, 7., wind + 7);
                }
            }
            Satellite => {
                for (i, n) in [0, 3, 5].into_iter().enumerate() {
                    let origin = if e.kind == 33 {
                        enemies::orbit(start, self.tick)[i]
                    } else {
                        start + DIRS[(n + e.step as usize) % 8] * 21.
                    };
                    a.line(origin, aim + (aim - origin).unit() * 13., 2., wind + n as u32 * 2, 0.8);
                }
            }
            Furnace => {
                a.pool(start, size + 4., wind);
                a.ring(start, size + 4., size + 17., wind + 13);
                if hard {
                    a.ring(start, size + 17., size + 29., wind + 25);
                }
            }
            Collapse => {
                a.ring(start, size + 6., 63., wind);
                a.disk(start, size + 6., wind + 22, 1.15);
            }
            Tractor => {
                a.put(Shape::Disk, start, V::ZERO, 44., 0., wind - 12, 4, 0.38, 11.);
                a.disk(start, size + 7., wind + 9, 1.11);
            }
            Wake => {
                for n in -1..=1 {
                    let m = aim + dir * (n as f32 * 10.);
                    a.line(m - side * reach, m + side * reach, 3.4, wind + (n + 1) as u32 * 9, 0.97);
                }
            }
            Arc => {
                a.put(Shape::Fan, start, dir, reach, 0.82, wind, 4, 0.83, 0.);
                if major {
                    a.put(Shape::Fan, start, side, reach, 0.48, wind + 14, 4, 1., 0.)
                }
            }
            Seeds => {
                for (n, p) in self.team.iter().enumerate() {
                    if p.living() && p.pos.dist(start) < reach + 10. {
                        a.disk(p.pos, 5., wind + 3 * n as u32, 0.81);
                        a.pool(p.pos, 4.6, wind + 16);
                    }
                }
            }
            Drill => {
                a.disk(aim, if major { 8. } else { 4. }, wind, 1.13);
                a.line(start, aim, 3., wind + 10, 0.78);
                if major {
                    a.ring(aim, 8., 19., wind + 17);
                }
            }
            Barricade => {
                let m = start + dir * (size + 5.);
                a.line(m - side * 15., m + side * 15., 2.6, wind, 0.85);
                a.put(Shape::Fan, start, dir, size + 8., 0., wind + 10, 5, 0.8, -8.);
            }
            Ricochet => {
                a.line(start, aim, 1.7, wind, 0.92);
                for p in &self.team {
                    if p.pos != aim && p.pos.dist(aim) < 24. && p.living() {
                        a.line(aim, p.pos, 1.8, wind + 12, 0.75);
                    }
                }
            }
            Scorch => {
                a.line(start, aim + dir * 8., 2.3, wind, 0.87);
                a.pool(aim, if major { 6.5 } else { 4. }, wind + 6);
            }
        }
        // Telegraph the compulsory motion and the final point of impact.
        let e = &mut self.enemies[index];
        e.timing = [self.tick, self.tick + wind];
        e.focus = focus;
        e.face = dir.cm();
        e.charge = wind;
        e.pattern = Some(pattern);
        e.step += 1;
        e.destination = destination;
        let end = a
            .casts
            .iter()
            .map(|h| {
                if h.sweep.is_some() || h.front.is_some() || h.pattern == Crossing {
                    h.end
                } else {
                    h.impact
                }
            })
            .max()
            .unwrap_or(self.tick + wind);
        // Recovery cannot change the bearing of a second pass. Pools are
        // independent once laid. The cooldown includes windup and motion,
        // so it is a single readable countdown to the next possible attack.
        let contact = a
            .casts
            .iter()
            .map(|h| if h.shape == Shape::Pool { h.impact } else { h.end })
            .max()
            .unwrap_or(end);
        e.locked = (contact - self.tick + 1).max(wind + if major { 11 } else { 7 });
        // Recovery follows the last contact, including any second pass.
        // The absolute end date already contains the anticipation period.
        e.cooldown = (end - self.tick + d.gap + if major && !hard { 10 } else { 0 }).max(e.locked + 6);
        for mut h in a.casts {
            self.sequence += 1;
            h.id = self.sequence;
            self.hazards.push(h);
        }
        let id = e.id;
        self.log("windup", json!({"source":id,"pattern":pattern,"agent":focus,"impact":self.tick+wind}));
    }
    pub(crate) fn impacts(&mut self) {
        let now = self.tick;
        let mut struck = [false; 3];
        for n in 0..self.hazards.len() {
            if self.hazards[n].haul.is_some() && self.tighten(n) {
                continue;
            }
            let current = &mut self.hazards[n];
            if let Some(i) = current.bound {
                if now <= current.impact && self.team[i].living() {
                    current.a = self.team[i].pos.cm()
                }
            }
            if let Some((seat, lock)) = current.guide {
                if now <= lock && self.team[seat].living() {
                    current.aim_instrument(self.team[seat].pos);
                    if current.pattern == Bore && current.beam {
                        if let Some(gun) = self.enemies.iter_mut().find(|m| m.id == current.source) {
                            gun.face = (current.b - current.a).unit().cm();
                        }
                    }
                }
            }
            if current.sweep.is_some() {
                current.b = current.swept_tip(now);
            }
            current.screen = current.trace_shield(&self.team);
            let h = *current;
            if now < h.impact || now > h.end {
                continue;
            }
            if h.shape == Shape::Pool && !(now - h.impact).is_multiple_of(18) {
                continue;
            }
            if h.pattern == Backfeed && self.shunt(&h) {
                continue;
            }
            if now == h.impact {
                let mut event = json!({"id":h.id,"source":h.source,"x":h.a.0,"y":h.a.1,"shape":h.shape});
                if h.pattern == Blowdown && h.shape == Shape::Fan {
                    if let Some(e) = self.enemies.iter_mut().find(|e| e.id == h.source) {
                        e.vent = Some((h.a, 9., now + 96));
                    }
                }
                if h.pattern == Backfeed {
                    event["beam_end"] = json!(h.screen.map_or(h.b, |(_, point)| point));
                }
                self.log("impact", event);
            }
            // An airborne or evading construct is not part of the ground
            // path. Two or more grounded hulls vent the source. A lone pilot
            // can still time an evade, at the cost of losing that opening.
            let conducting = self.team.each_ref().map(|p| {
                p.living()
                    && h.shape == Shape::Share
                    && h.covers(p.pos)
                    && p.lift + p.drop < 0.68
                    && p.travel.is_none()
                    && p.invuln == 0
            });
            let count = conducting.iter().filter(|v| **v).count().max(1) as i32;
            let grounded = count >= 2;
            if grounded {
                if let Some(source) = self.enemies.iter_mut().find(|e| e.id == h.source) {
                    source.vulnerable = source.vulnerable.max(65 + 9 * count as u32);
                    if source.break_left == 0 {
                        source.stability = (source.stability - source.max_stability / 7).max(1);
                    }
                }
                for (i, in_loop) in conducting.iter().enumerate() {
                    if *in_loop {
                        self.team[i].stats.shared += 1;
                    }
                }
                self.log(
                    "grounded",
                    json!({"source":h.source,"agent":h.bound,"crew":conducting,"x":h.a.0,"y":h.a.1}),
                );
            }
            for (i, already) in struck.iter_mut().enumerate() {
                let p = &self.team[i];
                if !p.living() || h.struck & (1 << i) != 0 || !h.active_at(p.pos, now) {
                    continue;
                }
                if (h.shape == Shape::Low || h.shape == Shape::Pool) && p.lift + p.drop > 0.68 {
                    // Record crossing the initial front only. Descending
                    // onto an active wave can still cause a later hit.
                    let crossed = h.front.is_some() && !h.active_at(p.pos, now.saturating_sub(1));
                    if (now == h.impact || crossed) && p.cast.is_some_and(|c| c.op == Op::Jump) {
                        self.contact("airborne", json!({"agent":i}), Some(&h));
                    }
                    continue;
                }
                if h.pattern == Tension && h.shape == Shape::Low && p.invuln == 0 {
                    self.attach(i, &h);
                }
                let p = &self.team[i];
                if self.stage.day() {
                    // Bluffs screen direct fire in either direction. Remote
                    // area strikes still threaten a pilot behind cover.
                    if matches!(
                        h.pattern,
                        Cut | Sweep | Slam | Lance | Beam | Rush | Arc | Drill | Traverse
                    ) {
                        if let Some(e) = self.enemies.iter().find(|e| e.id == h.source) {
                            if !world::clear_shot(
                                e.pos,
                                e.base + 1. + 0.41 * e.radius,
                                p.pos,
                                p.height() + 1.48,
                                0.,
                            ) {
                                continue;
                            }
                        }
                    } else if matches!(h.pattern, Mortar | Barrage | Salvo)
                        && world::deck(p.pos).is_some_and(|d| d > p.height() + 2.)
                    {
                        continue;
                    }
                }
                if h.shape != Shape::Pool {
                    self.hazards[n].struck |= 1 << i;
                }
                if *already && h.shape != Shape::Pool {
                    continue;
                }
                if h.pull != 0.
                    && p.invuln == 0
                    && self.brace(i, &h).is_none()
                    && h.shelter(&self.team, i).is_none()
                {
                    let offset = h.a - p.pos;
                    let delta = offset.unit() * h.pull.min(offset.len());
                    self.team[i].impulse = Some((p.impulse.unwrap_or(V::ZERO) + delta).limit(12.).snap());
                }
                *already = true;
                let power =
                    if grounded && conducting[i] { (h.damage * 3 / 5 / count).max(1) } else { h.damage };
                let hp = self.team[i].hp;
                self.hurt(i, power, Some(&h));
                if h.pattern == Refraction
                    && h.echo.is_none()
                    && self.team[i].hp < hp
                    && !self.hazards[n].charged
                {
                    self.hazards[n].charged = true;
                    self.reflect(h, i);
                }
            }
            if now == h.end && h.pattern == Refraction && h.echo.is_none() && !self.hazards[n].charged {
                self.overload(h);
            }
        }
        self.hazards.retain(|h| h.end >= now);
    }
}

mod handoff;
mod haul;
mod instruments;
mod plants;
mod pressure;
mod reconfigure;
mod restart;
mod tension;
