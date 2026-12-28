mod artifacts;
mod net;
mod schedule;
mod window;
use artifacts::{Events, Sink};
use expedition::*;
use net::*;
use serde::{Deserialize, Serialize};
use serde_json::{
    json,
    value::{to_raw_value, RawValue},
    Value,
};
use std::{
    array, env,
    io::Read,
    sync::{atomic::AtomicU64, Arc},
};
use tokio::{
    sync::{mpsc, watch},
    time::{sleep, timeout_at, Duration, Instant},
};

#[derive(Deserialize)]
struct Name {
    name: String,
}
#[derive(Deserialize)]
struct Config {
    tokens: [String; 3],
    players: [Name; 3],
    profile: Profile,
    seed: Option<u32>,
    boss: Option<u8>,
    classes: [u8; 3],
    player_connect_timeout_seconds: Option<f64>,
    selection_seconds: Option<u64>,
}
#[derive(Default, Serialize)]
struct Comms {
    connections: u32,
    disconnects: u32,
    actions: u32,
    timeouts: u32,
    absent: u32,
    invalid: u32,
    late: u32,
    illegal: u32,
    sent_bytes: u64,
    received_bytes: u64,
    elapsed_us: u64,
    max_us: u64,
    #[serde(skip)]
    samples: Vec<u32>,
}
impl Comms {
    fn summarize(&mut self) -> Value {
        self.samples.sort_unstable();
        let mut v = json!(self);
        for (key, p) in [("p50_us", 50), ("p95_us", 95), ("p99_us", 99)] {
            v[key] = json!(self.samples.get(self.samples.len() * p / 100).copied().unwrap_or(0));
        }
        v
    }
}
#[derive(Default)]
struct Seat {
    peer: Option<Peer>,
    stats: Comms,
    selection: Option<Selection>,
    last: Option<&'static str>,
    new: bool,
    pending: schedule::Schedule,
}
impl Seat {
    fn send(&mut self, v: Arc<str>, atlas: bool) {
        if let Some(client) = &self.peer {
            self.stats.sent_bytes += v.len() as u64;
            client.output.send_replace(Outbound { text: v, atlas });
        }
    }
    fn accept(&mut self, game: &Game, i: usize, action: Input, us: u64, changed: bool) -> Input {
        self.new = false;
        self.stats.max_us = self.stats.max_us.max(us);
        self.stats.samples.push(us as u32);
        self.stats.elapsed_us += us;
        if !action.valid() {
            self.stats.invalid += 1;
            self.last = Some("invalid");
            return Input::default();
        }
        let reason = if changed { Some("equipment_changed") } else { game.illegal(i, &action) };
        if let Some(reason) = reason {
            self.stats.illegal += 1;
            self.last = Some(reason);
            return Input::default();
        }
        self.stats.actions += 1;
        action
    }
    fn receive(&mut self, p: Packet) -> Option<String> {
        match p.body {
            Body::Join(peer) => {
                // Only a client holding the exact same seat credential can replace it.
                if self.peer.as_ref().is_some_and(|old| old.browser && !peer.browser) {
                    return None;
                }
                self.stats.connections += 1;
                self.new = true;
                self.selection = None;
                self.pending = Default::default();
                self.peer = Some(peer);
            }
            _ if self.peer.as_ref().map(|p| p.version) != Some(p.version) => {}
            Body::AtlasSent => self.new = false,
            Body::Leave => {
                self.stats.disconnects += 1;
                self.pending = Default::default();
                self.peer = None;
            }
            Body::Data(s) => {
                self.stats.received_bytes += s.len() as u64;
                return Some(s);
            }
        }
        None
    }
}
/// Only the sender's own feedback is added to the shared radio payload.
/// RawValue here is generated from the game's allowlisted public views.
#[derive(Serialize)]
struct Delivery<'a> {
    #[serde(rename = "type")]
    kind: &'static str,
    #[serde(flatten)]
    recipient: Option<Recipient>,
    world: &'a RawValue,
    #[serde(skip_serializing_if = "Option::is_none")]
    info: Option<&'a RawValue>,
}
#[derive(Serialize)]
struct Recipient {
    v: u8,
    slot: usize,
    last: Option<&'static str>,
    #[serde(skip_serializing_if = "Option::is_none")]
    link_ms: Option<u16>,
}

