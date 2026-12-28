use crate::{content::*, world::*, *};
use serde_json::{json, Value};

impl Game {
    pub fn new(setup: Setup) -> Self {
        let mut rng = Rng(setup.seed as u64);
        let team = std::array::from_fn(|i| {
            let mut p = Player::new(i, setup.classes[i]);
            if setup.profile == Profile::Compact {
                p.kits = 2;
            }
            p
        });
        let sites = survey(&mut rng, setup.profile);
        let first = rng.pick(4) as u8;
        let next = (first + 1 + rng.pick(3) as u8) % 4;
        let night = [first, next].map(|r| 20 + r * 3 + rng.pick(3) as u8);
        let mut g = Self {
            setup,
            tick: 0,
            stage: Stage::Day1,
            since: 0,
            limit: 0,
            center: V::ZERO,
            docked: 0,
            rng,
            team,
            enemies: vec![],
            sites,
            hazards: vec![],
            xp: 0,
            level: 1,
            cleared: vec![],
            bosses: vec![],
            night,
            outcome: None,
            sequence: 0,
            serial: 0,
            progress: 0.,
            events: vec![],
            timeline: vec![],
            stats: [0; 4],
            periods: [0; 6],
            supplies: vec![],
        };
        g.enter(Stage::Day1);
        g
    }
    pub fn over(&self) -> bool {
        self.outcome.is_some()
    }
    pub fn arena(&self) -> bool {
        self.stage == Stage::Final
    }
    pub fn info(&self) -> Value {
        let s = &self.setup;
        json!({"profile":s.profile,"names":s.names,"classes":s.classes,"boss":s.boss,"sites":self.sites,
            "weakness":weakness(FINAL+s.boss),"closing_ticks":s.profile.pacing().closing*HZ,
            "hz":HZ,"step":STEP,"extent":geo().extent,"obstacles":geo().landmarks.iter().map(|(_,x,z,r,_)|[x,z,r]).collect::<Vec<_>>(),
            "bridges":geo().bridges,"causeways":geo().causeways,"site_heights":self.sites.iter().map(|s|(surface(s.pos)*100.).round()/100.).collect::<Vec<_>>(),"native":CHANNEL,
            "coupling":{"residue":RESIDUE,"window":COUPLE_TICKS,"force":COUPLE_FORCE},
            "kits":self.team.each_ref().map(|p|(0..7).map(|key|ability(p.class,key)).collect::<Vec<_>>())})
    }
    pub fn detected(&self, e: &Enemy) -> bool {
        e.hp > 0 && (e.site.is_none() || self.team.iter().any(|p| p.living() && p.pos.dist(e.pos) <= 60.))
    }
    pub fn results(&self) -> Value {
        json!({"scores":[self.score(),self.score(),self.score()],"outcome":self.outcome,"stage":self.stage,
            "ticks":self.tick,"seed":self.setup.seed,"profile":self.setup.profile,"boss":self.setup.boss,
            "classes":self.setup.classes,"xp":self.xp,"level":self.level,"defeated":self.bosses,"progress":self.progress,
            "alive":self.team.iter().filter(|p|p.living()).count(),"cleared":self.cleared,"timeline":self.timeline,
            "periods":self.periods,"encounters":self.stats,"players":self.team.each_ref().map(|p|json!({"stats":p.stats,"gear":p.gear,"hp":p.hp,"kits":p.kits})),
            "checksum":self.fingerprint()})
    }
    pub fn fingerprint(&self) -> u32 {
        // A small deterministic divergence sentinel over the complete rule state.
        // This covers setup, including names, and the event history. Host timings are kept out.
        let bytes = serde_json::to_vec(self).unwrap();
        // The public hazard representation deliberately omits the hit
        // latches. Include them in the private divergence check.
        let latches = self.hazards.iter().flat_map(|h| [h.struck, u8::from(h.charged)]);
        bytes.into_iter().chain(latches).fold(2166136261u32, |h, b| (h ^ b as u32).wrapping_mul(16777619))
    }
    pub fn score(&self) -> f32 {
        if self.outcome == Some("victory") {
            return 1.;
        }
        let work = (self.stats[0] + 2 * self.stats[1] + 4 * self.stats[2]).min(12) as f32;
        let stage = match self.stage {
            Stage::Day1 => 0.005 * work,
            Stage::Night1 => 0.06 + 0.19 * self.progress,
            Stage::Day2 => 0.28,
            Stage::Night2 => 0.30 + 0.22 * self.progress,
            Stage::Prepare | Stage::Final => 0.55 + 0.37 * self.progress,
        };
        (stage * 10000.).round() / 10000.
    }
    pub fn storm(&self) -> Storm {
        let remaining = self.limit.saturating_sub(self.tick);
        if self.stage.day() {
            let window = self.setup.profile.pacing().closing * HZ;
            let t = (remaining as f32 / window as f32).min(1.);
            let start = if self.setup.profile == Profile::Fixture { 110. } else { 1220. };
            Storm {
                center: self.center,
                docked: self.docked,
                radius: (NIGHT_RADIUS + (start - NIGHT_RADIUS) * t * t),
                remaining,
                closing: remaining <= window,
            }
        } else {
            Storm {
                center: self.center,
                docked: self.docked,
                radius: match self.stage {
                    Stage::Prepare => 1220.,
                    Stage::Final => 52.,
                    _ => NIGHT_RADIUS,
                },
                remaining,
                closing: !self.arena() && self.stage != Stage::Prepare,
            }
        }
    }
    pub(crate) fn log(&mut self, kind: &'static str, mut event: Value) {
        event["tick"] = json!(self.tick);
        event["kind"] = json!(kind);
        if matches!(
            kind,
            "stage"
                | "boss"
                | "phase"
                | "wipe"
                | "collapse"
                | "victory"
                | "storm"
                | "dispatch"
                | "dock"
                | "recover"
                | "down"
                | "revive"
                | "reboot"
                | "recall"
                | "level"
        ) {
            self.timeline.push(event.clone());
        }
        self.events.push(event);
    }
    pub(crate) fn emit(&mut self, kind: &'static str, i: usize, pos: V, amount: i32) {
        self.log(kind, json!({"agent":i,"x":pos.cm().0,"y":pos.cm().1,"amount":amount}));
    }
    pub(crate) fn spawn(&mut self, kind: u8, pos: V, site: Option<u8>, aff: u8, hp: i32) {
        self.serial += 1;
        let mut enemy = Enemy::spawn(self.serial, kind, pos, site, aff, hp);
        if self.arena() {
            enemy.base = 0.;
        }
        let n = Design::for_kind(kind, 1).moves.len();
        if !enemy.major() {
            enemy.step = self.rng.pick(n as u32);
        }
        let scale = match self.setup.profile {
            Profile::Fixture => 0.18,
            Profile::Compact => 0.91,
            _ => 1.,
        };
        if site.is_some() && kind >= 12 {
            enemy.stability = enemy.stability * 3 / 2;
            enemy.max_stability = enemy.stability;
        }
        if site.is_none() {
            enemy.max_stability = (enemy.stability as f32 * scale) as i32;
            enemy.stability = enemy.max_stability;
        }
        self.enemies.push(enemy);
    }
    fn populate(&mut self) {
        for n in 0..self.sites.len() {
            let s = &self.sites[n];
            if s.cleared {
                continue;
            }
            let (kind, center, id, aff) = (s.kind, s.pos, s.id, s.affinity);
            let r = region(center) as u8;
            let roll = self.rng.pick(3) as u8;
            let mut group = vec![];
            match kind {
                SiteKind::Camp => {
                    group.extend([12 + r, r * 3 + roll, r * 3 + (roll + 1) % 3, r * 3 + (roll + 2) % 3])
                }
                SiteKind::Field => {
                    group.push(s.installation.expect("surveyed field"));
                    // A heavy working installation always has a local escort.
                    // On the second day the returning crews field a pair.
                    group.push(r * 3 + roll);
                    if self.stage.second() {
                        group.push(r * 3 + (roll + 1) % 3);
                    }
                }
                SiteKind::Patrol => {
                    group.extend([r * 3 + roll, r * 3 + (roll + 1) % 3]);
                    if self.rng.pick(3) == 0 {
                        group.push(r * 3 + (roll + 2) % 3);
                    }
                }
                _ => continue,
            }
            for (j, k) in group.into_iter().enumerate() {
                // Place the cutters and ranged support on separate bearings.
                // Keep an opening through which a pilot can reach the centre.
                let offset = if j == 0 {
                    V::ZERO
                } else {
                    let distance = self.rng.pick(6) as f32
                        + match kind {
                            SiteKind::Patrol => 10.,
                            SiteKind::Camp => 12.,
                            _ => 15.,
                        };
                    DIRS[(j * 3 + id as usize) % 8] * distance
                };
                let p = travel(center, offset, false, 3.);
                let scale = if self.setup.profile == Profile::Fixture {
                    0.48
                } else {
                    (if self.stage.second() { 1.29 } else { 1. })
                        * match kind {
                            SiteKind::Field => 1.95,
                            SiteKind::Camp => 1.72,
                            _ => 1.48,
                        }
                };
                self.spawn(k, p, Some(id), aff, (Design::for_kind(k, 1).hp as f32 * scale) as i32);
            }
        }
        self.refresh_grid();
    }
    fn enter(&mut self, stage: Stage) {
        self.stage = stage;
        self.since = self.tick;
        self.progress = 0.;
        self.enemies.clear();
        self.hazards.clear();
        self.supplies.clear();
        let pace = self.setup.profile.pacing();
        let day = usize::from(stage.second());
        self.limit = self.tick
            + HZ * match stage {
                Stage::Day1 | Stage::Day2 => pace.day,
                Stage::Night1 | Stage::Night2 => pace.nights[day],
                Stage::Prepare => pace.prep,
                Stage::Final => pace.end,
            };
        self.log("stage", json!({"stage":stage}));
        if matches!(stage, Stage::Day2 | Stage::Prepare | Stage::Final) {
            for (i, p) in self.team.iter_mut().enumerate() {
                p.cast = None;
                p.travel = None;
                p.stagger = 0;
                p.velocity = V::ZERO;
                p.drop = 0.;
                p.fall_speed = 0.;
                p.signal = None;
                p.trade = None;
                p.guard = 0;
                p.counter = 0;
                p.busy = 0;
                p.lift = 0.;
                p.zone = None;
                p.down = 0;
                p.stability = 100;
                p.energy = 100;
                p.revives = 0;
                p.reboots = 0;
                p.invuln = 45;
                p.hp = (p.hp + p.max_hp / 2).min(p.max_hp);
                if stage != Stage::Final && (self.setup.profile != Profile::Compact || p.kits < 2) {
                    p.kits = (p.kits + 1).min(4);
                }
                if stage == Stage::Prepare {
                    p.hp = p.max_hp;
                    p.cd = [0; 7];
                }
                if stage == Stage::Final || p.pos.dist(self.center) > 54. || stage == Stage::Prepare {
                    p.pos = if stage == Stage::Final {
                        V((i as f32 - 1.) * 5., 29.)
                    } else {
                        self.center + V(i as f32 * 4. - 4., 11.)
                    };
                    p.face = V(0., -1.);
                }
            }
        }
        if stage.day() || matches!(stage, Stage::Prepare | Stage::Final) {
            self.docked = 0;
        }
        if stage.day() {
            self.center = if self.setup.profile == Profile::Fixture {
                START
            } else {
                geo().night[((self.night[day] - 20) / 3) as usize]
            };
            self.populate();
        } else if stage != Stage::Prepare {
            let (kind, hp, m) = if self.arena() {
                self.center = V::ZERO;
                let id = FINAL + self.setup.boss;
                (id, Design::for_kind(id, 1).hp * 13 / 10, 2)
            } else {
                (self.night[day], [10700, 17200][day], day)
            };
            let hp = (hp as f32 * pace.durability[m]) as i32;
            self.spawn(kind, self.center, None, weakness(kind), hp);
            self.enemies[0].support = u32::from(self.docked) * 9 * HZ;
            for (i, p) in self.team.iter_mut().enumerate() {
                if p.travel.is_none() && p.pos.dist(self.center) < self.enemies[0].radius + 1. {
                    p.pos = self.center + DIRS[i * 2] * (self.enemies[0].radius + 2.);
                }
            }
            for p in &mut self.team {
                p.revives = 0;
                // A launch already in progress finishes after dark.
                if matches!(p.cast, Some(Cast { op: Op::Use | Op::Recall, .. })) {
                    p.cast = None;
                    p.busy = 0;
                }
            }
            self.log("boss", json!({"enemy":kind,"stage":stage}));
        }
        for p in &mut self.team {
            p.tether = None;
            p.impulse = None;
            p.base = if stage == Stage::Final { 0. } else { surface(p.pos) };
            p.drop = 0.;
            p.fall_speed = 0.;
            p.velocity = V::ZERO;
        }
    }
    pub fn advance(&mut self, actions: Actions) {
        if self.over() {
            return;
        }
        self.events.clear();
        for (i, a) in actions.iter().enumerate() {
            self.begin(i, *a)
        }
        self.inventory(&actions);
        for _ in 0..STEP {
            let before = self.team.each_ref().map(|p| p.pos);
            self.tick += 1;
            self.periods[self.stage as usize] += 1;
            for (i, input) in actions.iter().enumerate() {
                self.update_player(i, input)
            }
            self.think();
            self.impacts();
            self.separate();
            self.update_elevation(before);
            self.environment();
            self.clean();
            self.expire_proposals();
            if self.over() {
                break;
            }
        }
    }
    fn environment(&mut self) {
        let storm = self.storm();
        if self.stage.day() && storm.remaining == self.setup.profile.pacing().closing * HZ {
            self.log("storm", json!({"center":self.center}));
        }
        if storm.closing && self.tick.is_multiple_of(15) {
            for i in 0..3 {
                let p = &self.team[i];
                let d = p.pos.dist(self.center) - storm.radius;
                if d > 0. && p.living() {
                    let hit = if self.stage.day() { 4 + (d / 20.) as i32 } else { 13 };
                    self.hurt(i, hit.min(19), None);
                }
            }
        }
        self.supplies.retain(|(_, t)| *t > self.tick);
        for i in 0..3 {
            if !self.team[i].living() || self.team[i].travel.is_some() {
                continue;
            }
            if let Some(at) = self.supplies.iter().position(|(pos, _)| {
                self.team[i].pos.dist(*pos) < 3. && self.team[i].hp < self.team[i].max_hp
            }) {
                self.supplies.swap_remove(at);
                self.heal(i, i, 24);
            }
        }
    }
    fn clean(&mut self) {
        if self.arena() && self.setup.boss == 3 {
            self.wreck_batteries();
        }
        let dead: Vec<_> =
            self.enemies.iter().filter(|e| e.hp <= 0).map(|e| (e.id, e.site, e.kind, e.pos)).collect();
        if !dead.is_empty() {
            self.enemies.retain(|e| e.hp > 0);
            for (id, site, k, pos) in dead {
                self.hazards.retain(|h| h.survives_shutdown(id, self.tick));
                self.log("destroy", json!({"enemy":k,"id":id,"x":pos.0,"y":pos.1}));
                if let Some(n) = site {
                    self.gain(if k >= 16 {
                        186
                    } else if k >= 12 {
                        85
                    } else {
                        22
                    });
                    if !self.sites[n as usize].cleared && !self.enemies.iter().any(|e| e.site == site) {
                        self.clear(n);
                    }
                } else if matches!(k, TENDER | SCREEN) {
                    self.salvage_delivery(k, id, pos);
                } else if (MODULE..TENDER).contains(&k) {
                    if let Some(b) = self.enemies.iter_mut().find(|e| e.major()) {
                        if b.kind == 33 && (38..=40).contains(&k) {
                            b.relays.get_or_insert([None; 3])[(k - 38) as usize] = Some(pos.cm());
                        }
                        b.vulnerable = b.vulnerable.max(175);
                        b.stability = (b.stability - 125).max(1);
                    }
                    self.supplies.push((pos, self.tick + 420));
                }
            }
        }
        if let Some(b) = self.enemies.iter().find(|e| e.major()) {
            self.progress = self.progress.max(1. - b.hp as f32 / b.max_hp as f32);
        }
        if self.team.iter().all(|p| !p.living()) {
            self.finish("wipe");
            return;
        }
        if self.stage.day() {
            if self.tick >= self.limit {
                self.enter(if self.stage.second() { Stage::Night2 } else { Stage::Night1 });
            }
        } else if self.stage == Stage::Prepare {
            if self.tick >= self.limit {
                self.enter(Stage::Final)
            }
        } else if !self.enemies.iter().any(|e| e.major()) {
            self.progress = 1.;
            let b = if self.arena() {
                FINAL + self.setup.boss
            } else {
                self.night[usize::from(self.stage.second())]
            };
            self.bosses.push(b);
            if self.arena() {
                self.finish("victory");
                return;
            }
            self.gain(175);
            for i in 0..3 {
                self.offer(i, weakness(b));
            }
            self.enter(if self.stage == Stage::Night1 { Stage::Day2 } else { Stage::Prepare });
        } else if self.tick >= self.limit {
            self.finish("collapse");
        }
    }
    fn finish(&mut self, reason: &'static str) {
        self.outcome = Some(reason);
        self.log(reason, json!({"stage":self.stage}));
    }
    fn gain(&mut self, base: u32) {
        self.xp += (base as f32 * self.setup.profile.pacing().xp) as u32;
        while level_threshold(self.level).is_some_and(|need| self.xp >= need) {
            self.level += 1;
            for p in &mut self.team {
                p.max_hp += 6;
                if p.living() {
                    p.hp += 6;
                    p.hp = p.hp.min(p.max_hp);
                }
            }
            self.log("level", json!({"level":self.level}));
        }
    }
    fn offer(&mut self, i: usize, aff: u8) {
        self.offer_with_salvage(i, Some(aff), None)
    }
    fn offer_with_salvage(&mut self, i: usize, advertised: Option<u8>, salvage: Option<u8>) {
        // Only camps, heavy machines and nights supply tuned cores. A
        // revealed cache tool takes the same slot when it is available.
        let preferred = advertised.filter(|item| !self.team[i].has(*item));
        // The intact break relay comes from a marked cache. Used gear
        // recovered from a machine never includes that sealed part.
        let mut options = [0u8; 8];
        let mut len = 0;
        for item in 3..11 {
            if !self.team[i].has(item) && Some(item) != preferred {
                options[len] = item;
                len += 1;
            }
        }
        let k = self.rng.pick(len as u32) as usize;
        let other = salvage.unwrap_or(options[k]);
        let first = preferred.unwrap_or(options[(k + len / 2) % len]);
        self.team[i].offer = Some([first, other]);
        self.team[i].stats.rewards += 1;
        let point = self.team[i].pos.cm();
        self.log(
            "offer",
            json!({"agent":i,"x":point.0,"y":point.1,"amount":first,"items":[first,other]}),
        );
    }
    pub(crate) fn clear(&mut self, n: u8) {
        let s = &mut self.sites[n as usize];
        s.cleared = true;
        self.cleared.push(n);
        let (p, kind) = (s.pos, s.kind);
        let (stock, affinity, tool) = (s.stock, s.affinity, s.salvage);
        // There is one intact core in a recovered machine. The closest
        // eligible pilot gets the tool first. Offer the core separately
        // when another pilot can take it, or let a lone pilot choose.
        let nearest = |item, other: Option<usize>| {
            self.team
                .iter()
                .enumerate()
                .filter(|(_, q)| q.living() && q.pos.dist(p) <= 62. && !q.has(item))
                .min_by_key(|(seat, q)| (Some(*seat) == other, (100. * q.pos.dist(p)).round() as i32))
                .map(|(seat, _)| seat)
        };
        let relay = stock.filter(|item| *item == 11).and_then(|item| nearest(item, None));
        let carrier = tool.and_then(|item| nearest(item, None));
        let core = if matches!(kind, SiteKind::Camp | SiteKind::Field) {
            nearest(affinity, carrier)
        } else {
            None
        };
        self.log("clear", json!({"site":n,"x":p.0,"y":p.1}));
        if matches!(kind, SiteKind::Camp | SiteKind::Field) {
            self.refresh_grid();
        }
        match kind {
            SiteKind::Patrol => self.stats[0] += 1,
            SiteKind::Camp => self.stats[1] += 1,
            SiteKind::Field => self.stats[2] += 1,
            SiteKind::Cache => self.stats[3] += 1,
            _ => {}
        }
        if kind == SiteKind::Field {
            // The heavy's housing holds ONE spare. Priority to the pilot
            // with least stock, with distance to the installation as a tie break.
            let recipient = self
                .team
                .iter()
                .enumerate()
                .filter(|(_, q)| q.living() && q.kits < 4 && q.travel.is_none() && q.pos.dist(p) <= 32.)
                .min_by_key(|(_, q)| (q.kits, (q.pos.dist(p) * 100.).round() as i32))
                .map(|(i, _)| i);
            if let Some(i) = recipient {
                self.team[i].kits += 1;
                self.log("salvage", json!({"site":n,"to":i,"x":p.0,"y":p.1}));
            }
        }
        for i in 0..3 {
            let pilot = &self.team[i];
            if !pilot.living() || pilot.pos.dist(p) > 62. {
                continue;
            }
            if kind == SiteKind::Station {
                if pilot.travel.is_some()
                    || pilot.pos.dist(p) > 18.
                    || (pilot.height() - surface(p)).abs() > 8.
                {
                    continue;
                }
                let kits = (4 - pilot.kits).min(2);
                self.team[i].kits += kits;
                self.heal(i, i, 135);
                self.log("refill", json!({"site":n,"to":i,"amount":kits,"x":p.0,"y":p.1}));
            } else if kind != SiteKind::Patrol || self.rng.pick(3) == 0 {
                let salvage = tool.filter(|_| carrier == Some(i));
                let advertised = if core == Some(i) {
                    Some(affinity)
                } else {
                    stock.filter(|item| *item != 11 || relay == Some(i))
                };
                self.offer_with_salvage(i, advertised, salvage);
            }
        }
    }
}
/// Total shared XP required to advance from this level.
pub fn level_threshold(level: u32) -> Option<u32> {
    (1..12).contains(&level).then(|| level * (171 + 20 * level))
}
pub fn weakness(k: u8) -> u8 {
    if k >= FINAL {
        [1, 2, 0, 1, 2, 0][(k - FINAL) as usize % 6]
    } else {
        k % 3
    }
}

#[cfg(test)]
#[path = "rules_tests.rs"]
mod tests;
