//! A local, replay-only counterfactual. Neither the viewer playhead nor the
//! authoritative history is changed. The clock stops at the last input group.
use super::*;
use serde::Deserialize;
use serde_json::{json, Value};

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Trial {
    pub tick: u32,
    pub seat: usize,
    pub steps: usize,
    #[serde(deserialize_with = "crate::wire::object")]
    pub action: Input,
}

impl Playback {
    pub fn trial(&self, q: Trial) -> Result<Value, String> {
        if !self.verified {
            return Err("Verify the entire episode before trying an order".into());
        }
        let index = (q.tick / STEP) as usize;
        if q.seat >= 3
            || !q.tick.is_multiple_of(STEP)
            || index >= self.record.actions.len()
            || !(1..=60).contains(&q.steps)
        {
            return Err("Choose seat 0–2, a recorded decision tick and 1–60 steps".into());
        }
        let start = index / 100;
        let mut before = self.saved[start].clone();
        for &actions in &self.record.actions[start * 100..index] {
            before.advance(actions)
        }
        if let Some(reason) = before.illegal(q.seat, &q.action) {
            return Ok(json!({"rejected":reason,"seat":q.seat,"tick":q.tick}));
        }
        let rows = &self.record.actions[index..(index + q.steps).min(self.record.actions.len())];
        let run = |change: bool| {
            let mut g = before.clone();
            let mut fallback = [0u32; 3];
            let mut first: [Option<Value>; 3] = [None, None, None];
            for (n, &mut_actions) in rows.iter().enumerate() {
                let mut actions = mut_actions;
                if n == 0 && change {
                    actions[q.seat] = q.action;
                }
                // A new commitment might invalidate a later order. Re-run
                // legality for all seats and resolve these to the usual idle.
                for (seat, a) in actions.iter_mut().enumerate() {
                    if let Some(reason) = g.illegal(seat, a) {
                        if first[seat].is_none() {
                            first[seat] = Some(json!({"tick":g.tick,"op":a.op,"reason":reason}));
                        }
                        fallback[seat] += 1;
                        *a = Input::default();
                    }
                }
                g.advance(actions);
                if g.over() {
                    break;
                }
            }
            let team:Vec<_>=g.team.iter().enumerate().map(|(i,p)|{
                let a=before.team[i].stats;
                let b=p.stats;
                json!({"hp":p.hp,"shield":p.shield(),"energy":p.energy,"stability":p.stability,
                    "kits":p.kits,"pos":p.pos.cm(),"lift":p.lift,"busy":p.busy,"stagger":p.stagger,
                    "damage":b.damage-a.damage,"taken":b.taken-a.taken,"downed":b.downed-a.downed,
                    "evades":b.evades-a.evades,"repairs":b.repairs-a.repairs,"revives":b.revives-a.revives,
                    "prevented":b.prevented-a.prevented,"idles":fallback[i],"first_invalid":first[i]})
            }).collect();
            json!({"end":g.tick,"outcome":g.outcome,"stage":g.stage,"score":g.score(),"team":team})
        };
        Ok(json!({"tick":q.tick,"seat":q.seat,"steps":rows.len(),"clipped":rows.len()<q.steps,
            "original":rows[0][q.seat],"replacement":q.action,"recorded":run(false),"trial":run(true)}))
    }
}