struct Match {
    window: window::Window,
    seats: [Seat; 3],
    rx: mpsc::Receiver<Packet>,
    global: watch::Sender<Outbound>,
}
fn random_seed() -> u32 {
    let mut b = [0; 4];
    std::fs::File::open("/dev/urandom").unwrap().read_exact(&mut b).unwrap();
    u32::from_le_bytes(b)
}
impl Match {
    async fn muster(&mut self, cfg: Config) -> Setup {
        let start = Instant::now();
        let connect = start
            + Duration::from_secs_f64(cfg.player_connect_timeout_seconds.unwrap_or(180.).clamp(0., 180.));
        let mut ready_limit = None;
        let mut next_broadcast = start;
        let names = cfg.players.map(|p| p.name);
        loop {
            let now = Instant::now();
            if ready_limit.is_none() && (now >= connect || self.seats.iter().all(|s| s.peer.is_some())) {
                let max = match cfg.profile {
                    Profile::Compact => 30,
                    Profile::Local => 90,
                    _ => 3,
                };
                ready_limit =
                    Some(now + Duration::from_secs(cfg.selection_seconds.unwrap_or(max).clamp(1, max)));
                next_broadcast = now;
            }
            let ready = self
                .seats
                .iter()
                .all(|s| s.peer.is_none() || s.selection.as_ref().is_some_and(|a| a.ready));
            let human = self.seats.iter().any(|s| s.peer.as_ref().is_some_and(|p| p.browser));
            if ready_limit.is_some_and(|end| now >= end || ready && (human || !cfg.profile.live())) {
                break;
            }
            if now >= next_broadcast || self.seats.iter().any(|s| s.new) {
                let mut v = json!({"type":"selection","v":1,"profile":cfg.profile,"names":names,"seconds":ready_limit.unwrap_or(connect).saturating_duration_since(now).as_secs()+1,
                 "locked":cfg.boss,"classes":cfg.classes,"roster":self.seats.each_ref().map(|s|
                   json!({"connected":s.peer.is_some(),"class":s.selection.as_ref().map(|a|a.class),"ready":s.selection.as_ref().is_some_and(|a|a.ready)}))});
                self.global.send_replace(Outbound::plain(v.to_string().into()));
                for (i, s) in self.seats.iter_mut().enumerate() {
                    v["slot"] = json!(i);
                    s.send(v.to_string().into(), false);
                    s.new = false;
                }
                next_broadcast = now + Duration::from_millis(500);
            }
            if let Ok(Some(p)) =
                timeout_at(next_broadcast.min(ready_limit.unwrap_or(connect)), self.rx.recv()).await
            {
                let s = &mut self.seats[p.slot];
                if let Some(raw) = s.receive(p) {
                    if let Ok(sel) = wire::decode::<Selection>(&raw) {
                        if sel.class < 6 && sel.boss.is_none_or(|id| id < 6) {
                            s.selection = Some(sel);
                            continue;
                        }
                    }
                    s.stats.invalid += 1;
                }
            }
        }
        let seed = cfg.seed.unwrap_or_else(random_seed);
        let mut votes = [0; 6];
        let classes = array::from_fn(|i| {
            let s = &mut self.seats[i];
            s.new = true;
            if let Some(choice) = &s.selection {
                if let Some(id) = choice.boss {
                    votes[id as usize] += 1
                }
                choice.class
            } else {
                cfg.classes[i]
            }
        });
        let boss = cfg.boss.unwrap_or_else(|| {
            let best = *votes.iter().max().unwrap();
            let ties: Vec<_> = (0..6).filter(|&i| votes[i] == best).collect();
            ties[Rng(seed as u64 ^ 4771).pick(ties.len() as u32) as usize] as u8
        });
        Setup { seed, boss, profile: cfg.profile, names, classes }
    }

