//! The permitted map of a live decision. Only these fields cross the
//! boundary, even if the implementation of a player or enemy changes.
//! Borrow variable-length data until the round has been encoded. Serializing
//! f32 telemetry directly keeps the intended centimetre precision on the wire.
use crate::{content::Pattern, *};
use serde::Serialize;
use serde_json::Value;

#[derive(Serialize)]
pub struct Snapshot<'a> {
    tick: u32,
    stage: Stage,
    since: u32,
    limit: u32,
    storm: Storm,
    xp: u32,
    level: u32,
    cleared: &'a [u8],
    bosses: &'a [u8],
    team: [Pilot<'a>; 3],
    enemies: Vec<Threat>,
    hazards: Vec<&'a Hazard>,
    events: Vec<&'a Value>,
    supplies: &'a [(V, u32)],
    result: Option<&'static str>,
}

#[derive(Serialize)]
pub(crate) struct Pilot<'a> {
    class: u8,
    pos: V,
    face: V,
    velocity: V,
    lift: f32,
    height: f32,
    drop: f32,
    hp: i32,
    max_hp: i32,
    energy: i32,
    stability: i32,
    shield: i32,
    cd: [u32; 7],
    cost: [i32; 7],
    fatigue: u32,
    busy: u32,
    cast: Option<Cast>,
    invuln: u32,
    stagger: u32,
    guard: u32,
    counter: u32,
    down: u32,
    revives: u16,
    reboots: u8,
    kits: u8,
    gear: &'a [u8],
    replace: usize,
    offer: Option<[u8; 2]>,
    signal: Option<(Ping, u32)>,
    travel: Option<(V, V, u32)>,
    zone: Option<(V, u32, f32, u32)>,
    hit: u32,
    evaded: u32,
    gift_cd: u32,
    trade: Option<Proposal>,
    #[serde(skip_serializing_if = "Option::is_none")]
    tether: Option<(u16, V, f32, u32)>,
    #[serde(skip_serializing_if = "Option::is_none")]
    impulse: Option<V>,
}

impl Player {
    pub(crate) fn public(&self) -> Pilot<'_> {
        let cm = |h: f32| (h * 100.).round() / 100.;
        Pilot {
            class: self.class,
            pos: self.pos.cm(),
            face: self.face.cm(),
            velocity: self.velocity.cm(),
            lift: cm(self.lift),
            height: cm(self.height()),
            drop: cm(self.drop),
            hp: self.hp,
            max_hp: self.max_hp,
            energy: self.energy,
            stability: self.stability,
            shield: self.shield(),
            cd: self.cd,
            cost: std::array::from_fn(|k| self.ability(k).cost),
            fatigue: self.fatigue,
            busy: self.busy,
            cast: self.cast,
            invuln: self.invuln,
            stagger: self.stagger,
            guard: self.guard,
            counter: self.counter,
            down: self.down,
            revives: self.revives,
            reboots: self.reboots,
            kits: self.kits,
            gear: &self.gear,
            replace: self.gear_cursor % 3,
            offer: self.offer,
            signal: self.signal,
            travel: self.travel,
            zone: self.zone,
            hit: self.hit_at,
            evaded: self.dodge_at,
            gift_cd: self.gift_cd,
            trade: self.trade,
            tether: self.tether,
            impulse: self.impulse,
        }
    }
}

#[derive(Serialize)]
pub(crate) struct Threat {
    id: u16,
    kind: u8,
    site: Option<u8>,
    pos: V,
    height: f32,
    face: V,
    aim: V,
    radius: f32,
    hp: i32,
    max_hp: i32,
    stability: i32,
    max_stability: i32,
    phase: u8,
    break_left: u32,
    charge: u32,
    locked: u32,
    cooldown: u32,
    change: u32,
    timing: Option<[u32; 2]>,
    pattern: Option<Pattern>,
    focus: usize,
    mark: u32,
    affinity: u8,
    state: [u32; 3],
    state_by: [usize; 3],
    hit: u32,
    aggro: bool,
    vulnerable: u32,
    support: u32,
    clear: [bool; 3],
    #[serde(skip_serializing_if = "Option::is_none")]
    tow: Option<[u32; 2]>,
    #[serde(skip_serializing_if = "Option::is_none")]
    orbit: Option<[V; 3]>,
    #[serde(skip_serializing_if = "Option::is_none")]
    hull: Option<crate::hull::Hull>,
    #[serde(skip_serializing_if = "Option::is_none")]
    contact: Option<[V; 3]>,
    #[serde(skip_serializing_if = "Option::is_none")]
    vent: Option<(V, f32, u32)>,
    #[serde(skip_serializing_if = "Option::is_none")]
    relays: Option<[Option<V>; 3]>,
    #[serde(skip_serializing_if = "Option::is_none")]
    rolled: Option<f32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    grid: Option<(u8, u32)>,
    #[serde(skip_serializing_if = "Option::is_none")]
    vanes: Option<u16>,
}

