//! One decision of local motion from an observation and the already sent
//! command. No seed, damage processing, random choices, or concealed machines.
//! All other pilots and machines may move in the meantime. Only a server
//! packet can establish contact, interruption, or resource expenditure.
use crate::*;
use serde::{Deserialize, Serialize};

#[derive(Deserialize)]
struct Pilot {
    class: u8,
    pos: V,
    face: V,
    height: f32,
    lift: f32,
    drop: f32,
    hp: i32,
    energy: i32,
    busy: u32,
    stagger: u32,
    guard: u32,
    cast: Option<Cast>,
    travel: Option<(V, V, u32)>,
    impulse: Option<V>,
    tether: Option<(u16, V, f32, u32)>,
    gear: Vec<u8>,
}
#[derive(Deserialize)]
struct Body {
    id: u16,
    pos: V,
    height: f32,
    radius: f32,
    aggro: bool,
    hull: Option<crate::hull::Hull>,
}
#[derive(Deserialize)]
pub struct PreviewRequest {
    actor: Pilot,
    tick: u32,
    arena: bool,
    action: Input,
    rail: Option<V>,
    ally: Option<V>,
    enemies: Vec<Body>,
}
#[derive(Serialize)]
pub struct Pose {
    pub pos: V,
    pub height: f32,
    pub lift: f32,
    pub face: V,
    pub cast: Option<Cast>,
    pub rail: bool,
    pub guard: u32,
}
impl Pose {
    fn of(p: &Player) -> Self {
        Self {
            pos: p.pos,
            height: p.height(),
            lift: p.lift,
            face: p.face,
            cast: p.cast,
            rail: p.travel.is_some(),
            guard: p.guard,
        }
    }
}
impl PreviewRequest {
    pub fn project(self) -> Option<[Pose; STEP as usize + 1]> {
        let Self { actor, tick, arena, action, rail, ally, enemies } = self;
        if actor.class >= 6
            || actor.hp <= 0
            || !action.valid()
            || tick > 120_000
            || actor.gear.len() > 3
            || enemies.len() > 512
        {
            return None;
        }
        if actor.travel.is_some_and(|(_, to, elapsed)| elapsed >= world::rail_ticks(to)) {
            return None;
        }
        let mut p = Player::new(0, actor.class);
        p.pos = actor.pos;
        p.face = actor.face;
        p.base = actor.height - actor.lift - actor.drop;
        p.lift = actor.lift;
        p.drop = actor.drop;
        p.hp = actor.hp;
        p.energy = actor.energy;
        p.guard = actor.guard;
        p.cast = actor.cast;
        p.travel = actor.travel;
        p.tether = actor.tether;
        p.impulse = actor.impulse;
        p.gear = actor.gear;
        p.busy = actor.busy;
        p.stagger = actor.stagger;
        if action.op != Op::Idle && p.busy == 0 && p.travel.is_none() {
            let target = p.nearest(
                &action,
                enemies.iter().map(|e| {
                    e.hull.as_ref().map_or((e.id, e.pos, e.radius), |h| (e.id, h.closest(p.pos), 0.))
                }),
            );
            if let (Op::Use, Some(to)) = (action.op, rail) {
                p.launch(to)
            } else {
                p.commit(action, tick, target, None, ally)
            }
        }
        Some(std::array::from_fn(|offset| {
            if offset > 0 {
                let old = p.pos;
                p.busy = p.busy.saturating_sub(1);
                p.stagger = p.stagger.saturating_sub(1);
                p.guard = p.guard.saturating_sub(1);
                p.drive(
                    &action,
                    tick + offset as u32,
                    arena,
                    enemies
                        .iter()
                        .filter(|e| e.aggro)
                        .map(|e| (e.pos, e.height, e.radius, e.hull.as_ref())),
                );
                p.elevation(old, arena);
            }
            Pose::of(&p)
        }))
    }
}
