//! Policy responses are concurrent. Account each seat's elapsed time separately,
//! and charge the episode only the longest active wait. This lets punctual
//! teammates survive a burst of CPU throttling even with a silent third socket.
//! A second bound prevents alternating long responses from tripling wall time.
use std::time::Duration;

const TARGET: Duration = Duration::from_millis(19);
const RESERVE: Duration = Duration::from_millis(3200);
const CEILING: Duration = Duration::from_millis(800);
const INITIAL: Duration = Duration::from_secs(1);
const TEAM: Duration = Duration::from_millis(20);
const POOL: Duration = Duration::from_millis(9600);

pub struct Window {
    credit: [Duration; 3],
    pool: Duration,
}

impl Default for Window {
    fn default() -> Self {
        Self { credit: [RESERVE; 3], pool: POOL }
    }
}

pub struct Round {
    pub limit: [Duration; 3],
    spent: [Duration; 3],
}

impl Round {
    pub fn remaining(&self, answered: [bool; 3]) -> Option<Duration> {
        (0..3).filter(|&i| !answered[i]).map(|i| self.limit[i]).max()
    }

    // Called only for a current reply (including a malformed one that consumes
    // the decision). Duplicates and stale responses cannot buy back time.
    pub fn answer(&mut self, slot: usize, latency: Duration) {
        self.spent[slot] = latency.min(self.limit[slot]);
    }
}

impl Window {
    pub fn open(&self, tick: u32, absent: [bool; 3]) -> Round {
        let limit = if tick == 0 {
            [INITIAL; 3]
        } else {
            self.credit.map(|saved| (TARGET + saved).min(CEILING).min(TEAM + self.pool))
        };
        // A missed round uses the full allowance. While absent, a seat
        // accrues no extra credit. Its peers' deadlines stay independent.
        let spent = std::array::from_fn(|i| if absent[i] { TARGET } else { limit[i] });
        Round { limit, spent }
    }

    pub fn settle(&mut self, tick: u32, round: Round) {
        if tick == 0 {
            return;
        }
        for (credit, elapsed) in self.credit.iter_mut().zip(round.spent) {
            *credit = (*credit + TARGET).saturating_sub(elapsed).min(RESERVE);
        }
        let longest = round.spent.into_iter().max().unwrap();
        self.pool = (self.pool + TEAM).saturating_sub(longest).min(POOL);
    }
}

pub fn empty_lobby(tick: u32) -> Duration {
    if tick == 0 {
        INITIAL
    } else {
        TARGET
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const QUICK: Duration = Duration::from_millis(3);

    #[test]
    fn silent_seat_loses_only_its_own_allowance() {
        let mut clock = Window::default();
        for step in 0..20490 {
            let mut round = clock.open(step * 3, [false; 3]);
            assert_eq!(round.limit[0], if step == 0 { INITIAL } else { CEILING });
            assert_eq!(round.limit[2], round.limit[0]);
            if step > 5 {
                assert_eq!(round.limit[1], TARGET);
                assert_eq!(round.remaining([true, false, true]), Some(TARGET));
            }
            let slow = if step % 60 == 4 { Duration::from_millis(51) } else { QUICK };
            round.answer(0, slow);
            round.answer(2, QUICK);
            clock.settle(step * 3, round);
        }
        let mut recovery = clock.open(61470, [false; 3]);
        recovery.answer(1, QUICK);
        clock.settle(61470, recovery);
        assert_eq!(clock.open(61473, [false; 3]).limit[1], TARGET + TARGET - QUICK);
    }

    #[test]
    fn alternating_stalls_cannot_multiply_the_episode_wait_by_the_player_count() {
        for pattern in [1, 2, 4, 17, 130, 4096] {
            let mut clock = Window::default();
            let steps = (601 * 2 + 195 + 245 + 24 + 383) * 10;
            let mut total = Duration::ZERO;
            for i in 0..steps {
                let mut round = clock.open(3 * i, [false; 3]);
                for seat in 0..3 {
                    let requested = if i % pattern == 0 && i % 3 == seat as u32 {
                        Duration::from_secs(5)
                    } else {
                        Duration::from_micros((i % 14701).into())
                    };
                    assert!(round.limit[seat] >= TARGET);
                    if requested <= round.limit[seat] {
                        round.answer(seat, requested);
                    }
                }
                total += round.spent.iter().max().copied().unwrap();
                clock.settle(3 * i, round);
            }
            assert!(total <= INITIAL + POOL + TEAM * (steps - 1));
            assert!(total < Duration::from_secs(421));
        }
    }

    #[test]
    fn no_credit_from_reconnect_or_simultaneously_idle_peers() {
        let mut clock = Window::default();
        for i in 1..200 {
            let round = clock.open(i * 3, [false; 3]);
            clock.settle(i * 3, round);
        }
        let absent = [true; 3];
        let round = clock.open(600, absent);
        assert!(round.remaining(absent).is_none());
        clock.settle(600, round);
        assert_eq!(clock.open(603, [false; 3]).limit, [TARGET; 3]);
    }
}