impl Enemy {
    pub(crate) fn public(&self, clear: [bool; 3]) -> Threat {
        Threat {
            id: self.id,
            kind: self.kind,
            site: self.site,
            pos: self.pos.cm(),
            height: (self.base * 100.).round() / 100.,
            face: self.braced.unwrap_or(self.face).cm(),
            aim: self.face.cm(),
            radius: self.radius,
            hp: self.hp,
            max_hp: self.max_hp,
            stability: self.stability,
            max_stability: self.max_stability,
            phase: self.phase,
            break_left: self.break_left,
            charge: self.charge,
            locked: self.locked,
            cooldown: self.cooldown,
            change: self.change,
            timing: self.pattern.map(|_| self.timing),
            pattern: self.pattern,
            focus: self.focus,
            mark: self.mark,
            affinity: self.affinity,
            state: self.state,
            state_by: self.state_by,
            hit: self.hit_at,
            aggro: self.aggro,
            vulnerable: self.vulnerable,
            vanes: None,
            grid: (self.links > 0).then_some((self.links, self.discharge)),
            support: self.support,
            clear,
            tow: self.tow,
            orbit: None,
            hull: self.wreck().copied(),
            contact: None,
            vent: self.vent,
            relays: self.relays,
            rolled: self.rolled.map(|d| (d * 100.).round() / 100.),
        }
    }
}

impl Game {
    pub fn frame(&self) -> Snapshot<'_> {
        // Radio is shared across the crew, including threats already in
        // flight near any member. Suppress signals about undetected machines.
        let mut enemies = Vec::new();
        for e in self.enemies.iter().filter(|e| self.detected(e)) {
            let clear = self.team.each_ref().map(|p| self.arena() || p.line_to(e));
            let mut m = e.public(clear);
            let mask = self.vanes(e);
            if mask != 0 {
                m.vanes = Some(mask);
            }
            if e.kind == 33 && e.phase == 1 {
                m.orbit = Some(enemies::orbit(e.pos, self.tick).map(V::cm));
            }
            if let Some(hull) = m.hull {
                m.contact = Some(self.team.each_ref().map(|p| hull.closest(p.pos).cm()));
            }
            enemies.push(m);
        }
        let knows = |id: u16| enemies.iter().any(|e| e.id == id);
        let hazards: Vec<_> = self
            .hazards
            .iter()
            .filter(|h| knows(h.source) || self.team.iter().any(|p| p.living() && h.near(p.pos, 12.)))
            .collect();
        let events = self
            .events
            .iter()
            .filter(|e| {
                let public = |key: &str| e[key].as_u64().is_some_and(|v| knows(v as u16));
                match e["kind"].as_str() {
                    Some("windup" | "auxiliary") => public("source"),
                    Some("link") => public("source") && public("to"),
                    Some("impact") => {
                        public("source") || hazards.iter().any(|h| e["id"].as_u64() == Some(h.id as u64))
                    }
                    _ => true,
                }
            })
            .collect();
        Snapshot {
            tick: self.tick,
            stage: self.stage,
            since: self.since,
            limit: self.limit,
            storm: self.storm(),
            xp: self.xp,
            level: self.level,
            cleared: &self.cleared,
            bosses: &self.bosses,
            team: self.team.each_ref().map(Player::public),
            enemies,
            hazards,
            events,
            supplies: &self.supplies,
            result: self.outcome,
        }
    }
}
