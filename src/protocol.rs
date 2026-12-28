//! Inputs are deliberately a small, flat, language-neutral JSON object.
use crate::math::V;
use serde::{Deserialize, Serialize};
pub const HZ: u32 = 30;
pub const STEP: u32 = 3;
pub const CLASS: [&str; 6] = ["Vanguard", "Duelist", "Ranger", "Artillerist", "Conduit", "Restorer"];
#[derive(Clone, Copy, Debug, Serialize, Deserialize, PartialEq, Eq, Default)]
#[serde(rename_all = "snake_case")]
pub enum Profile {
    #[default]
    Agent,
    Compact,
    Local,
    Fixture,
}
#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct Setup {
    pub profile: Profile,
    pub seed: u32,
    pub boss: u8,
    pub classes: [u8; 3],
    pub names: [String; 3],
}
#[derive(Default, Clone, Copy, Debug, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum Op {
    #[default]
    Idle,
    Primary,
    Secondary,
    Skill,
    Ultimate,
    Dodge,
    Jump,
    Repair,
    Revive,
    Use,
    Supply,
    Recall,
}
#[derive(Clone, Copy, Debug, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum Signal {
    Route,
    Regroup,
    Danger,
    Help,
    Burst,
    Supply,
}
#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq)]
#[serde(deny_unknown_fields)]
pub struct Ping {
    pub kind: Signal,
    pub pos: V,
}
#[derive(Default, Debug, Clone, Copy, Serialize, Deserialize, PartialEq)]
#[serde(default, deny_unknown_fields)]
pub struct Input {
    #[serde(rename = "move")]
    pub dir: V,
    pub sprint: bool,
    pub op: Op,
    pub target: Option<u16>,
    pub ally: Option<usize>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub aim: Option<V>,
    pub choose: Option<u8>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub socket: Option<u8>,
    pub give: Option<u8>,
    #[serde(default, deserialize_with = "crate::wire::optional")]
    pub ping: Option<Ping>,
}
impl Input {
    pub fn valid(&self) -> bool {
        self.dir.valid()
            && self.aim.is_none_or(|p| {
                p.0.abs() <= 540.
                    && p.1.abs() <= 540.
                    && self.target.is_none()
                    && matches!(self.op, Op::Primary | Op::Secondary | Op::Skill | Op::Ultimate)
            })
            && self.ally.is_none_or(|i| i < 3)
            && self.choose.is_none_or(|i| i < 3)
            && self.socket.is_none_or(|i| i < 3 && self.choose.is_some_and(|c| c < 2))
            && self.give.is_none_or(|i| i < 3 && self.ally.is_some())
            && self.ping.is_none_or(|p| p.pos.0.abs() <= 500. && p.pos.1.abs() <= 500.)
    }
}
#[derive(Deserialize, Debug)]
#[serde(deny_unknown_fields)]
pub struct Decision {
    pub tick: u32,
    #[serde(default)]
    pub lead: u8,
    #[serde(deserialize_with = "crate::wire::object")]
    pub action: Input,
}
#[derive(Deserialize, Debug)]
#[serde(deny_unknown_fields)]
pub struct Selection {
    pub class: u8,
    pub boss: Option<u8>,
    #[serde(default)]
    pub ready: bool,
}

pub struct Pacing {
    pub day: u32,
    pub closing: u32,
    pub nights: [u32; 2],
    pub prep: u32,
    pub end: u32,
    pub durability: [f32; 3],
    pub xp: f32,
}
impl Profile {
    pub fn live(self) -> bool {
        matches!(self, Self::Local | Self::Compact)
    }
    pub fn pacing(self) -> Pacing {
        match self {
            Self::Compact => Pacing {
                day: 247,
                closing: 79,
                nights: [80, 111],
                prep: 16,
                end: 199,
                durability: [0.60, 0.54, 0.62],
                xp: 2.05,
            },
            Self::Fixture => Pacing {
                day: 26,
                closing: 10,
                nights: [26, 28],
                prep: 4,
                end: 36,
                durability: [0.060, 0.055, 0.045],
                xp: 3.,
            },
            _ => Pacing {
                day: 601,
                closing: 135,
                nights: [195, 245],
                prep: 24,
                end: 383,
                durability: [1.; 3],
                xp: 1.,
            },
        }
    }
}
#[derive(Default, Clone, Copy, Debug, Serialize)]
pub struct Stats {
    pub damage: u32,
    pub taken: u32,
    pub repairs: u32,
    pub prevented: u32,
    pub ally_prevented: u32,
    pub activations: u32,
    pub revives: u32,
    pub recalls: u32,
    pub reboots: u32,
    pub downed: u32,
    pub staggers: u32,
    pub punish: u32,
    pub combos: u32,
    pub couplings: u32,
    pub taps: u32,
    pub supplied: u32,
    pub gifts: u32,
    pub evades: u32,
    pub kits: u32,
    pub ally_repairs: u32,
    pub swaps: u32,
    pub openings: u32,
    pub shared: u32,
    pub interrupts: u32,
    pub movement: u32,
    pub acted: u32,
    pub pings: u32,
    pub rewards: u32,
}
pub type Actions = [Input; 3];
#[derive(Serialize, Deserialize)]
pub struct Recording {
    // Seat ordered, run-length encoded annotations on the resolved stream.
    // Older recordings omit this field. Never store a submitted payload.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub fallbacks: Option<[Vec<Fallback>; 3]>,
    pub version: u32,
    pub setup: Setup,
    pub actions: Vec<Actions>,
    pub checkpoints: Vec<(u32, u32)>,
    pub results: serde_json::Value,
}

#[derive(Serialize, Deserialize, Debug, Eq, PartialEq)]
pub struct Fallback {
    pub tick: u32,
    pub count: u32,
    pub reason: String,
}
impl Recording {
    pub fn record_fallback(&mut self, seat: usize, tick: u32, reason: &str) {
        let runs = &mut self.fallbacks.get_or_insert_with(Default::default)[seat];
        if let Some(last) = runs.last_mut() {
            if last.tick + last.count * STEP == tick && last.reason == reason {
                last.count += 1;
                return;
            }
        }
        runs.push(Fallback { tick, count: 1, reason: reason.to_owned() });
    }
}
