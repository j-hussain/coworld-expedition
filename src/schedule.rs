//! Fixed-size per-connection scheduling for paced sessions only. A reply
//! names its source frame and, optionally, the precise future decision it
//! is intended for. Never roll a missed command forward into another turn.
use expedition::{Decision, Game, Input, Player, STEP};
use std::array;
use tokio::time::Instant;

const LENGTH: usize = 3;
fn index(tick: u32) -> usize {
    (tick / STEP) as usize % LENGTH
}

#[derive(Copy, Clone, PartialEq, Eq)]
struct Rack {
    gear: [Option<u8>; 3],
    next: usize,
    offer: Option<[u8; 2]>,
    trade: Option<(usize, u8, u8, u32)>,
}
impl Rack {
    fn read(p: &Player) -> Self {
        Self {
            gear: array::from_fn(|i| p.gear.get(i).copied()),
            next: p.gear_cursor % 3,
            offer: p.offer,
            trade: p.trade.map(|q| (q.from, q.slot, q.item, q.until)),
        }
    }
}
#[derive(Copy, Clone)]
struct Source {
    tick: u32,
    sent: Instant,
    racks: [Rack; 3],
    consumed: bool,
}
#[derive(Copy, Clone)]
pub struct Timed {
    tick: u32,
    pub action: Input,
    pub elapsed_us: u64,
    racks: [Rack; 3],
}

impl Timed {
    // A delayed exchange must never become a different gift just because
    // a third pilot filled a socket in the meantime.
    pub fn changed(&self, game: &Game, i: usize) -> bool {
        let a = self.action;
        if a.give.is_some() {
            if self.racks[i] != Rack::read(&game.team[i]) {
                return true;
            }
            if let Some(j @ 0..=2) = a.ally {
                return self.racks[j].gear != Rack::read(&game.team[j]).gear;
            }
        }
        a.choose.is_some() && self.racks[i] != Rack::read(&game.team[i])
    }
}

#[derive(Default)]
pub struct Schedule {
    seen: [Option<Source>; LENGTH],
    pending: [Option<Timed>; LENGTH],
    pub link_ms: Option<u16>,
}

impl Schedule {
    pub fn issue(&mut self, game: &Game, sent: Instant) {
        self.issue_frame(game.tick, sent, game.team.each_ref().map(Rack::read))
    }
    fn issue_frame(&mut self, tick: u32, sent: Instant, racks: [Rack; 3]) {
        self.seen[index(tick)] = Some(Source { tick, sent, racks, consumed: false });
    }
    pub fn book(&mut self, tick: u32, reply: Decision, at: Instant) -> bool {
        if reply.tick > tick || !reply.tick.is_multiple_of(STEP) || reply.lead as usize >= LENGTH {
            return false;
        }
        let Some(source) = &mut self.seen[index(reply.tick)] else { return false };
        if source.tick != reply.tick || source.consumed || at < source.sent {
            return false;
        }
        source.consumed = true;
        let elapsed_us = at.duration_since(source.sent).as_micros() as u64;
        self.link_ms = Some((elapsed_us.div_ceil(1000)).min(u16::MAX as u64) as u16);
        let racks = source.racks;
        let due = reply.tick + STEP * reply.lead as u32;
        if due < tick || self.booked(due) {
            return false;
        }
        self.pending[index(due)] = Some(Timed { tick: due, action: reply.action, elapsed_us, racks });
        true
    }
    pub fn refuse(&mut self, tick: u32) {
        if let Some(frame) = &mut self.seen[index(tick)] {
            frame.consumed = true
        }
    }
    pub fn booked(&self, tick: u32) -> bool {
        self.pending[index(tick)].is_some_and(|v| v.tick == tick)
    }
    pub fn take(&mut self, tick: u32) -> Option<Timed> {
        self.pending[index(tick)].take().filter(|v| v.tick == tick)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use expedition::{Op, Profile, Setup};
    use tokio::time::Duration;
    fn make(tick: u32, lead: u8) -> Decision {
        Decision { tick, lead, action: Input { op: Op::Primary, ..Default::default() } }
    }
    fn game() -> Game {
        Game::new(Setup {
            profile: Profile::Compact,
            boss: 2,
            classes: [0, 2, 3],
            names: Default::default(),
            seed: 13,
        })
    }

    #[test]
    fn each_origin_and_destination_can_be_used_only_once() {
        let mut scheduler = Schedule::default();
        let mut g = game();
        let start = Instant::now();
        scheduler.issue(&g, start);
        assert!(!scheduler.book(0, make(3, 1), start));
        assert!(!scheduler.book(0, make(0, 3), start));
        assert!(scheduler.book(0, make(0, 2), start));
        assert!(!scheduler.book(0, make(0, 0), start));
        assert!(!scheduler.book(0, make(0, 1), start));
        g.tick = 3;
        scheduler.issue(&g, start + Duration::from_millis(100));
        assert!(!scheduler.book(3, make(3, 1), start + Duration::from_millis(130)));
        assert!(scheduler.take(3).is_none());
        assert!(scheduler.booked(6));
        assert_eq!(scheduler.take(6).unwrap().action.op, Op::Primary);
        assert!(scheduler.take(6).is_none());
    }
    #[test]
    fn delay_is_explicit_and_validated_against_original_send_time() {
        let mut scheduler = Schedule::default();
        let mut g = game();
        let start = Instant::now();
        scheduler.issue(&g, start);
        let at = start + Duration::from_millis(138);
        assert!(!scheduler.book(3, make(0, 0), at));
        assert_eq!(scheduler.link_ms, Some(138));
        assert!(!scheduler.book(3, make(0, 1), at));
        g.tick = 3;
        scheduler.issue(&g, at);
        assert!(!scheduler.book(3, make(3, 2), start));
        assert!(scheduler.book(9, make(3, 2), at + Duration::from_millis(224)));
        assert_eq!(scheduler.take(9).unwrap().elapsed_us, 224_000);
        assert!(!scheduler.book(9, make(u32::MAX, 2), at));
    }
    #[test]
    fn changed_racks_cannot_approve_an_unseen_exchange() {
        let mut scheduler = Schedule::default();
        let mut g = game();
        let start = Instant::now();
        g.team[0].gear.push(2);
        scheduler.issue(&g, start);
        let mut give = make(0, 1);
        give.action.give = Some(0);
        give.action.ally = Some(1);
        assert!(scheduler.book(0, give, start));
        let booking = scheduler.take(3).unwrap();
        assert!(!booking.changed(&g, 0));
        g.team[1].gear.push(4);
        assert!(booking.changed(&g, 0));
        g.team[1].gear.clear();
        g.team[0].gear[0] = 4;
        assert!(booking.changed(&g, 0));
    }
}
