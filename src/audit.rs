//! A read-only index for the replay viewer. Populate it during verification,
//! never in an authoritative game or in response to player commands.
use crate::{Actions, Game, Op, Player, Recording, STEP};
use serde::Serialize;
use serde_json::Value;

#[derive(Serialize)]
struct Readout {
    pos: [i32; 2],
    hp: i32,
    max_hp: i32,
    energy: i32,
    stability: i32,
    shield: i32,
    evade_cost: i32,
    evade_cd: u32,
    kits: u8,
    busy: u32,
    protection: u32,
    stagger: u32,
    guard: u32,
    cast: Option<Op>,
}
impl From<&Player> for Readout {
    fn from(p: &Player) -> Self {
        Self {
            pos: [(100. * p.pos.0).round() as i32, (100. * p.pos.1).round() as i32],
            hp: p.hp,
            max_hp: p.max_hp,
            energy: p.energy,
            stability: p.stability,
            shield: p.shield(),
            evade_cost: p.ability(4).cost,
            evade_cd: p.cd[4],
            kits: p.kits,
            busy: p.busy,
            protection: p.invuln,
            stagger: p.stagger,
            guard: p.guard,
            cast: p.cast.map(|c| c.op),
        }
    }
}

#[derive(Serialize)]
struct Sample {
    tick: u32,
    team: [Readout; 3],
    #[serde(skip)]
    after: usize,
}

#[derive(Default)]
pub struct Journal {
    enemies: Vec<u8>,
    states: Vec<Sample>,
    events: Vec<Value>,
}
#[derive(Serialize)]
pub struct Window<'a> {
    start: usize,
    states: &'a [Sample],
    actions: &'a [Actions],
    events: &'a [Value],
    // Half-open ranges into events, one boundary per decision plus an end.
    // A hit on tick 9 may precede an order issued on the very same tick.
    offsets: Vec<usize>,
}
#[derive(Serialize)]
pub struct Index<'a> {
    enemies: &'a [u8],
    samples: Vec<&'a Sample>,
    events: Vec<&'a Value>,
    fallbacks: &'a Option<[Vec<crate::Fallback>; 3]>,
}
impl Journal {
    pub(crate) fn append(&mut self, game: &Game) {
        // The final decision may end after only one or two physics ticks.
        if self.states.len() != game.tick.div_ceil(STEP) as usize {
            return;
        }
        if self.enemies.len() <= game.serial as usize {
            self.enemies.resize(game.serial as usize + 1, u8::MAX);
            for e in &game.enemies {
                self.enemies[e.id as usize] = e.kind;
            }
        }
        // Save releases alongside hits, including shots that missed. Detailed
        // area geometry can be recovered by seeking the observation.
        self.events.extend(
            game.events
                .iter()
                .filter(|e| !matches!(e["kind"].as_str(), Some("impact" | "windup")))
                .cloned(),
        );
        self.states.push(Sample {
            tick: game.tick,
            team: game.team.each_ref().map(Readout::from),
            after: self.events.len(),
        });
    }
    pub fn index<'a>(&'a self, record: &'a Recording) -> Index<'a> {
        let last = self.states.len().saturating_sub(1);
        Index {
            enemies: &self.enemies,
            fallbacks: &record.fallbacks,
            samples: self
                .states
                .iter()
                .enumerate()
                .filter_map(|(i, s)| (i % 10 == 0 || i == last).then_some(s))
                .collect(),
            events: self
                .events
                .iter()
                .filter(|e| {
                    !matches!(
                        e["kind"].as_str(),
                        Some(
                            "strike"
                                | "hit"
                                | "heal"
                                | "shield"
                                | "absorb"
                                | "link"
                                | "signal"
                                | "pass"
                                | "offer"
                                | "retained"
                                | "destroy"
                        )
                    )
                })
                .collect(),
        }
    }
    /// State i precedes action i. Include one trailing sample for the result
    /// of the last action. This path never mutates the replay seek cursor.
    pub fn window<'a>(&'a self, record: &'a Recording, from: usize, count: usize) -> Window<'a> {
        let last = self.states.len().saturating_sub(1);
        let start = from.min(last);
        let end = (start + count.min(300)).min(last);
        Window {
            start,
            states: &self.states[start..=end],
            actions: &record.actions[start..end],
            events: &self.events[self.states[start].after..self.states[end].after],
            offsets: self.states[start..=end]
                .iter()
                .map(|s| s.after - self.states[start].after)
                .collect(),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn reserve_line_uses_gear_at_the_time_of_the_decision() {
        let mut p = Player::new(1, 2);
        p.cd[4] = 13;
        let before = Readout::from(&p);
        p.gear.push(3);
        p.cd[4] = 0;
        assert_eq!((before.evade_cost, before.evade_cd), (27, 13));
        let after = Readout::from(&p);
        assert_eq!((after.evade_cost, after.evade_cd), (19, 0));
    }
}