    async fn still(&mut self, game: &Game, kind: &'static str, duration: Duration) {
        let detail = Delivery {
            kind,
            recipient: None,
            world: &to_raw_value(&game.frame()).unwrap(),
            info: Some(&to_raw_value(&game.info()).unwrap()),
        };
        let msg: Arc<str> = serde_json::to_string(&detail).unwrap().into();
        self.global.send_replace(Outbound::plain(msg.clone()));
        for s in &mut self.seats {
            s.send(msg.clone(), false)
        }
        sleep(duration).await;
    }
    async fn decisions(
        &mut self,
        game: &Game,
        live: bool,
        due: Instant,
    ) -> (Actions, [Option<&'static str>; 3]) {
        let tick = game.tick;
        // Late joins and disconnects can arrive between rounds. Keep servicing
        // the network even when the previous round ended with three empty seats.
        if self.seats.iter().all(|s| s.peer.is_none()) {
            tokio::task::yield_now().await;
        }
        for _ in 0..256 {
            let Ok(p) = self.rx.try_recv() else { break };
            let seat = &mut self.seats[p.slot];
            let at = p.at;
            if let Some(raw) = seat.receive(p) {
                // A scheduled command may reach the socket between two
                // windows. Its deadline belongs to its destination tick.
                if !live
                    || !wire::decode::<Decision>(&raw)
                        .is_ok_and(|reply| seat.pending.book(tick, reply, at))
                {
                    seat.stats.late += 1;
                }
            }
        }
        let common = to_raw_value(&game.frame()).unwrap();
        let global_new = tick.is_multiple_of(HZ * 2);
        let atlas = (global_new || self.seats.iter().any(|s| s.new && s.peer.is_some()))
            .then(|| to_raw_value(&game.info()).unwrap());
        let message = |recipient, fresh: bool| -> Arc<str> {
            let envelope = Delivery {
                kind: "observation",
                recipient,
                world: &common,
                info: if fresh { atlas.as_deref() } else { None },
            };
            serde_json::to_string(&envelope).unwrap().into()
        };
        if self.global.receiver_count() > 1 || global_new {
            self.global.send_replace(Outbound::plain(message(None, global_new)));
        }
        let mut answered = [false; 3];
        let mut fallback = [None; 3];
        let mut actions = Actions::default();
        let mut packet = [const { None }; 3];
        for (i, s) in self.seats.iter_mut().enumerate() {
            if s.peer.is_none() {
                answered[i] = true;
                s.stats.absent += 1;
                fallback[i] = Some("absent");
                continue;
            }
            let seat = Recipient { v: 1, slot: i, last: s.last.take(), link_ms: s.pending.link_ms };
            packet[i] = Some(message(Some(seat), s.new));
        }
        let sent = Instant::now();
        for (i, (s, text)) in self.seats.iter_mut().zip(packet).enumerate() {
            if let Some(data) = text {
                if live {
                    s.pending.issue(game, sent);
                    if let Some(plan) = s.pending.take(tick) {
                        answered[i] = true;
                        actions[i] =
                            s.accept(game, i, plan.action, plan.elapsed_us, plan.changed(game, i));
                    }
                }
                s.send(data, s.new)
            }
        }
        let mut window = self.window.open(tick, answered);
        let paced = due.max(sent + Duration::from_millis(10));
        let mut closing = None;
        loop {
            let limit = if live {
                paced
            } else if let Some(budget) = window.remaining(answered) {
                sent + budget
            } else if tick < 90 && self.seats.iter().all(|s| s.peer.is_none()) {
                sent + window::empty_lobby(tick)
            } else {
                break;
            };
            // A task may wake after its deadline even though the socket
            // delivered in time. Drain only the already queued, bounded set.
            let p = if Instant::now() >= limit {
                let pending = closing.get_or_insert_with(|| self.rx.len());
                if *pending == 0 {
                    break;
                }
                *pending -= 1;
                let Ok(p) = self.rx.try_recv() else {
                    break;
                };
                p
            } else {
                match timeout_at(limit, self.rx.recv()).await {
                    Ok(Some(p)) => p,
                    Ok(None) => break,
                    Err(_) => continue,
                }
            };
            let i = p.slot;
            let at = p.at;
            let seat = &mut self.seats[i];
            let Some(raw) = seat.receive(p) else { continue };
            if tick == 0 && wire::decode::<Selection>(&raw).is_ok() {
                continue;
            }
            let own_limit = if live { paced } else { sent + window.limit[i] };
            if at < sent || at > own_limit || answered[i] && !live {
                seat.stats.late += 1;
                continue;
            }
            let Ok(reply) = wire::decode::<Decision>(&raw) else {
                if answered[i] {
                    seat.stats.late += 1;
                    continue;
                }
                if live {
                    seat.pending.refuse(tick)
                }
                seat.stats.invalid += 1;
                answered[i] = true;
                window.answer(i, at.duration_since(sent));
                seat.last = Some("malformed");
                continue;
            };
            if live {
                if !seat.pending.book(tick, reply, at) {
                    seat.stats.late += 1;
                    continue;
                }
                let Some(plan) = seat.pending.take(tick) else { continue };
                if answered[i] {
                    seat.stats.late += 1;
                    continue;
                }
                answered[i] = true;
                actions[i] = seat.accept(game, i, plan.action, plan.elapsed_us, plan.changed(game, i));
            } else {
                if reply.tick != tick || reply.lead != 0 {
                    seat.stats.late += 1;
                    continue;
                }
                answered[i] = true;
                window.answer(i, at.duration_since(sent));
                actions[i] =
                    seat.accept(game, i, reply.action, at.duration_since(sent).as_micros() as u64, false);
            }
        }
        for (i, s) in self.seats.iter_mut().enumerate() {
            if !answered[i] {
                s.stats.timeouts += 1;
                s.last = Some("timeout");
            }
            if fallback[i].is_none() {
                fallback[i] = s.last;
            }
        }
        if !live {
            self.window.settle(tick, window);
        }
        (actions, fallback)
    }
}
async fn run(config: Config, mut room: Match, result: Sink, replay: Sink, mut events: Events) {
    let start = Instant::now();
    let setup = room.muster(config).await;
    let live = setup.profile.live() && !cfg!(feature = "pace-lab");
    let mut rec = Recording {
        fallbacks: Some(Default::default()),
        version: 1,
        setup: setup.clone(),
        actions: Vec::new(),
        checkpoints: Vec::new(),
        results: Value::Null,
    };
    let mut game = Game::new(setup);
    for event in &game.events {
        events.record(event);
    }
    // Give every paced client the same frozen frame before the first
    // decision. GPU upload, placement and lighting should not spend the
    // pilot's first combat window. Accelerated profiles never wait here.
    if live {
        room.still(&game, "deployment", Duration::from_millis(1250)).await;
    }
    println!(
        "{}",
        json!({"kind":"launch","paced":live,"profile":game.setup.profile,"classes":game.setup.classes,"boss":game.setup.boss,"startup_ms":start.elapsed().as_millis()})
    );
    let play = Instant::now();
    let mut due = play;
    let mut sim_us = 0;
    let mut introduced = false;
    while !game.over() {
        if game.tick.is_multiple_of(HZ * 10) {
            rec.checkpoints.push((game.tick, game.fingerprint()));
        }
        if live && !introduced && game.stage == Stage::Final {
            introduced = true;
            room.still(&game, "arrival", Duration::from_secs(5)).await;
            due = Instant::now();
        }
        due += Duration::from_millis(100);
        let (actions, fallbacks) = room.decisions(&game, live, due).await;
        for (i, reason) in fallbacks.into_iter().enumerate() {
            if let Some(reason) = reason {
                rec.record_fallback(i, game.tick, reason)
            }
        }
        let mark = Instant::now();
        let stage = game.stage;
        game.advance(actions);
        if live && stage != game.stage {
            for s in &mut room.seats {
                s.pending = Default::default();
            }
        }
        sim_us += mark.elapsed().as_micros();
        rec.actions.push(actions);
        for event in &game.events {
            if matches!(
                event["kind"].as_str(),
                Some(
                    "stage"
                        | "victory"
                        | "wipe"
                        | "collapse"
                        | "phase"
                        | "down"
                        | "revive"
                        | "reboot"
                        | "recall"
                        | "boss"
                )
            ) {
                println!("{event}")
            }
            events.record(event);
        }
    }
    rec.checkpoints.push((game.tick, game.fingerprint()));
    let mut results = game.results();
    results["network"] = json!(room.seats.each_mut().map(|s| s.stats.summarize()));
    results["timing"] = json!({"paced":live,"simulation_us":sim_us,"play_ms":play.elapsed().as_millis(),"startup_ms":play.duration_since(start).as_millis()});
    let msg: Arc<str> = json!({"type":"final","world":game.frame(),"info":game.info(),"results":results})
        .to_string()
        .into();
    room.global.send_replace(Outbound::plain(msg.clone()));
    for s in &mut room.seats {
        s.send(msg.clone(), false)
    }
    rec.results = results.clone();
    let export = Instant::now();
    let bytes = tokio::task::spawn_blocking(move || {
        events.finish();
        let bytes = rec.encode().expect("Encode replay");
        replay.write("application/octet-stream", &bytes).expect("Write replay");
        result.write("application/json", &serde_json::to_vec(&results).unwrap()).expect("Write results");
        bytes.len()
    })
    .await
    .unwrap();
    println!(
        "{}",
        json!({"kind":"completed","replay_bytes":bytes,"export_ms":export.elapsed().as_millis(),"elapsed_ms":start.elapsed().as_millis(),"ticks":game.tick,"score":game.score()})
    );
    sleep(Duration::from_millis(350)).await;
}
#[tokio::main(flavor = "current_thread")]
async fn main() {
    let cfg: Config = serde_json::from_slice(&artifacts::config()).expect("Invalid runner config");
    for (i, t) in cfg.tokens.iter().enumerate() {
        assert!(!t.is_empty() && !cfg.tokens[..i].contains(t), "Invalid seats")
    }
    assert!(
        cfg.players.iter().all(|p| !p.name.is_empty() && p.name.chars().count() <= 1024),
        "Invalid seat label"
    );
    assert!(cfg.classes.iter().all(|id| *id < 6) && cfg.boss.is_none_or(|b| b < 6), "Unknown deployment");
    let results = Sink::new("RESULTS");
    let replay = Sink::new("SAVE_REPLAY");
    let events = Events::new();
    let host = env::var("COGAME_HOST").unwrap_or("0.0.0.0".into());
    let port = env::var("COGAME_PORT").unwrap_or("8080".into());
    let root = env::var("EXPEDITION_WEB").unwrap_or("build/client".into());
    let index =
        std::fs::read_to_string(format!("{root}/index.html")).expect("Build browser client first");
    let (bus, rx) = mpsc::channel(256);
    let (global, source) = watch::channel(Outbound::plain(Arc::from(r#"{"type":"waiting"}"#)));
    let app = App {
        bus,
        global: source,
        index: index.into(),
        tokens: Arc::new(cfg.tokens.clone()),
        seq: Arc::new(AtomicU64::new(1)),
    };
    let room = Match {
        window: window::Window::default(),
        seats: array::from_fn(|_| Seat::default()),
        rx,
        global,
    };
    let listener = tokio::net::TcpListener::bind(format!("{host}:{port}")).await.unwrap();
    println!("Ready • three seats • 30 Hz / 10 Hz");
    let mut term = tokio::signal::unix::signal(tokio::signal::unix::SignalKind::terminate()).unwrap();
    tokio::select! {
        _=term.recv()=>eprintln!("Runner requested shutdown"),
        r=async{axum::serve(listener,router(app,&root)).await}=>r.unwrap(),
        _=run(cfg,room,results,replay,events)=>{}
    }
}
