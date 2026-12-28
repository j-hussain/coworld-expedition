use crate::{
    content::*,
    world::{Site, START},
    *,
};
use serde::Serialize;
use serde_json::Value;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum Stage {
    Day1,
    Night1,
    Day2,
    Night2,
    Prepare,
    Final,
}
impl Stage {
    pub fn day(self) -> bool {
        matches!(self, Self::Day1 | Self::Day2)
    }
    pub fn second(self) -> bool {
        matches!(self, Self::Day2 | Self::Night2)
    }
}
#[derive(Serialize, Debug, Clone, Copy)]
pub struct Storm {
    pub center: V,
    pub radius: f32,
    pub remaining: u32,
    pub closing: bool,
    pub docked: u8,
}
#[derive(Serialize, serde::Deserialize, Debug, Clone, Copy)]
pub struct Cast {
    pub op: Op,
    pub elapsed: u32,
    pub wind: u32,
    pub active: u32,
    pub total: u32,
    pub target: Option<u16>,
    pub ally: Option<usize>,
    pub aim: V,
    pub pos: V,
}
#[derive(Clone, Copy, Serialize, Debug)]
pub struct Proposal {
    pub from: usize,
    pub slot: u8,
    pub item: u8,
    pub until: u32,
}
#[derive(Serialize, Clone)]
pub struct Player {
    pub class: u8,
    pub pos: V,
    pub face: V,
    pub velocity: V,
    pub lift: f32,
    pub base: f32,
    pub drop: f32,
    pub fall_speed: f32,
    pub hp: i32,
    pub max_hp: i32,
    pub energy: i32,
    pub stability: i32, // Each point retains its provider until used or dissipated.
    // At most 68 points can be active, even with three providers.
    barriers: std::collections::VecDeque<(usize, i32)>,
    pub cd: [u32; 7],
    pub busy: u32,
    pub cast: Option<Cast>,
    pub invuln: u32,
    pub stagger: u32,
    pub guard: u32,
    pub counter: u32,
    pub down: u32,
    pub revives: u16,
    pub reboots: u8,
    pub kits: u8,
    pub gear: Vec<u8>,
    pub trade: Option<Proposal>,
    pub offer: Option<[u8; 2]>,
    pub signal: Option<(Ping, u32)>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub tether: Option<(u16, V, f32, u32)>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub impulse: Option<V>,
    pub travel: Option<(V, V, u32)>,
    pub zone: Option<(V, u32, f32, u32)>,
    pub stats: Stats,
    pub hit_at: u32,
    pub dodge_at: u32,
    pub last_hit: u32,
    pub gift_cd: u32,
    pub fatigue: u32,
    pub gear_cursor: usize,
    pub strain: u32,
    // Price and effects are both fixed at the beginning of a commitment.
    #[serde(skip_serializing_if = "Vec::is_empty")]
    pub loadout: Vec<u8>,
    #[serde(skip_serializing_if = "Vec::is_empty")]
    pub contacts: Vec<u16>,
}
impl Player {
    pub fn new(i: usize, class: u8) -> Self {
        let pos = START + V(i as f32 * 3. - 3., 0.);
        let hp = INTEGRITY[class as usize];
        Self {
            class,
            pos,
            face: V(0., -1.),
            velocity: V::ZERO,
            lift: 0.,
            base: world::surface(pos),
            drop: 0.,
            fall_speed: 0.,
            hp,
            max_hp: hp,
            energy: 100,
            stability: 100,
            barriers: Default::default(),
            cd: [0; 7],
            busy: 0,
            cast: None,
            invuln: 0,
            stagger: 0,
            guard: 0,
            counter: 0,
            down: 0,
            revives: 0,
            reboots: 0,
            kits: 3,
            gear: Vec::new(),
            trade: None,
            offer: None,
            signal: None,
            travel: None,
            tether: None,
            impulse: None,
            zone: None,
            stats: Stats::default(),
            hit_at: 0,
            dodge_at: 0,
            last_hit: 0,
            gift_cd: 0,
            fatigue: 0,
            gear_cursor: 0,
            strain: 0,
            loadout: vec![],
            contacts: vec![],
        }
    }
    pub fn shield(&self) -> i32 {
        self.barriers.iter().map(|(_, amount)| amount).sum()
    }
    pub(crate) fn reinforce(&mut self, from: usize, amount: i32, cap: i32) -> i32 {
        if !self.living() {
            return 0;
        }
        let added = amount.min((cap - self.shield()).max(0));
        if added > 0 {
            self.barriers.push_back((from, added));
        }
        added
    }
    pub(crate) fn drain(&mut self, mut damage: i32) -> [u32; 3] {
        let mut blocked = [0; 3];
        while damage > 0 {
            let Some((from, points)) = self.barriers.front_mut() else { break };
            let used = (*points).min(damage);
            *points -= used;
            damage -= used;
            blocked[*from] += used as u32;
            if *points == 0 {
                self.barriers.pop_front();
            }
        }
        blocked
    }
    pub fn has(&self, item: u8) -> bool {
        self.gear.contains(&item)
    }
    pub fn equip(&mut self, item: u8) {
        self.install(item, None)
    }
    pub fn install(&mut self, item: u8, socket: Option<u8>) {
        if self.has(item) {
            return;
        }
        if self.gear.len() < 3 {
            self.gear.push(item)
        } else {
            let slot = socket.map_or(self.gear_cursor % 3, |i| i as usize);
            self.gear[slot] = item;
            self.gear_cursor = (slot + 1) % 3;
        }
    }
    pub fn height(&self) -> f32 {
        self.base + self.drop + self.lift
    }
    pub fn living(&self) -> bool {
        self.hp > 0
    }
    pub fn can_restart(&self, day: bool) -> bool {
        !self.living() && self.travel.is_none() && (day || self.revives < 2)
    }
    pub(crate) fn restart(&mut self, arrival: Option<V>) {
        self.hp = self.max_hp / 2;
        self.impulse = None;
        self.invuln = 64;
        self.stability = 90;
        self.energy = 60;
        self.down = 0;
        if let Some(pos) = arrival {
            self.pos = pos;
            self.base = world::surface(pos);
            self.drop = 0.;
            self.velocity = V::ZERO;
            self.lift = 0.;
            self.fall_speed = 0.;
        }
    }
    pub fn adjacent(&self, other: &Self, r: f32) -> bool {
        self.pos.dist(other.pos) <= r
            && (self.height() - other.height()).abs() <= 4.
            && self.travel.is_none()
            && other.travel.is_none()
    }
    pub fn line_to(&self, e: &Enemy) -> bool {
        let melee = self.class <= 1;
        if melee && (self.height() - e.base).abs() > 3.15 + 0.31 * e.radius {
            return false;
        }
        let arc = if self.class == 3 { (self.pos.dist(e.pos) * 0.34).min(8.) } else { 0. };
        world::clear_shot(self.pos, self.height() + 1.48, e.pos, e.base + 1. + e.radius * 0.41, arc)
    }
    pub fn ability(&self, key: usize) -> Ability {
        self.with_loadout(key, &self.gear)
    }
    pub fn with_loadout(&self, key: usize, items: &[u8]) -> Ability {
        let mut a = ability(self.class, key);
        if key == 4 && items.contains(&3) {
            a.cost -= 8;
        }
        if key == 4 && items.contains(&5) {
            a.cost += 5;
        }
        if key == 2 && items.contains(&7) {
            a.cd = a.cd * 3 / 4;
        }
        if key == 1 && items.contains(&8) {
            a.wind = (a.wind * 2 / 3).max(1);
        }
        if key < 4 && items.contains(&9) {
            a.force = a.force * 3 / 2;
        }
        if key == 0 && items.contains(&10) {
            a.cost += 3;
            a.power = a.power * 13 / 10;
        }
        if key == 6 && items.contains(&6) {
            a.wind /= 2;
        }
        a
    }
}
#[derive(Serialize, Clone)]
pub struct Enemy {
    pub id: u16,
    pub kind: u8,
    pub site: Option<u8>,
    pub pos: V,
    pub home: V,
    pub base: f32,
    pub face: V,
    pub radius: f32,
    pub hp: i32,
    pub max_hp: i32,
    pub stability: i32,
    pub max_stability: i32,
    pub phase: u8,
    pub break_left: u32,
    pub charge: u32,
    pub locked: u32,
    pub cooldown: u32,
    pub change: u32,
    pub pattern: Option<Pattern>,
    pub focus: usize,
    pub mark: u32,
    pub affinity: u8,
    pub state: [u32; 3],
    pub state_by: [usize; 3],
    pub hit_at: u32,
    pub step: u32,
    pub destination: Option<(V, u32)>,
    pub aggro: bool,
    pub provoke: Option<(usize, u32)>,
    pub vulnerable: u32,
    pub sleep: u32,
    pub support: u32,
    pub links: u8,
    pub discharge: u32,
    /// Announcement and release dates for rigid movement and attachment.
    pub timing: [u32; 2],
    // Set once on ground impact. Turrets can track a different bearing.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub braced: Option<V>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub(crate) hull: Option<Box<crate::hull::Hull>>,
    /// A released steam valve opens a local section of plating.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub vent: Option<(V, f32, u32)>,
    /// Total ground distance of the loose archive in metres. Reconstruct
    /// the orientation after a seek without integrating display frames.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub rolled: Option<f32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub tow: Option<[u32; 2]>,
    /// Fallen orbital hardware. Each terminal is left where the crew
    /// disables its relay, so pursuit determines the layout of the court.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub relays: Option<[Option<V>; 3]>,
}
impl Enemy {
    pub fn spawn(id: u16, kind: u8, pos: V, site: Option<u8>, affinity: u8, hp: i32) -> Self {
        let d = Design::for_kind(kind, 1);
        Self {
            id,
            kind,
            site,
            pos,
            home: pos,
            base: world::surface(pos),
            face: V(0., 1.),
            radius: d.radius,
            hp,
            max_hp: hp,
            stability: d.stability,
            max_stability: d.stability,
            phase: 1,
            break_left: 0,
            charge: 0,
            locked: 0,
            cooldown: if kind >= RANK_NIGHT && !plant(kind) { 55 } else { 18 + (id % 16) as u32 },
            change: 0,
            pattern: None,
            focus: 0,
            mark: 0,
            affinity,
            state: [0; 3],
            state_by: [3; 3],
            hit_at: 0,
            step: 0,
            destination: None,
            aggro: site.is_none(),
            provoke: None,
            vulnerable: 0,
            sleep: 0,
            support: 0,
            links: 0,
            discharge: 0,
            braced: None,
            hull: None,
            vent: None,
            rolled: None,
            tow: None,
            relays: None,
            timing: [0, 0],
        }
    }
    /// Use the leading 1.2 s of a companion's residual charge once.
    /// Its tail can still be used by a Conduit. A multi-target tool
    /// resolves separately at each machine it actually touches.
    pub fn couple(&mut self, actor: usize, channel: usize) -> Option<(usize, usize)> {
        if self.break_left > 0 {
            return None;
        }
        let fresh = RESIDUE - COUPLE_TICKS;
        let matched = (0..3)
            .filter(|&i| {
                i != channel && self.state[i] > fresh && self.state_by[i] < 3 && self.state_by[i] != actor
            })
            .max_by_key(|&i| self.state[i])?;
        self.state[matched] = fresh;
        Some((self.state_by[matched], matched))
    }
    pub fn damage_limit(&self) -> i32 {
        // A coordinated hit may trigger a transition but never skip it.
        if self.phase == 1 && reconfigures(self.kind) {
            (self.hp - (self.max_hp * 53 / 100).max(1)).max(0)
        } else {
            self.hp.max(0)
        }
    }
    pub fn major(&self) -> bool {
        (RANK_NIGHT..MODULE).contains(&self.kind)
    }
}
#[derive(Serialize, Clone, Copy, Debug, PartialEq)]
#[serde(rename_all = "snake_case")]
pub enum Shape {
    Disk,
    Line,
    Ring,
    Fan,
    Share,
    Low,
    Pool,
}
#[derive(Serialize, Clone, Copy, Debug)]
pub struct Hazard {
    pub id: u32,
    pub source: u16,
    pub pattern: Pattern,
    pub shape: Shape,
    pub a: V,
    pub b: V,
    pub radius: f32,
    pub inner: f32,
    pub start: u32,
    pub impact: u32,
    pub end: u32,
    pub damage: i32,
    pub affinity: u8,
    pub pull: f32,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub bound: Option<usize>,
    /// Travelling annulus, interpolated from impact to end. The half
    /// width is stored in inner. An echo identifies its original front.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub front: Option<[f32; 2]>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub echo: Option<u32>,
    #[serde(skip_serializing)]
    pub charged: bool,
    /// Physical outlet on the source and optional external power feed.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub port: Option<u8>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub feed: Option<u16>,
    /// Start and end positions of a rotating weight. The line retains
    /// its full length while the drive crosses the chord between them.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub sweep: Option<[V; 2]>,
    /// Pilot and absolute lock date for tracking instruments. Once
    /// committed, both ends of the footprint stay fixed.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub guide: Option<(usize, u32)>,
    /// A furnace draw chain follows two pilots until it goes taut. A
    /// missing second pilot means a fixed counterweight at the other end.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub haul: Option<(usize, Option<usize>, u32)>,
    /// Direct beams can be intercepted. A successful screen is public,
    /// including the footprint where the line meets the deployed shield.
    #[serde(skip_serializing_if = "std::ops::Not::not")]
    pub beam: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub screen: Option<(usize, V)>,
    #[serde(skip_serializing)]
    pub struck: u8,
}
impl Hazard {
    /// An airborne shell or a deployed pool can outlast the source.
    /// Mechanical motion needs an active drive throughout contact.
    pub(crate) fn survives_shutdown(&self, source: u16, tick: u32) -> bool {
        if self.source != source && self.feed != Some(source) {
            return true;
        }
        self.impact <= tick
            && !matches!(
                self.pattern,
                Pattern::Rush | Pattern::Tension | Pattern::Crossing | Pattern::Tripline | Pattern::Lens
            )
            && self.sweep.is_none()
    }
    pub(crate) fn trace_shield(&self, team: &[Player; 3]) -> Option<(usize, V)> {
        if !self.beam {
            return None;
        }
        let axis = (self.b - self.a).unit();
        let length = self.a.dist(self.b);
        let mut closest = length;
        let mut stop = None;
        for (seat, p) in team.iter().enumerate() {
            if p.guard == 0 || !p.living() || p.travel.is_some() || p.face.dot(-axis) < 0.55 {
                continue;
            }
            let projected = (p.pos - self.a).dot(axis);
            if projected <= 0. || projected >= closest {
                continue;
            }
            let intercept = self.a + axis * projected;
            if intercept.dist(p.pos) > self.radius.min(2.4) {
                continue;
            }
            closest = projected;
            stop = Some((seat, intercept.cm()));
        }
        stop
    }
    pub(crate) fn shelter(&self, team: &[Player; 3], seat: usize) -> Option<(usize, V)> {
        self.screen.filter(|(slot, point)| {
            *slot != seat
                && (team[seat].pos - *point).dot((self.b - self.a).unit()) >= 0.8
                && (team[*slot].height() - team[seat].height()).abs() <= 4.
        })
    }
    pub fn near(&self, p: V, pad: f32) -> bool {
        match self.shape {
            Shape::Line => p.near_segment(self.a, self.b) <= self.radius + pad,
            Shape::Ring => p.dist(self.a) + pad >= self.inner && p.dist(self.a) <= self.radius + pad,
            _ => p.dist(self.a) <= self.radius + pad,
        }
    }
    pub(crate) fn swept_tip(&self, tick: u32) -> V {
        let Some([from, to]) = self.sweep else { return self.b };
        let travel = (self.end - self.impact).max(1);
        let f = tick.saturating_sub(self.impact).min(travel) as f32 / travel as f32;
        let radius = from.dist(self.a);
        let chord = from + (to - from) * f;
        (self.a + (chord - self.a).unit() * radius).cm()
    }
    pub(crate) fn crest(&self, tick: u32) -> Option<f32> {
        let [from, to] = self.front?;
        let duration = (self.end - self.impact).max(1);
        let progress = tick.saturating_sub(self.impact).min(duration) as f32 / duration as f32;
        Some(from + (to - from) * progress)
    }
    pub fn active_at(&self, p: V, tick: u32) -> bool {
        if tick < self.impact || tick > self.end {
            return false;
        }
        if let Some(radius) = self.crest(tick) {
            return (p.dist(self.a) - radius).abs() <= self.inner;
        }
        if self.sweep.is_some() {
            return p.near_segment(self.a, self.swept_tip(tick)) <= self.radius;
        }
        if matches!(self.pattern, Pattern::Rush | Pattern::Tension | Pattern::Crossing)
            && self.shape == Shape::Line
        {
            let travel = self.b - self.a;
            let progress = (tick - self.impact) as f32;
            let duration = (self.end - self.impact).max(1) as f32;
            let front = self.a + travel * (progress / duration);
            let back = self.a + travel * ((progress - 1.).max(0.) / duration);
            p.near_segment(back, front) <= self.radius
        } else {
            self.covers(p)
        }
    }
    pub fn covers(&self, p: V) -> bool {
        let v = p - self.a;
        match self.shape {
            Shape::Line => p.near_segment(self.a, self.b) <= self.radius,
            Shape::Ring => v.len() >= self.inner && v.len() <= self.radius,
            Shape::Fan => v.len() <= self.radius && v.unit().dot(self.b) >= self.inner,
            _ => v.len() <= self.radius,
        }
    }
}
#[derive(Serialize, Clone)]
pub struct Game {
    pub setup: Setup,
    pub tick: u32,
    pub stage: Stage,
    pub since: u32,
    pub limit: u32,
    pub center: V,
    pub docked: u8,
    pub rng: Rng,
    pub team: [Player; 3],
    pub enemies: Vec<Enemy>,
    pub sites: Vec<Site>,
    pub hazards: Vec<Hazard>,
    pub xp: u32,
    pub level: u32,
    pub cleared: Vec<u8>,
    pub bosses: Vec<u8>,
    pub night: [u8; 2],
    pub outcome: Option<&'static str>,
    pub sequence: u32,
    pub serial: u16,
    pub progress: f32,
    pub events: Vec<Value>,
    pub timeline: Vec<Value>,
    pub stats: [u32; 4],
    pub periods: [u32; 6],
    pub supplies: Vec<(V, u32)>,
}
