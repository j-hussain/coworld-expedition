//! Capacity is deliberately small. A module can be donated into a free socket.
//! Once the recipient is full it remains with its owner until both seats agree.
use crate::{Actions, Game, Input, Proposal, STEP};
use serde_json::json;

impl Game {
    pub(crate) fn check_inventory(&self, i: usize, a: &Input) -> Option<&'static str> {
        let p = &self.team[i];
        if a.choose.is_some() && p.offer.is_none() {
            return Some("no_offer");
        }
        if a.socket.is_some() && p.gear.len() != 3 {
            return Some("empty_sockets");
        }
        if let (Some(choice @ 0..=1), Some(items)) = (a.choose, p.offer) {
            if p.has(items[choice as usize]) {
                return Some("already_installed");
            }
        }
        if let Some(k) = a.give {
            if a.choose.is_some() {
                return Some("one_inventory_operation");
            }
            let Some(j) = a.ally else { return Some("specify_ally") };
            let Some(item) = p.gear.get(k as usize) else { return Some("missing_item") };
            let target = &self.team[j];
            if i == j
                || !p.living()
                || !target.living()
                || !p.adjacent(target, 9.)
                || target.has(*item)
                || p.gift_cd > 0
            {
                return Some("cannot_transfer");
            }
        }
        None
    }
    pub(crate) fn expire_proposals(&mut self) {
        for i in 0..3 {
            let receiver = &self.team[i];
            if let Some(Proposal { from, slot, item, until }) = receiver.trade {
                let owner = &self.team[from];
                if until <= self.tick
                    || !receiver.living()
                    || !owner.living()
                    || receiver.has(item)
                    || owner.gear.get(slot as usize) != Some(&item)
                    || !receiver.adjacent(owner, 9.)
                {
                    self.team[i].trade = None;
                }
            }
        }
    }
    pub(crate) fn inventory(&mut self, actions: &Actions) {
        // Bind outgoing requests to *observed* slots and existing proposals.
        // A promise created in this step cannot also be accepted in this step.
        let requests: [_; 3] = std::array::from_fn(|i| {
            let (k, j) = (actions[i].give?, actions[i].ally?);
            let item = *self.team[i].gear.get(k as usize)?;
            let reply = self.team[i].trade.filter(|r| r.from == j);
            Some((k, j, item, reply))
        });
        let full = self.team.each_ref().map(|p| p.gear.len() == 3);
        // Pay cast costs using the observed kit. Apply self-installations first.
        for (i, a) in actions.iter().enumerate() {
            if let Some(choice) = a.choose {
                if let Some(items) = self.team[i].offer.take() {
                    if choice < 2 {
                        let item = items[choice as usize];
                        self.team[i].install(item, a.socket);
                        self.emit("equip", i, self.team[i].pos, item as i32);
                    } else {
                        self.log("pass", json!({"agent":i}));
                    }
                }
            }
        }
        // Settle accepted deals before offers. At most one swap per person.
        // A new order from the original owner claiming a different slot or
        // destination supersedes their old offer. A failed exchange is never
        // reinterpreted as a donation.
        let mut swapped = [false; 3];
        let first = (self.tick / STEP) as usize;
        for offset in 0..3 {
            let i = (offset + first) % 3;
            let Some((k, j, item, Some(r))) = requests[i] else { continue };
            if swapped[i] {
                continue;
            }
            let slot = r.slot as usize;
            let owner_agrees = requests[j].is_none_or(|(key, to, _, _)| to == i && key == r.slot);
            if !swapped[j]
                && owner_agrees
                && self.team[j].gear.get(slot) == Some(&r.item)
                && !self.team[j].has(item)
                && !self.team[i].has(r.item)
            {
                self.team[i].gear[k as usize] = r.item;
                self.team[j].gear[slot] = item;
                for who in [i, j] {
                    let p = &mut self.team[who];
                    p.trade = None;
                    p.stats.swaps += 1;
                    p.gift_cd = 90;
                    swapped[who] = true;
                }
                self.log("exchange", json!({"agent":i,"to":j,"item":item,"received":r.item}));
            } else {
                self.team[i].trade = None;
                self.log("retained", json!({"agent":i,"to":j,"item":item}));
            }
        }
        for offset in 0..3 {
            let i = (offset + first) % 3;
            let Some((k, j, item, None)) = requests[i] else { continue };
            if swapped[i] {
                continue;
            }
            let recipient = &self.team[j];
            if !recipient.has(item) && self.team[i].gear.get(k as usize) == Some(&item) {
                if !full[j] && recipient.gear.len() < 3 {
                    self.team[i].gear.remove(k as usize);
                    self.team[j].equip(item);
                    self.team[i].stats.gifts += 1;
                    self.team[i].gift_cd = 90;
                    self.log("transfer", json!({"agent":i,"to":j,"item":item}));
                    continue;
                }
                if full[j] && recipient.gear.len() == 3 && recipient.trade.is_none_or(|old| old.from == i)
                {
                    self.team[j].trade =
                        Some(Proposal { from: i, slot: k, item, until: self.tick + 240 });
                    self.team[i].gift_cd = 90;
                    self.log("propose", json!({"agent":i,"to":j,"item":item}));
                    continue;
                }
            }
            self.log("retained", json!({"agent":i,"to":j,"item":item}));
        }
    }
}
