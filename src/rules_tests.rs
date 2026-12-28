use super::*;
use crate::playback::Playback;
use std::collections::BTreeSet;

fn setup(seed: u32) -> Setup {
    Setup {
        seed,
        profile: Profile::Agent,
        boss: 0,
        classes: [0, 2, 5],
        names: ["A", "B", "C"].map(String::from),
    }
}

fn disk(source: u16, affinity: u8) -> Hazard {
    Hazard {
        id: 42,
        source,
        pattern: content::Pattern::Mortar,
        shape: Shape::Disk,
        a: V::ZERO,
        b: V::ZERO,
        radius: 4.,
        inner: 0.,
        start: 0,
        impact: 20,
        end: 23,
        damage: 45,
        affinity,
        pull: 0.,
        bound: None,
        front: None,
        echo: None,
        charged: false,
        port: None,
        feed: None,
        sweep: None,
        guide: None,
        haul: None,
        beam: false,
        screen: None,
        struck: 0,
    }
}
fn arena() -> Game {
    let mut g = Game::new(setup(18));
    g.enter(Stage::Final);
    g.enemies.clear();
    for (i, p) in g.team.iter_mut().enumerate() {
        p.pos = V(i as f32 * 3., 0.);
        p.invuln = 0;
    }
    g
}
fn pilot(op: Op) -> Input {
    Input { op, ..Input::default() }
}
fn give(slot: u8, to: usize) -> Input {
    Input { give: Some(slot), ally: Some(to), ..Input::default() }
}
fn idle() -> Input {
    Input::default()
}

#[test]
fn compact_and_full_caps_are_bounded() {
    let total = |v: Profile| {
        let p = v.pacing();
        2 * p.day + p.nights[0] + p.nights[1] + p.prep + p.end
    };
    assert!(total(Profile::Compact) <= 900);
    assert!((1_500..=2_100).contains(&total(Profile::Agent)));
    assert_eq!(total(Profile::Local), total(Profile::Agent));
    assert!(!Profile::Fixture.live() && Profile::Compact.live());
}

#[test]
fn deterministic_surveys_cover_every_night_and_region_without_blocking_sites() {
    let mut nights = BTreeSet::new();
    let mut ordinary = BTreeSet::new();
    let mut choices = BTreeSet::new();
    let anchor = Game::new(setup(0));
    for seed in 0..80 {
        let g = Game::new(setup(seed));
        assert_ne!((g.night[0] - 20) / 3, (g.night[1] - 20) / 3);
        nights.extend(g.night);
        ordinary.extend(g.enemies.iter().map(|e| e.kind));
        for (i, site) in g.sites.iter().enumerate() {
            assert_eq!(i, site.id as usize);
            assert_eq!(site.kind, anchor.sites[i].kind);
            if !matches!(site.kind, SiteKind::Patrol | SiteKind::Cache) {
                assert_eq!(site.pos, anchor.sites[i].pos);
            }
            assert!(!blocked(site.pos, 0.8), "blocked site {i} in seed {seed}");
            if site.kind == SiteKind::Cache {
                choices.insert((site.pos.0 as i32, site.pos.1 as i32));
            }
        }
        for region_id in 0..4 {
            for kind in [
                SiteKind::Camp,
                SiteKind::Patrol,
                SiteKind::Field,
                SiteKind::Cache,
                SiteKind::Rail,
                SiteKind::Station,
            ] {
                assert!(g.sites.iter().any(|s| region(s.pos) == region_id && s.kind == kind));
            }
        }
    }
    assert_eq!(nights.into_iter().collect::<Vec<_>>(), (20..32).collect::<Vec<_>>());
    assert_eq!(
        ordinary.into_iter().collect::<Vec<_>>(),
        (0..20).chain(FIRST_PLANT..=LAST_PLANT).collect::<Vec<_>>()
    );
    assert!(choices.len() > 40);
    for centre in geo().night {
        assert!(!blocked(centre, 45.));
    }
    assert_eq!(anchor.fingerprint(), Game::new(setup(0)).fingerprint());
}

#[test]
fn terrain_and_shortcuts_are_physical() {
    let mut g = Game::new(setup(1));
    let [x, z, a, b, _] = geo().causeways[0];
    let top = V((x + a) * 0.5, (z + b) * 0.5);
    let beneath = height(top);
    assert!(surface(top) > beneath + 10.);
    assert_eq!(support(top, beneath), beneath);
    assert_eq!(support(top, surface(top)), surface(top));
    let side = top + (V(a, b) - V(x, z)).unit().perpendicular() * 5.5;
    let initial = surface(top);
    let p = &mut g.team[0];
    p.pos = side;
    p.base = initial;
    let old = g.team.each_ref().map(|p| p.pos);
    g.update_elevation(old);
    assert!(g.team[0].height() > initial - 0.2 && g.team[0].drop > 1.);
    for _ in 0..60 {
        g.update_elevation(old)
    }
    assert!(g.team[0].drop < 0.01);
    assert_eq!(g.team[0].base, height(side));
    let [first, last] = geo().rails[0];
    g.team[0].pos = first;
    g.team[0].base = surface(first);
    let action = pilot(Op::Use);
    assert!(g.illegal(0, &action).is_none());
    g.advance([action, idle(), idle()]);
    assert!(g.team[0].travel.is_some());
    assert_eq!(g.illegal(0, &pilot(Op::Primary)), Some("committed"));
    for _ in 1..rail_ticks(last) / STEP {
        g.advance(Actions::default())
    }
    assert!(g.team[0].pos.dist(last) < 0.06);
    assert_eq!(g.team[0].lift, 0.);
    assert!(g.team[0].travel.is_none());
}

#[test]
fn every_causeway_can_be_crossed_above_and_below() {
    for &[x, z, u, v, _] in &geo().causeways {
        let a = V(x, z);
        let d = V(u, v) - a;
        let middle = a + d * 0.5;
        let bank = d.perpendicular().unit();
        let below = height(middle);
        let platform = surface(middle);
        assert!(platform > below + 8.5, "no clearance at {middle:?}");
        assert_eq!(support(middle, below), below);
        assert_eq!(support(middle, platform), platform);
        assert!(!clear_shot(middle, below + 1.5, middle, platform + 1.5, 0.));
        for (from, to) in [(0., 1.), (1., 0.)] {
            let mut feet = surface(a + d * from);
            for step in 0..=240 {
                let pos = a + d * (from + (to - from) * step as f32 / 240.);
                assert!(!blocked(pos, 0.72), "blocked deck {pos:?}");
                let h = support(pos, feet);
                assert!(
                    (h - surface(pos)).abs() < 0.02 && (feet - h).abs() < 0.71,
                    "unexpected drop {pos:?}"
                );
                feet = h;
            }
        }
        let mut feet = height(middle - bank * 9.);
        for i in -36..=36 {
            let pos = middle + bank * (i as f32 * 0.25);
            assert!(!blocked(pos, 0.72), "blocked crossing {pos:?}");
            feet = support(pos, feet);
            assert_eq!(feet, height(pos));
        }
        let mut g = Game::new(setup(53));
        g.team[0].pos = middle;
        g.team[0].base = below;
        g.team[0].gear.push(3);
        g.team[1].pos = middle;
        g.team[1].base = platform;
        assert_eq!(g.illegal(0, &give(0, 1)), Some("cannot_transfer"));
        g.team[1].hp = 0;
        assert_eq!(
            g.illegal(0, &Input { op: Op::Revive, ally: Some(1), ..idle() }),
            Some("cannot_revive")
        );
    }
}

#[test]
fn night_sites_are_level_and_navigation_has_no_vertical_walls() {
    for centre in geo().night {
        let h = height(centre);
        for direction in DIRS {
            for d in 1..=45 {
                let p = centre + direction * d as f32;
                assert!((surface(p) - h).abs() < 0.05, "steep night floor at {p:?}");
            }
        }
    }
    let grid = field();
    for (i, h) in grid.iter().enumerate() {
        if i >= WIDTH {
            assert!((h - grid[i - WIDTH]).abs() <= 17)
        }
        if i % WIDTH > 0 {
            assert!((h - grid[i - 1]).abs() <= 17)
        }
    }
}

#[test]
fn submerged_avenues_keep_the_chassis_visible() {
    let mut wet = 0;
    for x in (24..=296).step_by(2) {
        for z in (24..=296).step_by(2) {
            let pos = V(x as f32, z as f32);
            let level = flood_line(pos);
            let depth = level - height(pos);
            assert!(depth < 0.69, "flooded lane at {pos:?} reaches {depth}");
            wet += usize::from(depth > 0.17);
        }
    }
    assert!(wet > 2500);
}

#[test]
fn crew_collision_is_stable_and_does_not_block_revival() {
    let mut g = arena();
    for p in &mut g.team {
        p.pos = V(0., 0.)
    }
    for _ in 0..8 {
        g.separate()
    }
    for i in 0..3 {
        for j in i + 1..3 {
            let d = g.team[i].pos.dist(g.team[j].pos);
            assert!((2.0..4.8).contains(&d), "pair {i}/{j} at {d}");
        }
    }
    g.team[1].hp = 0;
    assert_eq!(g.illegal(0, &Input { op: Op::Revive, ally: Some(1), ..idle() }), None);
    assert!(travel(V(39., 0.), V(32., 0.), true, 0.72).len() <= 51.281);
}

#[test]
fn transfer_races_do_not_erase_or_duplicate_items() {
    let mut g = arena();
    g.team[0].gear = vec![6];
    g.team[1].gear = vec![2, 3];
    g.team[2].gear = vec![6];
    let a = [give(0, 1), idle(), give(0, 1)];
    assert!(a.iter().enumerate().all(|(i, v)| g.illegal(i, v).is_none()));
    g.inventory(&a);
    assert_eq!(g.team[1].gear, [2, 3, 6]);
    assert_eq!(g.team.iter().map(|p| p.gear.len()).sum::<usize>(), 4);
    assert_eq!(g.team.iter().map(|p| p.stats.gifts).sum::<u32>(), 1);
    assert!(g.events.iter().any(|e| e["kind"] == "retained"));
    assert!(g.illegal(0, &give(0, 1)).is_some());
}
#[test]
fn full_rack_exchange_needs_both_seats_and_expires() {
    let mut g = arena();
    g.team[0].gear = vec![0, 3, 8];
    g.team[1].gear = vec![1, 5, 9];
    g.inventory(&[give(2, 1), idle(), idle()]);
    assert_eq!(g.team[0].gear, [0, 3, 8]);
    assert_eq!(g.team[1].gear, [1, 5, 9]);
    assert_eq!(g.team[1].trade.unwrap().item, 8);
    let mut expired = g.clone();
    expired.tick += 240;
    expired.expire_proposals();
    assert!(expired.team[1].trade.is_none());
    let mut split = g.clone();
    split.team[1].pos = V(10., 0.);
    split.expire_proposals();
    assert!(split.team[1].trade.is_none());
    g.inventory(&[idle(), give(1, 0), idle()]);
    assert_eq!(g.team[0].gear, [0, 3, 5]);
    assert_eq!(g.team[1].gear, [1, 8, 9]);
    assert!(g.team[1].trade.is_none());
    assert_eq!(g.team[0].stats.swaps, 1);
    assert_eq!(g.team[1].stats.swaps, 1);
}

#[test]
fn offers_and_shared_xp_apply_across_distance() {
    let mut g = Game::new(setup(1));
    g.team[1].gear = vec![1, 5, 7];
    for i in 0..100 {
        g.offer(1, i % 3);
        let [a, b] = g.team[1].offer.unwrap();
        assert!(a != b && !g.team[1].has(a) && !g.team[1].has(b));
    }
    g.team[2].pos = V(-410., 237.);
    let old = g.team[2].max_hp;
    g.gain(500);
    assert_eq!(g.level, 3);
    assert_eq!(g.team[2].max_hp, old + 12);
    g.gain(30_000);
    assert_eq!(g.level, 12);
}

#[test]
fn strict_commands_and_fog_of_war() {
    let mut g = Game::new(setup(7));
    for bad in [
        r#"{"tick":0,"action":{"op":"fly"}}"#,
        r#"{"tick":0,"slot":2,"action":{}}"#,
        r#"{"tick":0,"action":{"god":true}}"#,
        r#"{"tick":0,"action":{"move":[1]}}"#,
        r#"{"tick":0,"action":{"move":[0,NaN]}}"#,
    ] {
        assert!(serde_json::from_str::<Decision>(bad).is_err(), "{bad}")
    }
    for raw in [
        r#"{"move":[1.1,0]}"#,
        r#"{"ally":3}"#,
        r#"{"choose":3}"#,
        r#"{"give":0}"#,
        r#"{"ping":{"kind":"help","pos":[0,900]}}"#,
    ] {
        let a = serde_json::from_str::<Input>(raw).unwrap();
        assert_eq!(g.illegal(1, &a), Some("out_of_bounds"));
    }
    let far = g.enemies.iter().find(|e| !g.detected(e)).unwrap();
    let id = far.id;
    let a = Input { op: Op::Primary, target: Some(id), ..idle() };
    assert_eq!(g.illegal(1, &a), Some("target_not_detected"));
    g.log("windup", json!({"source":id}));
    g.log("link", json!({"source":id,"to":id}));
    let w = json!(g.frame());
    for hidden in ["rng", "night", "seed", "serial", "setup", "tokens", "timeline", "future"] {
        assert!(w.get(hidden).is_none());
        assert!(g.info().get(hidden).is_none());
    }
    assert!(w["enemies"].as_array().unwrap().iter().all(|e| e["id"] != id));
    assert!(w["events"].as_array().unwrap().iter().all(|e| e["source"] != id));
    g.team[2].pos = g.enemies.iter().find(|e| e.id == id).unwrap().pos;
    assert_eq!(g.illegal(1, &a), None);
}

#[test]
fn all_kits_commit_spend_recover_and_cannot_cancel_into_dodge() {
    for class in 0..6 {
        for (key, op) in
            [Op::Primary, Op::Secondary, Op::Skill, Op::Ultimate, Op::Dodge, Op::Jump, Op::Repair]
                .into_iter()
                .enumerate()
        {
            let mut g = arena();
            g.team[0] = Player::new(0, class);
            g.team[0].pos = V::ZERO;
            g.team[0].hp -= 20;
            let spec = ability(class, key);
            let a = pilot(op);
            assert_eq!(g.illegal(0, &a), None);
            g.begin(0, a);
            let p = &g.team[0];
            assert_eq!(p.energy, 100 - spec.cost);
            assert_eq!(p.busy, spec.wind + spec.active + spec.recovery);
            assert_eq!(p.cd[key], spec.cd);
            assert_eq!(g.illegal(0, &pilot(Op::Dodge)), Some("committed"));
            for _ in 0..p.busy {
                g.tick += 1;
                g.update_player(0, &idle());
            }
            assert_eq!(g.team[0].busy, 0);
            assert!(g.team[0].cast.is_none());
            if op == Op::Repair {
                assert_eq!(g.team[0].kits, 2);
            }
            if spec.cost > 0 {
                g.team[0].cd[key] = 0;
                g.team[0].energy = spec.cost - 1;
                assert_eq!(g.illegal(0, &a), Some("energy"));
            }
        }
    }
}

#[test]
fn health_gate_and_new_patterns_for_every_major_machine() {
    for k in (16u8..38).chain(FIRST_PLANT..=LAST_PLANT) {
        let mut g = arena();
        g.setup.boss = k.saturating_sub(32);
        g.spawn(k, V(0., -19.), None, weakness(k), 100);
        assert_eq!(g.enemies[0].damage_limit(), 47);
        g.enemies[0].hp = 53;
        g.think();
        assert_eq!(g.enemies[0].phase, 2);
        assert_eq!(g.enemies[0].damage_limit(), 53);
        assert!(g.enemies[0].change > 0);
        assert_ne!(Design::for_kind(k, 1).moves, Design::for_kind(k, 2).moves);
        if k == 33 {
            assert_eq!(g.enemies.len(), 4);
        }
        if k == 37 {
            assert_eq!(g.enemies.len(), 3);
        }
    }
}

#[test]
fn all_attack_choreographies_emit_finite_readable_geometry() {
    for kind in (0..=SCREEN).chain(FIRST_PLANT..=LAST_PLANT) {
        for phase in 1..=2 {
            let mut g = arena();
            g.spawn(kind, V(0., -17.), None, 0, 100);
            g.enemies[0].phase = phase;
            if kind == 35 && phase == 2 {
                g = stranded();
            }
            for p in Design::for_kind(kind, phase).moves {
                g.hazards.clear();
                g.wind_up(0, *p, 1);
                assert_eq!(
                    json!(g.enemies[0].public([true; 3]))["timing"],
                    serde_json::json!([g.tick, g.tick + g.enemies[0].charge])
                );
                assert!(!g.hazards.is_empty());
                for h in &g.hazards {
                    assert!(h.start < h.impact && h.impact <= h.end);
                    assert!(h.radius > 0. && h.radius.is_finite());
                    assert!(h.a.len().is_finite() && h.b.len().is_finite());
                    assert_eq!(h.source, g.enemies[0].id);
                    assert_eq!(h.pattern, *p);
                }
            }
        }
    }
}

#[test]
fn immediate_wipe_storm_reset_and_no_night_auto_revival() {
    let mut g = Game::new(setup(77));
    let mut late = g.clone();
    late.tick = late.limit - 1;
    assert!(late.storm().closing && late.storm().radius < 46.);
    late.clean();
    late.tick += 1;
    late.clean();
    assert_eq!(late.stage, Stage::Night1);
    late.team[1].hp = 0;
    for _ in 0..1000 {
        late.update_player(1, &idle());
    }
    assert!(!late.team[1].living());
    late.enemies.clear();
    late.clean();
    assert_eq!(late.stage, Stage::Day2);
    assert!(!late.storm().closing);
    assert!(late.team[1].living());
    for p in &mut g.team {
        p.hp = 0;
    }
    g.clean();
    assert_eq!(g.outcome, Some("wipe"));
    let final_tick = g.tick;
    g.advance(Actions::default());
    assert_eq!(g.tick, final_tick);
}

#[test]
fn scoring_is_shared_bounded_and_cannot_be_farmed() {
    let mut g = Game::new(setup(1));
    g.stats = [100_000, 100_000, 100_000, 100_000];
    let mut previous = g.score();
    assert!(previous <= 0.06);
    for stage in [Stage::Night1, Stage::Day2, Stage::Night2, Stage::Prepare, Stage::Final] {
        g.stage = stage;
        g.progress = 0.;
        assert!(g.score() >= previous);
        if matches!(stage, Stage::Night1 | Stage::Night2 | Stage::Final) {
            g.progress = 1.;
        }
        previous = g.score();
        assert!(previous < 1.);
    }
    g.finish("victory");
    assert_eq!(g.results()["scores"], json!([1., 1., 1.]));
}

#[test]
fn resolved_actions_round_trip_and_corruption_is_rejected() {
    let mut s = setup(897);
    s.profile = Profile::Fixture;
    let mut g = Game::new(s.clone());
    let mut rec = Recording {
        fallbacks: None,
        version: 1,
        setup: s,
        actions: vec![],
        checkpoints: vec![],
        results: Value::Null,
    };
    while !g.over() {
        if g.tick.is_multiple_of(300) {
            rec.checkpoints.push((g.tick, g.fingerprint()))
        }
        let cmd = if g.tick == 0 { [pilot(Op::Jump), idle(), idle()] } else { Actions::default() };
        g.advance(cmd);
        rec.actions.push(cmd);
        assert!(g.tick <= 30 * 150);
    }
    rec.checkpoints.push((g.tick, g.fingerprint()));
    rec.results = g.results();
    let bytes = serde_json::to_vec(&rec).unwrap();
    let mut playback = Playback::parse(&bytes).unwrap();
    let n = rec.actions.len();
    let alternate = |tick, seat, steps, action| playback::Trial { tick, seat, steps, action };
    assert!(playback.trial(alternate(0, 0, 4, idle())).is_err());
    playback.seek(n).unwrap();
    let same = playback.trial(alternate(0, 0, 4, rec.actions[0][0])).unwrap();
    assert_eq!(same["recorded"], same["trial"]);
    assert!(playback.trial(alternate(0, 3, 1, idle())).is_err());
    assert!(playback.trial(alternate(1, 0, 1, idle())).is_err());
    assert!(playback.trial(alternate(0, 0, 61, idle())).is_err());
    assert!(playback.trial(alternate(n as u32 * STEP, 0, 1, idle())).is_err());
    let changed = playback.trial(alternate(0, 0, 4, idle())).unwrap();
    assert_ne!(changed["recorded"]["team"][0]["lift"], changed["trial"]["team"][0]["lift"]);
    assert_eq!(changed["trial"]["team"][0]["energy"], 100);
    let clipped = playback.trial(alternate((n as u32 - 1) * STEP, 2, 60, idle())).unwrap();
    assert_eq!(clipped["steps"], 1);
    assert_eq!(clipped["clipped"], true);
    assert!(playback.trial(alternate(3, 0, 1, pilot(Op::Jump))).unwrap()["rejected"].is_string());
    assert_eq!(playback.game.fingerprint(), g.fingerprint());
    for step in [0, n / 3, n / 2, 4, n] {
        playback.seek(step).unwrap();
    }
    assert_eq!(playback.game.fingerprint(), g.fingerprint());
    let verified = playback.game.fingerprint();
    let first = json!(playback.journal.window(&playback.record, 0, 5));
    let last = json!(playback.journal.window(&playback.record, usize::MAX, usize::MAX));
    assert_eq!(first["actions"][0][0]["op"], "jump");
    assert_eq!(first["states"][0]["tick"], 0);
    assert_eq!(first["states"][1]["tick"], 3);
    assert_eq!(last["states"][0]["tick"], g.tick);
    assert_eq!(first["offsets"].as_array().unwrap().len(), 6);
    assert_eq!(first["offsets"][0], 0);
    assert_eq!(first["offsets"][5], first["events"].as_array().unwrap().len());
    assert_eq!(last["offsets"], json!([0]));
    assert_eq!(playback.game.fingerprint(), verified);
    let book = json!(playback.journal.index(&playback.record));
    assert_eq!(book["samples"].as_array().unwrap().last().unwrap()["tick"], g.tick);
    assert_eq!(
        book["events"]
            .as_array()
            .unwrap()
            .iter()
            .filter(|e| e["kind"] == "stage" && e["stage"] == "day1")
            .count(),
        1
    );
    rec.record_fallback(1, 0, "absent");
    rec.record_fallback(1, 3, "absent");
    rec.record_fallback(1, 6, "timeout");
    let f = rec.fallbacks.as_ref().unwrap();
    assert_eq!(f[1].len(), 2);
    assert_eq!(f[1][0].count, 2);
    assert!(Playback::verified(&serde_json::to_vec(&rec).unwrap()).is_ok());
    rec.record_fallback(0, 0, "timeout");
    assert!(Playback::parse(&serde_json::to_vec(&rec).unwrap()).is_err());
    rec.fallbacks = None;
    rec.actions[0][0] = idle();
    let mut bad = Playback::parse(&serde_json::to_vec(&rec).unwrap()).unwrap();
    assert!(bad.seek(n).is_err());
}

#[test]
fn a_charge_only_hits_when_the_machine_reaches_the_pilot() {
    let mut g = arena();
    g.spawn(32, V(0., -25.), None, 1, 100);
    g.wind_up(0, Pattern::Rush, 0);
    let h = g.hazards[0];
    assert_eq!(h.shape, Shape::Line);
    assert!(h.covers(V::ZERO));
    assert!(!h.active_at(V::ZERO, h.impact));
    assert!(h.active_at(V::ZERO, h.impact + 9));
    assert!(!h.active_at(V::ZERO, h.end + 1));
}

#[test]
fn splitting_an_overload_is_optional_and_opens_the_source() {
    let mut shared = arena();
    shared.spawn(33, V(0., -25.), None, 2, 100);
    shared.wind_up(0, Pattern::Split, 0);
    shared.tick = shared.hazards[0].impact;
    let mut alone = shared.clone();
    alone.team[1].pos = V(28., -2.);
    alone.team[2].pos = V(-28., -2.);
    let mut timed = alone.clone();
    timed.team[0].invuln = 3;
    timed.impacts();
    assert_eq!(timed.team[0].stats.taken, 0);
    assert_eq!(timed.enemies[0].vulnerable, 0);
    alone.impacts();
    shared.impacts();
    assert!(shared.team[0].stats.taken < alone.team[0].stats.taken / 3);
    assert!(shared.enemies[0].vulnerable > 60);
    assert!(shared.team.iter().all(|p| p.stats.shared == 1));
    assert!(shared.events.iter().any(|e| e["kind"] == "grounded"));
}

#[test]
fn concurrent_offers_do_not_trade_unseen_items() {
    for first in 0..3 {
        let mut g = arena();
        g.tick = first * STEP;
        g.team[0].gear = vec![1, 2, 3];
        g.team[1].gear = vec![4, 5, 6];
        // Both full racks offered items without knowing what would come back.
        let give_both = [give(1, 1), give(0, 0), idle()];
        g.inventory(&give_both);
        assert_eq!(g.team[0].gear, [1, 2, 3]);
        assert_eq!(g.team[1].gear, [4, 5, 6]);
        assert_eq!(g.team[0].trade.unwrap().item, 4);
        assert_eq!(g.team[1].trade.unwrap().item, 2);
        g.tick += 90;
        g.team[0].gift_cd = 0;
        g.team[1].gift_cd = 0;
        assert!(give_both.iter().enumerate().all(|(i, a)| g.illegal(i, a).is_none()));
        g.inventory(&give_both);
        assert_eq!(g.team[0].gear, [1, 4, 3]);
        assert_eq!(g.team[1].gear, [2, 5, 6]);
        for p in &g.team[..2] {
            assert_eq!(p.stats.swaps, 1);
            assert!(p.trade.is_none());
        }
    }
}

#[test]
fn changing_an_offered_slot_never_sends_its_replacement() {
    for first in 0..3 {
        let mut g = arena();
        g.tick = first * STEP;
        g.team[0].gear = vec![1, 2, 3];
        g.team[1].gear = vec![4, 5, 6];
        g.inventory(&[give(0, 1), idle(), idle()]);
        g.team[0].offer = Some([9, 11]);
        g.inventory(&[Input { choose: Some(0), ..idle() }, give(1, 0), idle()]);
        g.expire_proposals();
        assert_eq!(g.team[0].gear, [9, 2, 3]);
        assert_eq!(g.team[1].gear, [4, 5, 6]);
        assert!(g.team[1].trade.is_none());
        assert_eq!(g.team[0].stats.swaps, 0);
    }
}

#[test]
fn one_exchange_can_never_spend_a_second_offer_on_the_same_tick() {
    for first in 0..3 {
        let mut g = arena();
        g.tick = first * STEP;
        for (i, p) in g.team.iter_mut().enumerate() {
            p.gear = (0..3).map(|v| v + i as u8 * 3).collect()
        }
        g.inventory(&[give(0, 1), idle(), idle()]);
        g.tick += 90;
        g.team[0].gift_cd = 0;
        g.inventory(&[give(0, 2), idle(), idle()]);
        g.inventory(&[idle(), give(2, 0), give(2, 0)]);
        g.expire_proposals();
        assert_eq!(g.team.iter().map(|p| p.stats.swaps).sum::<u32>(), 2);
        assert!(g.team.iter().all(|p| p.trade.is_none()));
        let mut owned: Vec<_> = g.team.iter().flat_map(|p| p.gear.iter().copied()).collect();
        owned.sort();
        assert_eq!(owned, (0..9).collect::<Vec<u8>>());
    }
}

#[test]
fn a_swing_collects_late_contacts_and_only_hits_each_machine_once() {
    let mut g = arena();
    g.spawn(2, V(0., 28.), None, 1, 1000);
    let a = Input { op: Op::Primary, aim: Some(V(0., 12.)), ..idle() };
    g.begin(0, a);
    let cast = g.team[0].cast.unwrap();
    for _ in 0..cast.wind {
        g.tick += 1;
        g.update_player(0, &idle());
    }
    assert_eq!(g.enemies[0].hp, 1000);
    g.enemies[0].pos = V(0., 5.);
    for _ in 0..cast.active {
        g.tick += 1;
        g.update_player(0, &idle());
    }
    assert_eq!(g.events.iter().filter(|e| e["kind"] == "hit").count(), 1);
    assert_eq!(g.events.iter().filter(|e| e["kind"] == "strike").count(), 1);
    assert_eq!(g.enemies[0].hp, 978);
}

#[test]
fn manual_aim_and_paid_loadout_determine_the_hit() {
    let mut g = arena();
    g.team[0].class = 2;
    g.team[0].offer = Some([10, 5]);
    g.spawn(2, V(0., -10.), None, 2, 1000);
    g.spawn(2, V(17., 0.), None, 2, 1000);
    let a = Input { op: Op::Primary, aim: Some(V(27., 0.)), choose: Some(0), ..idle() };
    assert!(a.valid());
    assert!(!Input { aim: Some(V(1e30, 0.)), ..a }.valid());
    assert!(!Input { target: Some(0), ..a }.valid());
    assert!(!Input { op: Op::Jump, ..a }.valid());
    assert!(g.illegal(0, &a).is_none());
    g.begin(0, a);
    g.inventory(&[a, idle(), idle()]);
    assert!(g.team[0].has(10));
    assert_eq!(g.team[0].energy, 94);
    let duration = g.team[0].busy;
    for _ in 0..duration {
        g.tick += 1;
        g.update_player(0, &idle());
    }
    assert_eq!(g.enemies[0].hp, 1000);
    assert_eq!(g.enemies[1].hp, 984);
    g.begin(0, Input { choose: None, ..a });
    for _ in 0..duration {
        g.tick += 1;
        g.update_player(0, &idle());
    }
    assert_eq!(g.enemies[1].hp, 964);
}

#[test]
fn grounded_drydock_keeps_a_fixed_flank_while_the_turret_tracks() {
    let mut g = arena();
    g.setup.boss = 3;
    let origin = V(1., -4.);
    g.spawn(35, origin, None, 1, 1000);
    g.enemies[0].hp = 530;
    g.enemies[0].face = V(1., 0.);
    for k in 0..900 {
        g.tick += 1;
        for (i, p) in g.team.iter_mut().enumerate() {
            p.pos = DIRS[(k / 83 + i) % 8] * 39.;
        }
        g.think();
        let e = &g.enemies[0];
        assert_eq!(e.pos, origin);
        assert_eq!(e.braced, Some(V(1., 0.)));
        assert!(e.destination.is_none());
        assert_ne!(e.pattern, Some(Pattern::Rush));
        if k == 170 {
            assert_ne!(e.face, e.braced.unwrap());
            assert_eq!(json!(e.public([true; 3]))["face"], json!(V(1., 0.)));
        }
    }
}

#[test]
fn smaller_barriers_preserve_armour_and_credit_the_pilot_who_supplied_it() {
    let mut g = arena();
    assert_eq!(g.team[1].reinforce(0, 45, 68), 45);
    assert_eq!(g.team[1].reinforce(2, 38, 55), 10);
    assert_eq!(g.team[1].reinforce(2, 10, 48), 0);
    assert_eq!(g.team[1].shield(), 55);
    g.tick = 5;
    g.update_player(1, &idle());
    assert_eq!(g.team[1].shield(), 55);
    g.tick = 6;
    g.update_player(1, &idle());
    assert_eq!(g.team[1].shield(), 54);
    let before = g.team[1].hp;
    g.hurt(1, 49, Some(&disk(1, 0)));
    assert_eq!(g.team[1].hp, before);
    assert_eq!(g.team[1].shield(), 5);
    assert_eq!(g.team[0].stats.ally_prevented, 44);
    assert_eq!(g.team[1].stats.prevented, 0);
    assert_eq!(g.team[2].stats.prevented, 5);
    assert_eq!(g.team[2].stats.ally_prevented, 5);
    g.hurt(1, 1000, None);
    assert_eq!(g.team[1].shield(), 0);
    assert_eq!(g.team[1].reinforce(2, 38, 55), 0);
    assert_eq!(g.team[2].stats.ally_prevented, 5);
}

#[test]
fn dodge_respects_existing_immunity_and_grants_the_whole_window() {
    for class in 0..6 {
        let mut g = arena();
        g.team[0].class = class;
        let window = if class == 1 { 13 } else { 10 };
        let start = g.team[0].hp;
        g.begin(0, pilot(Op::Dodge));
        for _ in 1..=window {
            g.tick += 1;
            g.update_player(0, &idle());
            g.hurt(0, 4, Some(&disk(1, 0)));
            assert_eq!(g.team[0].hp, start);
        }
        g.tick += 1;
        g.update_player(0, &idle());
        g.hurt(0, 4, Some(&disk(1, 0)));
        assert_eq!(g.team[0].hp, start - 4);
        g.team[1].invuln = 56;
        g.begin(1, pilot(Op::Dodge));
        assert_eq!(g.team[1].invuln, 56);
    }
}

#[test]
fn vanguard_guards_only_the_incoming_arc_and_counters_on_the_last_frame() {
    for coupler in [false, true] {
        let mut g = arena();
        if coupler {
            g.team[0].equip(8)
        }
        g.spawn(2, V(0., -6.), None, 1, 400);
        g.spawn(2, V(0., 6.), None, 1, 400);
        let front = g.enemies[0].id;
        let rear = g.enemies[1].id;
        g.begin(0, Input { target: Some(front), ..pilot(Op::Secondary) });
        let active = ability(0, 1).active;
        for _ in 0..active {
            g.tick += 1;
            g.update_player(0, &idle());
        }
        assert_eq!(g.team[0].guard, 1);
        g.hurt(1, 30, Some(&disk(rear, 0)));
        assert_eq!(g.team[1].stats.taken, 30);
        assert_eq!(g.team[0].counter, 0);
        g.hurt(1, 30, Some(&disk(front, 0)));
        assert_eq!(g.team[1].stats.taken, 37);
        assert_eq!(g.team[0].stats.ally_prevented, 23);
        g.tick += 1;
        g.update_player(0, &idle());
        assert_eq!(g.enemies[0].hp, 358);
        assert_eq!(g.enemies[1].hp, 400);
        assert_eq!(g.team[0].guard, 0);
    }
}

#[test]
fn discharge_and_class_tools_do_not_close_longer_openings() {
    for (class, op) in [(3, Op::Skill), (4, Op::Ultimate)] {
        let mut g = arena();
        g.team[0].class = class;
        g.spawn(32, V(0., -18.), None, 0, 1200);
        g.enemies[0].vulnerable = 170;
        g.begin(0, pilot(op));
        let cast = g.team[0].cast.unwrap();
        for _ in 0..cast.wind {
            g.tick += 1;
            g.update_player(0, &idle());
        }
        assert!(g.enemies[0].hp < 1200);
        assert_eq!(g.enemies[0].vulnerable, 170);
        assert_eq!(g.team[0].stats.openings, 1);
    }
}

#[test]
fn heavy_machine_finishes_its_return_pass_before_chasing_a_new_heading() {
    let mut g = arena();
    let origin = V(0., -20.);
    g.spawn(27, origin, None, 0, 3000);
    g.wind_up(0, Pattern::Sweep, 0);
    let return_end = g.hazards.last().unwrap().end;
    let face = g.enemies[0].face;
    let next = g.enemies[0].cooldown;
    g.enemies[0].vulnerable = 130;
    g.team[0].pos = V(29., -20.);
    while g.tick < return_end {
        g.tick += 1;
        g.think();
        let e = &g.enemies[0];
        assert_eq!(e.pos, origin);
        assert_eq!(e.face, face);
        assert_eq!(e.cooldown, next - g.tick);
        assert_eq!(e.vulnerable, 130 - g.tick);
    }
    g.tick += 1;
    g.think();
    assert_ne!(g.enemies[0].pos, origin);
    assert_eq!(g.enemies[0].face, V(1., 0.));
    while g.tick < next {
        g.tick += 1;
        g.think();
    }
    assert!(g.enemies[0].charge > 0);
    assert_eq!(g.enemies[0].timing[0], next);
}

#[test]
fn machine_returning_home_drops_unreleased_attacks() {
    let mut g = Game::new(setup(0));
    let site = g.sites.iter().find(|s| s.kind == SiteKind::Field).unwrap().id;
    let home = g.sites[site as usize].pos;
    g.enemies.clear();
    g.spawn(17, home, Some(site), 2, 500);
    g.enemies[0].aggro = true;
    g.enemies[0].phase = 2;
    g.team[0].pos = home + V(3., 0.);
    g.wind_up(0, Pattern::Rush, 0);
    assert!(!g.hazards.is_empty());
    for p in &mut g.team {
        p.pos = home + V(52., 0.)
    }
    g.think();
    assert!(g.hazards.is_empty());
    assert_eq!(g.enemies[0].phase, 1);
    assert_eq!(g.enemies[0].charge, 0);
    assert_eq!(g.enemies[0].locked, 0);
    assert!(!g.enemies[0].aggro);
}

#[test]
fn every_field_has_one_salvage_tool_and_local_escorts() {
    let mut g = Game::new(setup(56));
    let fields: Vec<_> = g.sites.iter().filter(|s| s.kind == SiteKind::Field).cloned().collect();
    assert_eq!(fields.len(), 8);
    for s in &fields {
        let region = region(s.pos) as u8;
        let item = 12 + region;
        assert_eq!(s.salvage, Some(item));
        let guards: Vec<_> = g.enemies.iter().filter(|e| e.site == Some(s.id)).map(|e| e.kind).collect();
        assert_eq!(guards.len(), 2);
        assert!(guards.contains(&s.installation.unwrap()));
        assert!(matches!(guards[0],16..=19|FIRST_PLANT..=LAST_PLANT));
        assert_eq!(guards[1] / 3, region);
        for (p, d) in g.team.iter_mut().zip([3., 17., 1.]) {
            p.pos = s.pos + V(0., d);
            p.offer = None;
        }
        g.team[2].gear = vec![item];
        g.clear(s.id);
        assert_eq!(g.team[0].offer.unwrap()[1], item);
        assert!(g.team[1..].iter().all(|p| !p.offer.unwrap().contains(&item)));
    }
    let mut g = Game::new(setup(56));
    g.enter(Stage::Day2);
    for field in fields {
        assert_eq!(g.enemies.iter().filter(|e| e.site == Some(field.id)).count(), 3);
    }
}

#[test]
fn user_selected_sockets_are_checked_and_never_replace_an_unseen_item() {
    let mut g = arena();
    let choice = Input { choose: Some(1), socket: Some(2), ..idle() };
    g.team[0].offer = Some([11, 13]);
    assert_eq!(g.illegal(0, &choice), Some("empty_sockets"));
    assert!(!Input { socket: Some(3), ..choice }.valid());
    assert!(!Input { choose: Some(2), ..choice }.valid());
    assert!(!Input { choose: None, ..choice }.valid());
    g.team[0].gear = vec![1, 13, 2];
    assert_eq!(g.illegal(0, &choice), Some("already_installed"));
    g.team[0].gear = vec![1, 4, 2];
    assert_eq!(g.illegal(0, &choice), None);
    g.inventory(&[choice, idle(), idle()]);
    assert_eq!(g.team[0].gear, vec![1, 4, 13]);
    assert_eq!(g.team[0].gear_cursor, 0);
}

#[test]
fn kit_manifold_can_repair_others_with_an_intact_owner() {
    let mut g = arena();
    let a = pilot(Op::Repair);
    g.team[1].hp -= 60;
    g.team[2].hp -= 60;
    g.team[2].pos = V(20., 0.);
    assert_eq!(g.illegal(0, &a), Some("no_repair"));
    g.team[0].equip(13);
    assert_eq!(g.illegal(0, &a), None);
    g.begin(0, a);
    let wind = g.team[0].cast.unwrap().wind;
    g.team[0].gear.clear();
    for _ in 0..wind {
        g.tick += 1;
        g.update_player(0, &idle());
    }
    let amount = g.team[0].max_hp * 45 / 100 * 2 / 5;
    assert_eq!(g.team[0].stats.ally_repairs, amount as u32);
    assert_eq!(g.team[0].stats.activations, 1);
    assert_eq!(g.team[0].kits, 2);
    assert_eq!(g.team[1].hp, g.team[1].max_hp - 60 + amount);
    assert_eq!(g.team[2].hp, g.team[2].max_hp - 60);
}

#[test]
fn escort_shunt_requires_a_timed_evade_and_cannot_repeat_during_one_dodge() {
    let mut g = arena();
    g.team[0].equip(15);
    g.team[0].invuln = 39;
    g.hurt(0, 20, Some(&disk(3, 0)));
    assert_eq!(g.team[1].shield(), 0);
    g.team[0].invuln = 0;
    g.begin(0, pilot(Op::Dodge));
    for id in [7, 8, 9] {
        g.hurt(0, 45, Some(&disk(id, 1)));
    }
    assert_eq!(g.team[0].shield(), 0);
    assert_eq!(g.team[1].shield(), 16);
    assert_eq!(g.team[2].shield(), 0);
    assert_eq!(g.team[0].stats.activations, 1);
}

#[test]
fn sight_benefits_divided_attention_and_flywheel_benefits_rear_attacks() {
    for slot in 0..2 {
        let mut g = arena();
        g.team[1].equip(12);
        g.spawn(3, V(3., -22.), None, 0, 550);
        g.enemies[0].focus = slot;
        g.begin(1, pilot(Op::Primary));
        let wind = g.team[1].cast.unwrap().wind;
        for _ in 0..wind {
            g.tick += 1;
            g.update_player(1, &idle());
        }
        assert!(g.enemies[0].hp < 550);
        assert_eq!(g.enemies[0].mark, if slot == 1 { 0 } else { 60 });
    }
    let press = |front: f32, flywheel: bool| {
        let mut g = arena();
        g.team[0].class = 1;
        if flywheel {
            g.team[0].equip(14);
        }
        g.spawn(32, V(0., -13.), None, 0, 1200);
        g.enemies[0].face = V(0., front);
        g.begin(0, pilot(Op::Secondary));
        let wind = g.team[0].cast.unwrap().wind;
        for _ in 0..wind {
            g.tick += 1;
            g.update_player(0, &idle());
        }
        g.enemies[0].max_stability - g.enemies[0].stability
    };
    assert_eq!(press(1., true), press(1., false));
    assert_eq!(press(-1., true), press(-1., false) + 28);
}

#[test]
fn render_forecast_matches_a_single_unopposed_command_for_every_class() {
    use crate::preview::PreviewRequest;
    for class in 0..6 {
        for op in [
            Op::Idle,
            Op::Primary,
            Op::Secondary,
            Op::Skill,
            Op::Ultimate,
            Op::Dodge,
            Op::Jump,
            Op::Repair,
        ] {
            let mut g = arena();
            g.team[0] = Player::new(0, class);
            let p = &mut g.team[0];
            p.pos = V::ZERO;
            p.base = 0.;
            p.hp -= 60;
            p.equip(8);
            p.equip(10);
            g.spawn(32, V(13., 20.), None, 1, 1400);
            let e = &g.enemies[0];
            let cmd = Input { dir: V(0.6, -0.8), sprint: true, op, target: Some(e.id), ..idle() };
            assert!(g.illegal(0, &cmd).is_none());
            let frame = json!({"actor":g.team[0].public(),"arena":true,"tick":0,"enemies":[e.public([true;3])],"action":cmd});
            let preview = serde_json::from_value::<PreviewRequest>(frame).unwrap().project().unwrap();
            g.begin(0, cmd);
            for (step, pose) in preview.iter().enumerate() {
                if step > 0 {
                    let old = g.team.each_ref().map(|p| p.pos);
                    g.tick += 1;
                    g.update_player(0, &cmd);
                    g.update_elevation(old);
                }
                let p = &g.team[0];
                assert_eq!(p.pos, pose.pos);
                assert_eq!(p.height(), pose.height);
                assert_eq!(p.face, pose.face);
                assert_eq!(p.guard, pose.guard);
                assert_eq!(json!(p.cast), json!(pose.cast));
            }
        }
    }
}

#[test]
fn spillway_lock_supports_leave_the_eight_channels_and_junction_clear() {
    let mut supports = 0;
    for (kind, x, z, r, _) in &geo().landmarks {
        if kind != "abutment" {
            continue;
        }
        supports += 1;
        let p = V(*x, *z);
        assert!(blocked(p, 0.72));
        assert!(occluded(p - V(*r + 0.9, 0.), p + V(*r + 0.9, 0.)));
        assert!(surface(p).abs() < 0.15, "support base at {p:?}");
    }
    assert_eq!(supports, 32);
    for &v in &geo().bridges {
        for n in -30i32..=30 {
            for k in -3..=3 {
                for p in [V(n as f32, v + k as f32), V(v + k as f32, n as f32)] {
                    assert_eq!(spillway(p), v == 0. && n.abs() > 8, "water at {p:?}");
                    assert!(!blocked(p, 0.72), "obstacle across route at {p:?}");
                }
            }
        }
    }
}

#[test]
fn cable_loads_are_public_stop_at_the_dock_and_affect_only_this_night() {
    for profile in [Profile::Agent, Profile::Compact, Profile::Local] {
        for stage in [Stage::Day1, Stage::Day2] {
            let mut g = Game::new(Setup { profile, ..setup(21) });
            g.enter(stage);
            g.enemies.clear();
            for p in &mut g.team {
                p.pos = V::ZERO;
            }
            let mut ids = BTreeSet::new();
            for t in g.limit - 80 * HZ..g.limit {
                g.tick = t;
                g.haul();
                for e in &g.enemies {
                    assert!(g.detected(e) && matches!(e.kind, TENDER | SCREEN));
                    if ids.insert(e.id) {
                        let public = json!(g.frame());
                        assert!(public["enemies"]
                            .as_array()
                            .unwrap()
                            .iter()
                            .any(|q| q["id"] == e.id && q["tow"][0] == g.tick));
                    }
                    let [release, dock] = e.tow.unwrap();
                    assert!(release <= t && t < dock);
                    assert!(e.pos.dist(g.center) < 42. && !blocked(e.pos, e.radius));
                }
            }
            assert_eq!(g.docked, 2);
            assert_eq!(ids.len(), 2);
            assert!(g.enemies.is_empty());
            g.tick = g.limit;
            g.clean();
            assert!(matches!(g.stage, Stage::Night1 | Stage::Night2));
            assert_eq!(g.enemies[0].support, 18 * HZ);
            g.enter(if stage == Stage::Day1 { Stage::Day2 } else { Stage::Prepare });
            assert_eq!(g.storm().docked, 0);
        }
    }
    let mut f = Game::new(Setup { profile: Profile::Fixture, ..setup(6) });
    for _ in 0..f.limit {
        f.tick += 1;
        f.haul();
    }
    assert_eq!(f.docked, 0);
}

#[test]
fn intercepts_reward_local_hulls_without_granting_score_or_last_tick_dock() {
    let mut g = Game::new(setup(24));
    g.enemies.clear();
    let score = g.score();
    for (duration, kind) in [(73, TENDER), (41, SCREEN)] {
        g.tick = g.limit - duration * HZ;
        g.haul();
        let e = &mut g.enemies[0];
        assert_eq!(e.kind, kind);
        g.tick = e.tow.unwrap()[1];
        e.hp = 0;
        let pos = e.pos;
        for (i, p) in g.team.iter_mut().enumerate() {
            p.pos = pos + V([5., 2., 25.][i], 0.);
            p.hp = p.max_hp - 38;
            p.kits = if i == 0 { 1 } else { 2 };
        }
        g.haul();
        g.clean();
        assert_eq!(g.docked, 0);
        assert_eq!(g.score(), score);
        assert!(g.enemies.is_empty());
        if kind == TENDER {
            assert_eq!(g.team.each_ref().map(|p| p.kits), [2, 2, 2]);
            assert_eq!(g.team.each_ref().map(|p| p.max_hp - p.hp), [6, 6, 38]);
        } else {
            assert_eq!(g.team.each_ref().map(|p| p.shield()), [24, 24, 0]);
        }
    }
}

#[test]
fn final_transitions_use_the_released_part_footprints_and_real_contact_ticks() {
    let patterns = [
        Pattern::Jettison,
        Pattern::Link,
        Pattern::Inversion,
        Pattern::Keel,
        Pattern::Vortex,
        Pattern::Fracture,
    ];
    let counts = [12, 3, 2, 2, 4, 5];
    for (boss, pattern) in patterns.into_iter().enumerate() {
        let mut g = arena();
        g.setup.boss = boss as u8;
        g.tick = 500;
        g.spawn(FINAL + boss as u8, V::ZERO, None, 1, 1000);
        g.enemies[0].hp = 530;
        g.think();
        assert_eq!(g.hazards.len(), counts[boss]);
        for h in &g.hazards {
            assert_eq!(h.pattern, pattern);
            assert_eq!(h.start, g.tick);
            assert!(h.impact >= g.tick + 30 && h.end <= g.tick + 183);
            let aim = match h.shape {
                Shape::Line => (h.a + h.b) * 0.5,
                Shape::Ring => h.a + V((h.radius + h.inner) * 0.5, 0.),
                _ => h.a,
            };
            assert!(!h.active_at(aim, h.impact - 1));
            assert!(h.active_at(aim, h.impact));
            assert!(!h.active_at(aim, h.end + 1));
        }
        match boss {
            0 => {
                assert!(g.hazards.iter().all(|h| !h.covers(V(0., 17.))), "escape lane missing");
                assert!(g.hazards.iter().any(|h| h.covers(V(0., -17.))));
            }
            1 => {
                for m in g.enemies.iter().skip(1) {
                    let h = g.hazards.iter().find(|h| h.source == m.id).unwrap();
                    assert_eq!(h.a, m.pos.cm());
                    assert_eq!(h.impact, g.tick + m.charge);
                }
            }
            2 => {
                assert_eq!(g.hazards[0].shape, Shape::Ring);
                assert_eq!(g.hazards[1].shape, Shape::Low);
            }
            3 => assert!(g.hazards[0].covers(V(19., 6.))),
            4 => assert!(g.hazards[1].pull > 7. && g.hazards[3].shape == Shape::Pool),
            5 => {
                assert!(g.hazards[..4].iter().all(|h| !h.covers(V(0., 13.))));
                assert_eq!(g.enemies.iter().filter(|m| m.kind == 43).count(), 2);
            }
            _ => unreachable!(),
        }
    }
}

#[test]
fn no_salvage_for_dreadnought_batteries_crushed_by_the_keel() {
    let mut g = arena();
    g.setup.boss = 3;
    g.tick = 450;
    g.spawn(35, V::ZERO, None, 1, 1000);
    g.spawn(41, V(21., -5.), None, 0, 1000);
    g.spawn(42, V(-21., -5.), None, 2, 1000);
    g.enemies[0].hp = 530;
    for p in &mut g.team {
        p.pos = V(-1., 46.);
    }
    g.think();
    let charge = g.enemies[1].charge;
    assert_eq!(charge, 54);
    let first = g.enemies[1].id;
    let second = g.enemies[2].id;
    assert_eq!(g.hazards.iter().filter(|h| h.pattern == Pattern::Capacitor).count(), 4);
    assert!(g.hazards.iter().any(|h| h.source == first && h.impact == g.tick + charge));
    // Disable one emplacement during the descent.
    g.enemies[1].hp = 0;
    g.clean();
    assert_eq!(g.supplies.len(), 1);
    assert!(g.hazards.iter().all(|h| h.source != first));
    let mut discharged = false;
    for _ in 0..69 {
        g.tick += 1;
        g.think();
        g.impacts();
        if g.events.iter().any(|e| e["kind"] == "impact" && e["source"] == second) {
            discharged = true;
        }
        g.clean();
    }
    assert!(discharged);
    assert_eq!(g.enemies.len(), 1);
    assert_eq!(g.supplies.len(), 1);
    assert_eq!(g.enemies[0].max_stability - g.enemies[0].stability, 125);
    assert!(g.events.iter().any(|e| e["kind"] == "wreck" && e["id"] == second));
    assert!(!g.events.iter().any(|e| e["kind"] == "destroy" && e["id"] == second));
}

#[test]
fn working_satellites_own_their_links_and_can_be_interrupted_independently() {
    let mut g = arena();
    g.setup.boss = 1;
    g.tick = 150;
    g.spawn(33, V::ZERO, None, 2, 1000);
    g.enemies[0].hp = 530;
    g.think();
    g.hazards.clear();
    g.enemies[0].change = 0;
    g.enemies[2].break_left = 41;
    g.secondary_pressure();
    assert_eq!(g.hazards.len(), 2);
    assert!(g.hazards.iter().all(|h| h.source != g.enemies[2].id && h.source != g.enemies[0].id));
    let removed = g.enemies[1].id;
    g.enemies[1].hp = 0;
    g.clean();
    assert_eq!(g.hazards.len(), 1);
    assert_ne!(g.hazards[0].source, removed);
}

#[test]
fn overlap_records_the_warning_that_actually_connected() {
    let mut g = arena();
    g.team[0].pos = V(-12., 0.);
    g.team[2].pos = V(17., 0.);
    g.team[1].hp = 9;
    g.team[1].reinforce(0, 24, 68);
    g.tick = 20;
    let mut miss = disk(716, 1);
    miss.id = 111;
    miss.a = V(11., 19.);
    let mut hit = disk(716, 0);
    hit.pattern = Pattern::Barrage;
    hit.id = 112;
    g.hazards.extend([miss, hit]);
    g.impacts();
    let outcomes = g.events.iter().filter(|e| e["hazard"] != serde_json::Value::Null).collect::<Vec<_>>();
    assert_eq!(
        outcomes.iter().filter_map(|e| e["kind"].as_str()).collect::<Vec<_>>(),
        ["absorb", "down", "damage"]
    );
    for e in outcomes {
        assert_eq!(e["hazard"], 112);
        assert_eq!(e["source"], 716);
        assert_eq!(e["pattern"], "barrage");
        assert_eq!(e["shape"], "disk");
        assert_eq!(e["impact"], 20);
        assert_eq!(e["start"], 0);
    }
    let down = g.timeline.iter().find(|e| e["kind"] == "down").unwrap();
    assert_eq!(down["hazard"], 112);
    g.hurt(0, 3, None);
    let storm = g.events.last().unwrap();
    assert_eq!(storm["storm"], true);
    assert_eq!(storm["source"], 0);
    assert!(storm.get("hazard").is_none());
}

#[test]
fn jumping_the_first_tick_does_not_cancel_a_late_landing() {
    let mut g = arena();
    let mut low = disk(7, 1);
    low.shape = Shape::Low;
    low.impact = 19;
    low.end = 24;
    g.hazards.push(low);
    g.begin(0, pilot(Op::Jump));
    let start = g.team[0].hp;
    for t in 1..=24 {
        g.tick = t;
        g.update_player(0, &idle());
        g.impacts();
        if t == 19 {
            assert_eq!(g.team[0].hp, start);
        }
    }
    let by_pilot = |kind: &str| {
        g.events
            .iter()
            .find(|e| e["kind"] == kind && e["agent"] == 0)
            .map(|e| (e["tick"].as_u64().unwrap(), e["hazard"].as_u64().unwrap()))
    };
    assert_eq!(by_pilot("airborne"), Some((19, 42)));
    assert_eq!(by_pilot("damage"), Some((21, 42)));
}

#[test]
fn satellites_fire_and_detach_over_the_reported_footprints() {
    for tick in [1, 17, 119, 414, 960, 17141, 54007] {
        let mut g = arena();
        g.setup.boss = 1;
        g.tick = tick;
        let p = V(19.12, -12.05);
        g.spawn(33, p, None, 1, 1000);
        let ports = crate::enemies::orbit(p, tick);
        assert_eq!(ports, crate::enemies::orbit(p, tick + 960));
        let radio = serde_json::to_value(g.frame()).unwrap();
        assert_eq!(radio["enemies"][0]["orbit"], json!(ports.map(V::cm)));
        g.wind_up(0, Pattern::Satellite, 1);
        for (i, port) in ports.iter().enumerate() {
            assert_eq!(g.hazards[i].a, port.cm());
            assert!(port.len() < 47.);
        }
        g.enemies[0].hp = 529;
        g.think();
        assert_eq!(g.enemies[0].phase, 2);
        for (i, port) in ports.iter().enumerate() {
            let node = &g.enemies[i + 1];
            assert_eq!(node.pos.cm(), port.cm());
            assert_eq!(g.hazards[i].a, port.cm());
            assert_eq!(g.hazards[i].source, node.id);
        }
    }
}

#[test]
fn a_directional_shield_stops_direct_beams_for_the_entire_lane() {
    for seat in [0, 1, 2] {
        let mut g = arena();
        let next = (seat + 1) % 3;
        let exposed = (seat + 2) % 3;
        let point = V(0., -12.);
        g.spawn(33, point, None, 1, 900);
        g.team[seat].pos = V(1.3, 0.);
        g.team[seat].face = V(0., -1.);
        g.team[seat].class = 0;
        g.team[seat].guard = 1;
        g.team[seat].hp = 1;
        g.team[next].pos = V(0., 23.);
        g.team[next].equip(1);
        g.team[exposed].pos = V(0., -8.);
        g.wind_up(0, Pattern::Beam, next);
        let h = g.hazards[0];
        g.tick = h.impact;
        g.impacts();
        let screen = g.hazards[0].screen.unwrap();
        assert_eq!(screen, (seat, V::ZERO));
        assert_eq!(g.team[seat].hp, 0);
        assert_eq!(g.team[next].stats.taken, 0);
        assert_eq!(g.team[exposed].stats.taken, h.damage as u32);
        assert_eq!(g.team[seat].stats.ally_prevented, h.damage as u32);
        assert!(g.events.iter().any(|e| e["kind"] == "block"
            && e["to"] == next
            && e["intercept"] == true
            && e["hazard"] == h.id));
    }
}

#[test]
fn the_shield_must_meet_the_ray_and_face_the_emitter() {
    let mut g = arena();
    g.spawn(33, V(0., -12.), None, 1, 900);
    g.team[1].pos = V(0., 24.);
    g.wind_up(0, Pattern::Beam, 1);
    let h = g.hazards[0];
    assert!(h.beam);
    g.team[0].guard = 12;
    for (x, z, face, matches) in [
        (2.3, 0., V(0., -1.), true),
        (2.6, 0., V(0., -1.), false),
        (0., 0., V(0., 1.), false),
        (0., 0., V(-1., 0.), false),
        (0., -13., V(0., -1.), false),
        (0., 50., V(0., -1.), false),
    ] {
        g.team[0].pos = V(x, z);
        g.team[0].face = face;
        assert_eq!(h.trace_shield(&g.team).is_some(), matches);
    }
    g.team[0].pos = V(0., -5.);
    for pattern in [Pattern::Rush, Pattern::Crush, Pattern::Hammer, Pattern::Wake, Pattern::Barrage] {
        g.hazards.clear();
        g.wind_up(0, pattern, 1);
        assert!(g.hazards.iter().all(|h| h.trace_shield(&g.team).is_none()));
    }
}

#[test]
fn aim_follows_until_lock_then_stays_at_absolute_timing() {
    for (id, pattern, lead) in [(32, Pattern::Bore, 19), (33, Pattern::Triangulate, 18)] {
        let mut g = arena();
        let p = V(-17., -6.);
        g.spawn(id, p, None, 1, 5000);
        g.team[0].pos = V(12., 9.);
        g.tick = 400;
        g.wind_up(0, pattern, 0);
        let first = g.hazards[0];
        let lock = first.impact - lead;
        assert_eq!(first.guide, Some((0, lock)));
        let goal = V(-11., -26.);
        assert!(!first.covers(goal));
        g.team[0].pos = goal;
        g.tick = lock;
        g.impacts();
        let locked = g.hazards[0];
        assert_ne!(first.b, locked.b);
        assert!(locked.covers(goal));
        assert!((locked.b.len() - 52.).abs() < 0.02);
        g.team[0].pos = V(27., -26.);
        g.tick = lock + 1;
        g.impacts();
        assert_eq!(g.hazards[0].b, locked.b);
        assert!(!g.hazards[0].covers(g.team[0].pos));
        if id == 32 {
            assert_eq!(g.enemies[0].face, (locked.b - locked.a).unit().cm());
        } else {
            for h in &g.hazards[1..] {
                assert_eq!(h.guide, Some((0, h.impact - 18)));
                assert!(h.covers(g.team[0].pos));
            }
        }
    }
}

#[test]
fn a_screened_bore_does_not_displace_the_second_pilot() {
    let mut g = arena();
    g.spawn(32, V(0., -25.), None, 1, 900);
    g.team[0].guard = 24;
    g.team[0].face = V(0., -1.);
    let site = V(0., 19.);
    g.team[1].pos = site;
    g.wind_up(0, Pattern::Bore, 1);
    g.tick = g.hazards[0].impact;
    g.impacts();
    assert_eq!(g.team[1].pos, site);
    assert_eq!(g.team[1].stats.taken, 0);
    assert!(g.team[0].stats.ally_prevented >= 60);
}

#[test]
fn winch_weights_follow_arcs_without_tunnelling_or_repeated_strikes() {
    for phase in 1..=2 {
        let mut g = arena();
        g.spawn(36, V(-2., -8.), None, 0, 1000);
        g.enemies[0].phase = phase;
        g.wind_up(0, Pattern::Winch, 1);
        let h = g.hazards[0];
        let [from, to] = h.sweep.unwrap();
        assert_eq!(g.hazards.iter().filter(|x| x.sweep.is_some()).count(), phase as usize + 1);
        assert_eq!(h.swept_tip(0), from);
        assert!(h.swept_tip(h.end).dist(to) < 0.02);
        assert!(!h.active_at(to, h.impact));
        assert!(h.active_at(to, h.end));
        g.hazards.truncate(1);
        let middle = h.swept_tip((h.impact + h.end) / 2);
        g.team[0].pos = middle;
        for tick in h.impact..=h.end {
            let tip = h.swept_tip(tick);
            assert!(tip.dist(h.swept_tip(tick - 1)) < h.radius);
            assert!((tip.dist(h.a) - h.a.dist(from)).abs() < 0.015);
            g.tick = tick;
            g.impacts();
            assert_eq!(g.hazards[0].b, tip);
        }
        assert_eq!(g.team[0].stats.taken, h.damage as u32);
        assert!(!h.survives_shutdown(h.source, h.impact));
    }
}

#[test]
fn broadside_loses_exactly_the_outlets_on_a_severed_feed() {
    let mut g = arena();
    g.spawn(35, V(0., -8.), None, 1, 1000);
    g.spawn(41, V(12., -11.), None, 2, 300);
    g.spawn(42, V(-12., -11.), None, 2, 300);
    let (left, right) = (g.enemies[1].id, g.enemies[2].id);
    g.tick = 90;
    g.wind_up(0, Pattern::Broadside, 0);
    let timing = g.enemies[0].timing;
    assert_eq!(g.hazards.len(), 3);
    for (j, h) in g.hazards.iter().enumerate() {
        assert_eq!(h.feed, [Some(left), None, Some(right)][j]);
        assert_eq!(h.port, Some(j as u8));
        assert_eq!(h.impact, timing[1] + [6, 0, 12][j]);
        assert!(h.beam && h.a.len().is_finite() && h.b.len().is_finite());
        assert!(h.survives_shutdown(g.enemies[0].id, h.impact));
        if let Some(id) = h.feed {
            assert!(!h.survives_shutdown(id, h.impact - 1));
        }
    }
    g.enemies[1].hp = 0;
    g.clean();
    assert_eq!(g.hazards.iter().map(|h| h.feed).collect::<Vec<_>>(), [None, Some(right)]);
    g.hazards.clear();
    g.enemies.iter_mut().find(|e| e.id == right).unwrap().break_left = 8;
    g.wind_up(0, Pattern::Broadside, 0);
    assert_eq!(g.hazards.len(), 1);
    assert_eq!(g.hazards[0].port, Some(1));
    assert!(g.hazards[0].feed.is_none());
}

#[test]
fn grounded_batteries_are_fixed_to_the_wreck_whichever_side_fires_first() {
    let mut g = arena();
    g.spawn(35, V::ZERO, None, 1, 1000);
    g.enemies[0].phase = 2;
    g.enemies[0].braced = Some(V(0., 1.));
    g.team[0].pos = V(0., 23.);
    g.team[1].pos = V(0., -29.);
    g.wind_up(0, Pattern::Broadside, 0);
    let lanes = std::mem::take(&mut g.hazards);
    g.wind_up(0, Pattern::Broadside, 1);
    assert_eq!(lanes.len(), 6);
    assert_eq!(g.hazards.len(), 6);
    for (j, h) in lanes.iter().enumerate() {
        let other = g.hazards.iter().find(|q| q.port == h.port).unwrap();
        assert!(h.feed.is_none() && h.beam);
        assert_eq!(h.port, Some(j as u8));
        assert_eq!((h.a, h.b), (other.a, other.b));
        assert_eq!(h.impact.abs_diff(other.impact), 25);
        assert!(((h.b - h.a).len() - 67.).abs() < 0.03);
    }
}

#[test]
fn refraction_intersects_each_radius_at_the_announced_time_in_both_directions() {
    for phase in 1..=2 {
        let mut g = arena();
        g.spawn(34, V::ZERO, None, 2, 10000);
        g.enemies[0].phase = phase;
        g.tick = 100;
        g.wind_up(0, Pattern::Refraction, 0);
        let h = g.hazards[0];
        assert_eq!(h.crest(h.impact), Some(if phase == 1 { 0. } else { 72. }));
        assert_eq!(h.crest(h.end), Some(if phase == 1 { 72. } else { 0. }));
        for radius in 0..720 {
            let p = V(radius as f32 * 0.1, 0.);
            let dates = (h.start..=h.end + 1).filter(|&tick| h.active_at(p, tick)).collect::<Vec<_>>();
            assert!(dates.len() >= 2 && dates.len() <= 5);
            assert!(dates.windows(2).all(|w| w[1] == w[0] + 1));
            assert!(h.covers(p));
            for date in dates {
                assert!((h.crest(date).unwrap() - p.len()).abs() <= h.inner);
            }
        }
    }
}

#[test]
fn a_breach_returns_one_wave_against_the_team_without_recursive_echoes() {
    for phase in 1..=2 {
        let mut g = arena();
        g.spawn(34, V::ZERO, None, 2, 10000);
        g.enemies[0].phase = phase;
        g.wind_up(0, Pattern::Refraction, 0);
        let h = g.hazards[0];
        for (i, p) in g.team.iter_mut().enumerate() {
            p.pos = V(9. + i as f32 * 16., 0.);
        }
        for tick in h.impact..=h.end {
            g.tick = tick;
            g.impacts();
        }
        assert_eq!(g.hazards.len(), 2);
        let echo = g.hazards[1];
        let [a, b] = h.front.unwrap();
        assert_eq!(echo.front, Some([b, a]));
        assert_eq!(echo.echo, Some(h.id));
        assert!(echo.impact >= h.end + 18);
        assert!(!echo.survives_shutdown(h.source, echo.impact - 1));
        assert_eq!(g.enemies[0].vulnerable, 0);
        for tick in h.end + 1..=echo.end + 1 {
            g.tick = tick;
            g.impacts();
        }
        assert!(g.hazards.is_empty());
        for p in &g.team {
            assert_eq!(p.stats.taken, (h.damage + echo.damage) as u32);
        }
        assert_eq!(g.events.iter().filter(|v| v["kind"] == "echo").count(), 1);
        assert!(g.events.iter().all(|v| v["kind"] != "overload"));
    }
}

#[test]
fn a_ward_covering_the_last_grounded_member_denies_the_rebound() {
    for residual in 0..=1 {
        let mut g = arena();
        g.spawn(34, V::ZERO, None, 2, 10000);
        let old = g.enemies[0].stability;
        g.wind_up(0, Pattern::Refraction, 0);
        let h = g.hazards[0];
        g.team[0].invuln = 60;
        g.team[1].lift = 1.;
        g.team[2].pos = V(25., 0.);
        g.team[2].reinforce(0, h.damage - residual, 60);
        for tick in h.impact..=h.end {
            g.tick = tick;
            g.impacts();
        }
        assert_eq!(g.hazards.len(), 1 + residual as usize);
        assert_eq!(g.team[0].stats.ally_prevented, (h.damage - residual) as u32);
        assert_eq!(g.team[2].stats.taken, residual as u32);
        assert_eq!(g.enemies[0].vulnerable > 0, residual == 0);
        assert_eq!(g.enemies[0].stability < old, residual == 0);
        assert_eq!(g.events.iter().any(|v| v["kind"] == "overload"), residual == 0);
    }
}

fn planted(phase: u8) -> Game {
    let mut g = arena();
    g.setup.boss = 5;
    g.spawn(37, V(-22., 0.), None, 0, 12000);
    g.enemies[0].phase = phase;
    if phase == 2 {
        g.enemies[0].rolled = Some(0.);
    }
    g.team[0].pos = V(6., 0.);
    g.team[1].pos = V(11., 4.);
    g.team[2].pos = V(10., -6.);
    g.wind_up(0, Pattern::Tension, 0);
    g
}

#[test]
fn clamps_only_catch_grounded_chassis_and_use_the_same_drive_in_preview() {
    let mut g = planted(1);
    let h = g.hazards[0];
    let release = g.enemies[0].timing[1];
    let key = h.feed.unwrap();
    assert_eq!(g.enemies[1].id, key);
    assert!(g.hazards.iter().all(|q| q.feed == h.feed));
    g.tick = h.impact;
    g.team[1].lift = 2.1;
    g.team[2].invuln = 4;
    g.impacts();
    assert_eq!(g.team[0].tether, Some((key, h.a, 5.5, release)));
    assert!(g.team[1].tether.is_none() && g.team[2].tether.is_none());
    let order = Input { dir: V(-1., 0.), sprint: true, ..idle() };
    g.team[0].pos = h.a + V(-5.5, 0.);
    let f = json!(g.frame());
    let request: preview::PreviewRequest = serde_json::from_value(json!({
        "actor":f["team"][0],"tick":g.tick,"arena":true,"action":order,"rail":null,"enemies":f["enemies"]
    }))
    .unwrap();
    let forecast = request.project().unwrap();
    for predicted in &forecast[1..] {
        g.tick += 1;
        g.update_player(0, &order);
        assert!(g.team[0].pos.dist(predicted.pos) < 0.01);
        assert!(g.team[0].pos.dist(h.a) <= 5.51);
    }
    g.tick = release;
    g.update_player(0, &order);
    g.capstan();
    assert!(g.team[0].tether.is_none());
    assert!(g.team[0].pos.dist(h.a) > 5.73);
}

#[test]
fn last_tick_severing_prevents_the_lunge_and_detaches_every_cable() {
    for phase in 1..=2 {
        for mode in 0..if phase == 1 { 4 } else { 3 } {
            let mut g = planted(phase);
            let hp = g.enemies[0].hp;
            g.tick = g.hazards[0].impact;
            g.impacts();
            assert!(g.team.iter().all(|p| p.tether.is_some()));
            let old = g.enemies[0].pos;
            let release = g.enemies[0].timing[1];
            g.tick = release;
            g.enemies[0].charge = 1;
            match mode {
                0 => g.enemies[1].hp = 0,
                1 => g.enemies[1].break_left = 3,
                2 => g.enemies[0].break_left = 13,
                _ => g.enemies[0].hp = hp / 2,
            }
            g.think();
            g.impacts();
            g.clean();
            assert!(g.hazards.iter().all(|h| h.pattern != Pattern::Tension));
            assert!(g.enemies.iter().all(|e| e.kind != CLAMP));
            assert!(g.team.iter().all(|p| p.tether.is_none()));
            assert_eq!(g.enemies[0].pos, old);
            assert!(g.enemies[0].destination.is_none());
            assert!(g.supplies.is_empty() && g.xp == 0);
            let reason = if mode <= 1 { "sever" } else { "detach" };
            assert!(g.events.iter().any(|v| v["kind"] == reason));
            if mode <= 1 {
                assert!(g.enemies[0].vulnerable > 60);
            }
        }
    }
}

#[test]
fn released_vault_rolls_through_its_own_warning_and_stops_at_the_post() {
    for phase in 1..=2 {
        let mut g = planted(phase);
        let lane = g.hazards[1];
        let origin = g.enemies[0].pos;
        for t in 1..=lane.end {
            g.tick = t;
            g.think();
            g.impacts();
            if t == lane.impact {
                assert!(g.enemies.iter().all(|e| e.kind != CLAMP));
                assert!(g.hazards.iter().all(|h| h.feed.is_none()));
                assert!(g.team.iter().all(|p| p.tether.is_none()));
            }
            if t >= lane.impact {
                if phase == 2 {
                    assert!(lane.active_at(g.enemies[0].pos, t));
                } else {
                    assert_eq!(g.enemies[0].pos, origin);
                }
            }
        }
        if phase == 2 {
            assert!(g.enemies[0].pos.dist(lane.b) < 0.01);
        }
        let frames = g.events.iter().filter(|v| v["kind"] == "reel").collect::<Vec<_>>();
        assert_eq!(frames.len(), 1);
        assert_eq!(frames[0]["crew"], json!([true, true, true]));
    }
}

#[test]
fn the_archive_cannot_drive_a_clamp_into_the_ascent_plates_or_another_motor() {
    let mut g = arena();
    g.spawn(37, V::ZERO, None, 0, 12000);
    let occupied = [V(12.71, -12.71), V(0., 18.)];
    for origin in [V::ZERO, V(0., -39.), V(32., -23.), V(38., 14.), V(0., 42.)] {
        for phase in 1..=2 {
            if phase == 1 && origin != V::ZERO {
                continue;
            }
            let mut base = g.clone();
            base.enemies[0].pos = origin;
            base.enemies[0].phase = phase;
            base.enemies[0].radius = Design::for_kind(37, phase).radius;
            if phase == 2 {
                for p in occupied {
                    base.spawn(43, p, None, 0, 1000);
                }
            }
            for i in 0..64 {
                let k = i as f32 * std::f32::consts::TAU / 64.;
                for radius in [10., 15., 18., 29., 40., 51.] {
                    let mut row = base.clone();
                    row.team[0].pos = V(k.sin(), k.cos()) * radius;
                    row.wind_up(0, Pattern::Tension, 0);
                    let p = row.hazards[0].a;
                    assert!(p.len() <= 42.01 && p.dist(origin) >= base.enemies[0].radius + 3.1);
                    if phase == 1 {
                        assert!(p.len() >= 18.68)
                    } else {
                        assert!(occupied.iter().all(|q| q.dist(p) > 5.46));
                        assert!(p.len() <= 52. - base.enemies[0].travel_pad(true));
                    }
                }
            }
        }
    }
}

#[test]
fn hidden_contact_bits_affect_checkpoints_without_leaking_into_observations() {
    let mut g = arena();
    g.spawn(34, V::ZERO, None, 1, 1000);
    g.wind_up(0, Pattern::Refraction, 0);
    let frame = json!(g.frame());
    let first = g.fingerprint();
    g.hazards[0].struck = 1;
    assert_ne!(g.fingerprint(), first);
    let second = g.fingerprint();
    g.hazards[0].charged = true;
    assert_ne!(g.fingerprint(), second);
    assert_eq!(json!(g.frame()), frame);
}

#[test]
fn every_region_has_two_plant_assignments_and_an_isolated_supply_route() {
    let mut alternatives = [BTreeSet::new(), BTreeSet::new(), BTreeSet::new(), BTreeSet::new()];
    for seed in 0..64 {
        let mut g = Game::new(setup(seed));
        let initial = json!(g.sites);
        for day in 0..2 {
            if day == 1 {
                g.enter(Stage::Day2);
            }
            assert_eq!(json!(g.sites), initial);
            for (region_id, options) in alternatives.iter_mut().enumerate() {
                let sites: Vec<_> = g.sites.iter().filter(|s| region(s.pos) == region_id).collect();
                let plant_site =
                    sites.iter().find(|s| s.installation == Some(FIRST_PLANT + region_id as u8)).unwrap();
                options.insert(plant_site.id);
                assert_eq!(sites.iter().filter(|s| s.grid == Some(plant_site.id)).count(), 2);
                assert_eq!(
                    sites.iter().filter(|s| s.kind == SiteKind::Camp && s.grid.is_none()).count(),
                    1
                );
                assert_eq!(
                    sites.iter().filter(|s| s.installation == Some(16 + region_id as u8)).count(),
                    1
                );
                let plant = g.enemies.iter().find(|e| Some(e.kind) == plant_site.installation).unwrap();
                assert_eq!(plant.links, 2);
                for camp in sites.iter().filter(|s| s.grid.is_some()) {
                    let lead = g
                        .enemies
                        .iter()
                        .find(|e| e.site == Some(camp.id) && Some(e.kind) == camp.installation)
                        .unwrap();
                    assert_eq!((lead.links, lead.discharge), (1, 51));
                }
            }
        }
    }
    assert!(alternatives.iter().all(|x| x.len() == 2));
}

#[test]
fn camp_first_cuts_one_feed_at_a_time_between_days() {
    let mut g = Game::new(setup(17));
    let id = g.sites.iter().find_map(|s| s.grid).unwrap();
    let camps = g.sites.iter().filter_map(|s| (s.grid == Some(id)).then_some(s.id)).collect::<Vec<_>>();
    let lines = |g: &Game| g.enemies.iter().find(|e| e.site == Some(id) && plant(e.kind)).unwrap().links;
    assert_eq!(lines(&g), 2);
    g.clear(camps[0]);
    assert_eq!(lines(&g), 1);
    g.enter(Stage::Day2);
    assert_eq!(lines(&g), 1);
    g.clear(camps[1]);
    assert_eq!(lines(&g), 0);
}

#[test]
fn station_first_interrupts_both_camp_weapons_without_erasing_deployed_pools() {
    let mut g = Game::new(setup(679));
    let id = g.sites.iter().find_map(|s| s.grid).unwrap();
    let camps = g.sites.iter().filter_map(|s| (s.grid == Some(id)).then_some(s.id)).collect::<Vec<_>>();
    for site in &camps {
        let pos = g.sites[*site as usize].pos;
        let lead = g.enemies.iter_mut().find(|e| e.links == 1 && e.site == Some(*site)).unwrap();
        lead.affinity = 0;
        lead.aggro = true;
        lead.discharge = 1;
        g.team[0].pos = pos;
        g.camp_defences();
    }
    assert_eq!(g.hazards.len(), 6);
    g.hazards[2].impact = 0;
    g.clear(id);
    for e in &g.enemies {
        if e.site.is_some_and(|s| camps.contains(&s)) {
            assert_eq!(e.links, 0);
        }
    }
    assert_eq!(g.hazards.len(), 1);
    assert_eq!(g.hazards[0].shape, Shape::Pool);
    for _ in 0..300 {
        g.camp_defences();
    }
    assert_eq!(g.hazards.len(), 1);
}

#[test]
fn the_grid_shield_reduces_damage_unless_staggered() {
    let shot = |links, stagger| {
        let mut g = arena();
        g.spawn(FIRST_PLANT, V(0., -26.), None, 0, 8400);
        let e = &mut g.enemies[0];
        e.links = links;
        e.break_left = stagger;
        e.face = V(0., -1.);
        let mut order = pilot(Op::Primary);
        order.target = Some(e.id);
        g.team[1].pos = V(0., -3.);
        g.begin(1, order);
        for _ in 0..25 {
            g.tick += 1;
            g.update_player(1, &idle());
        }
        g.team[1].stats.damage as f32
    };
    let full = shot(0, 0);
    assert!(full > 0.);
    assert!((shot(1, 0) - 0.84 * full).abs() < 1.1);
    assert!((shot(2, 0) - 0.68 * full).abs() < 1.1);
    assert_eq!(shot(0, 14), shot(2, 14));
}

#[test]
fn the_survey_exposes_a_route_to_each_affinity_and_workshop_tool() {
    let mut prior = None;
    let mut changes = 0;
    for seed in 0..80 {
        let mut g = Game::new(setup(seed));
        let mut assignment = Vec::new();
        for r in 0..4 {
            let mut cores = Vec::new();
            for s in g.sites.iter().filter(|s| region(s.pos) == r && s.kind == SiteKind::Camp) {
                cores.push(s.affinity);
                assignment.push(s.affinity);
            }
            cores.sort_unstable();
            assert_eq!(cores, [0, 1, 2]);
        }
        if prior.replace(assignment.clone()).is_some_and(|v| v != assignment) {
            changes += 1;
        }
        let mut guaranteed = BTreeSet::new();
        for s in g.sites.clone() {
            assert_eq!(s.stock.is_some(), s.kind == SiteKind::Cache);
            if !matches!(s.kind, SiteKind::Cache | SiteKind::Camp | SiteKind::Patrol) {
                continue;
            }
            for (i, q) in g.team.iter_mut().enumerate() {
                q.pos = s.pos;
                q.offer = None;
                q.gear = match i {
                    0 => vec![],
                    1 => vec![3, 4, 5],
                    _ => vec![s.stock.unwrap_or(s.affinity), 8, 9],
                };
            }
            if let Some(stock) = s.stock {
                guaranteed.insert(stock);
            }
            g.clear(s.id);
            assert_eq!(
                g.team.iter().filter(|q| q.offer.is_some_and(|v| v.contains(&11))).count(),
                usize::from(s.stock == Some(11))
            );
            if s.kind == SiteKind::Camp {
                assert_eq!(
                    g.team.iter().filter(|q| q.offer.is_some_and(|v| v.contains(&s.affinity))).count(),
                    1
                );
            }
            for q in &g.team {
                if let Some([a, b]) = q.offer {
                    assert_ne!(a, b);
                    assert!(!q.has(a) && !q.has(b));
                    if s.kind == SiteKind::Camp {
                        if a < 3 {
                            assert_eq!(a, s.affinity);
                        }
                    } else {
                        assert!(a >= 3 && b >= 3);
                        if let Some(stock) = s.stock.filter(|x| *x != 11 && !q.has(*x)) {
                            assert_eq!(a, stock);
                        }
                    }
                } else {
                    assert_eq!(s.kind, SiteKind::Patrol);
                }
            }
        }
        assert_eq!(guaranteed, (3..12).collect());
    }
    assert!(changes >= 72);
}

#[test]
fn field_parts_are_allocated_by_proximity_and_need() {
    let g = Game::new(setup(713));
    let field = g.sites.iter().find(|s| s.kind == SiteKind::Field).unwrap();
    let (item, core) = (field.salvage.unwrap(), field.affinity);
    let at = |distance: f32| field.pos + V(0., distance);
    for i in 0..3 {
        let mut game = g.clone();
        game.team[i].pos = at(1.7);
        game.team[(i + 1) % 3].pos = at(23.);
        game.team[(i + 2) % 3].pos = at(8.);
        let offers = |mut g: Game| {
            g.clear(field.id);
            std::array::from_fn::<_, 3, _>(|j| g.team[(i + j) % 3].offer)
        };
        let nearby = offers(game.clone());
        assert_eq!(nearby[0].unwrap()[1], item);
        assert_eq!(nearby[2].unwrap()[0], core);
        assert!(nearby[1].unwrap().iter().all(|x| (3..12).contains(x)));
        game.team[(i + 2) % 3].gear.push(core);
        let equipped = offers(game.clone());
        assert_eq!(equipped[1].unwrap()[0], core);
        game.team[(i + 1) % 3].pos = at(63.);
        game.team[(i + 2) % 3].hp = 0;
        assert_eq!(offers(game.clone()), [Some([core, item]), None, None]);
        game.team[i].gear = vec![core, item, 8];
        let parts = offers(game)[0].unwrap();
        assert!(!parts.contains(&core) && !parts.contains(&8) && !parts.contains(&item));
    }
}

#[test]
fn native_tools_and_tuned_launchers_follow_the_paid_loadout() {
    for class in 0..6 {
        let own = CHANNEL[class as usize];
        let primary = ((own + 1) % 3) as u8;
        let reserve = ((own + 2) % 3) as u8;
        for key in 0..4 {
            assert_eq!(channel(class, key, &[5]), own);
            let channel = channel(class, key, &[10, primary, reserve]);
            assert_eq!(channel, if matches!(key, 1 | 2) { own } else { primary as usize });
        }
    }
}

#[test]
fn coupling_uses_the_freshest_matching_partner_charge_once() {
    let mut e = Enemy::spawn(91, 10, V::ZERO, None, 1, 400);
    e.state = [RESIDUE, 84, 99];
    e.state_by = [2, 0, 1];
    assert_eq!(e.couple(2, 1), Some((1, 2)));
    assert_eq!(e.state, [116, 84, 80]);
    assert_eq!(e.couple(2, 1), None);
    assert_eq!(e.couple(2, 2), Some((0, 1)));
    e.break_left = 39;
    assert_eq!(e.couple(0, 1), None);
    e.break_left = 0;
    e.state[0] = 80;
    assert_eq!(e.couple(0, 1), None);
    e.state[0] = 81;
    assert_eq!(e.couple(0, 1), Some((2, 0)));
}

#[test]
fn timed_secondary_turns_partner_heat_into_stability_pressure() {
    let attack = |sender, ttl| {
        let mut g = arena();
        g.team[0].class = 2;
        g.team[0].gear = vec![0];
        g.spawn(2, V(0., -15.), None, 1, 1900);
        g.enemies[0].stability = 380;
        g.enemies[0].state[0] = ttl;
        g.enemies[0].state_by[0] = sender;
        g.begin(0, Input { op: Op::Secondary, target: Some(g.enemies[0].id), ..idle() });
        let cast = g.team[0].cast.unwrap();
        for _ in 0..cast.wind {
            g.tick += 1;
            g.update_player(0, &idle());
        }
        assert!(g.enemies[0].hp < 1900);
        assert_eq!(g.enemies[0].state[1], RESIDUE);
        g
    };
    let single = attack(0, 100);
    let timed = attack(2, 100);
    let late = attack(2, 80);
    let hit = |g: &Game| g.enemies[0].stability;
    assert_eq!(hit(&single), hit(&late));
    assert_eq!(hit(&timed) + COUPLE_FORCE, hit(&single));
    assert_eq!(timed.team[0].stats.couplings, 1);
    assert_eq!(late.team[0].stats.couplings, 0);
    assert_eq!(single.team[0].stats.couplings, 0);
    let event = timed.events.iter().find(|e| e["kind"] == "couple").unwrap();
    assert_eq!((event["agent"].as_u64(), event["partner"].as_u64()), (Some(0), Some(2)));
}

fn supply(j: usize) -> Input {
    Input { op: Op::Supply, ally: Some(j), ..idle() }
}

#[test]
fn a_handoff_requires_available_stock_and_crew_range() {
    let mut g = arena();
    g.team[0].kits = 2;
    g.team[1].kits = 1;
    g.team[0].gear = vec![9];
    let pass = supply(1);
    assert_eq!(g.illegal(0, &pilot(Op::Supply)), Some("specify_ally"));
    assert!(g.illegal(0, &supply(0)).is_some());
    assert!(g.illegal(0, &Input { give: Some(0), ..pass }).is_some());
    g.team[0].kits = 0;
    assert_eq!(g.illegal(0, &pass), Some("cannot_supply"));
    g.team[0].kits = 1;
    g.team[1].pos = V(9.1, 0.);
    assert_eq!(g.illegal(0, &pass), Some("cannot_supply"));
    g.team[1].pos = V(9., 0.);
    assert_eq!(g.illegal(0, &pass), None);
    g.begin(0, pass);
    for t in 1..=20 {
        g.tick = t;
        g.update_player(0, &Input { dir: V(1., 0.), ..idle() });
        assert_eq!(g.team[0].pos, V::ZERO);
        assert_eq!(g.team[0].kits, if t < 12 { 1 } else { 0 });
        assert_eq!(g.team[1].kits, if t < 12 { 1 } else { 2 });
    }
    assert_eq!(g.team[0].stats.supplied, 1);
    assert_eq!(g.team[0].gift_cd, 82);
    assert_eq!(g.team[0].busy, 0);
}

#[test]
fn interrupted_or_competing_handoffs_preserve_kits() {
    for mode in 0..5 {
        let mut g = arena();
        g.team[0].kits = 2;
        g.team[2].kits = 2;
        g.team[1].kits = 3;
        for i in [0, 2] {
            assert_eq!(g.illegal(i, &supply(1)), None);
            g.begin(i, supply(1));
        }
        match mode {
            1 => g.team[1].pos = V(30., 0.),
            2 => g.team[1].hp = 0,
            3 => g.team[1].base = 6.,
            4 => {
                g.team[0].cast = None;
                g.team[2].cast = None;
            }
            _ => {}
        }
        for t in 1..=20 {
            g.tick = t;
            for i in [0, 2] {
                g.update_player(i, &idle());
            }
        }
        assert_eq!(g.team.iter().map(|p| p.kits as usize).sum::<usize>(), 7);
        assert_eq!(g.team[1].kits, if mode == 0 { 4 } else { 3 });
        assert_eq!(g.events.iter().filter(|e| e["kind"] == "supply").count(), usize::from(mode == 0));
    }
}

#[test]
fn residue_expires_through_a_phase_change() {
    let mut g = arena();
    g.spawn(32, V(1., -12.), None, 0, 10000);
    let e = &mut g.enemies[0];
    e.state = [81, 0, 0];
    e.state_by = [1, 3, 3];
    e.hp = e.max_hp * 53 / 100;
    g.think();
    let e = &mut g.enemies[0];
    assert_eq!(e.phase, 2);
    assert_eq!(e.state[0], 80);
    assert_eq!(e.couple(0, 1), None);
    for _ in 0..36 {
        g.tick += 1;
        g.think();
    }
    assert_eq!(g.enemies[0].state[0], 44);
}

#[test]
fn station_keeps_time_on_its_own_deck() {
    let mut g = arena();
    g.team[0].hp -= 40;
    g.team[1].hp -= 40;
    let before = g.team.each_ref().map(|p| p.hp);
    g.team[1].base = 8.;
    g.tick = 13;
    g.begin(2, pilot(Op::Skill));
    for _ in 0..9 {
        g.tick += 1;
        g.update_player(2, &idle());
    }
    let start = g.tick;
    let (_, expires, height, installed) = g.team[2].zone.unwrap();
    assert_eq!(installed, start);
    assert_eq!(expires, start + 181);
    assert_eq!(height, 0.);
    g.team[2].launch(V(0., 25.));
    for t in 1..=181 {
        g.tick += 1;
        g.update_player(2, &idle());
        assert_eq!(g.team[0].hp - before[0], 5 * (t / 30));
        assert_eq!(g.team[1].hp, before[1]);
    }
    assert!(g.team[2].zone.is_none());
    assert_eq!(g.team[2].stats.ally_repairs, 30);
}

#[test]
fn penetrating_shot_and_visible_endpoint_agree() {
    let mut g = arena();
    g.team[0].class = 2;
    for n in [6, 18, 32, 47] {
        g.spawn(3, V(0., -(n as f32)), None, 2, 500);
    }
    let target = g.enemies[0].id;
    g.begin(0, Input { op: Op::Ultimate, target: Some(target), ..idle() });
    for _ in 0..26 {
        g.tick += 1;
        g.update_player(0, &idle());
    }
    let event = g.events.iter().find(|e| e["kind"] == "strike").unwrap();
    assert_eq!(event["contact"], target);
    assert_eq!(event["direction"], json!([0., -1.]));
    assert_eq!(event["to"], json!([0., -42.]));
    assert_eq!(g.events.iter().filter(|e| e["kind"] == "hit").count(), 3);
}

#[test]
fn induction_records_contributors_before_consuming_residue() {
    let mut g = arena();
    g.team[0].class = 4;
    g.spawn(4, V(0., -13.), None, 2, 700);
    g.enemies[0].state = [84, 0, 91];
    g.enemies[0].state_by = [1, 3, 2];
    g.begin(0, Input { op: Op::Skill, target: Some(g.enemies[0].id), ..idle() });
    for _ in 0..12 {
        g.tick += 1;
        g.update_player(0, &idle());
    }
    let event = g.events.iter().find(|e| e["kind"] == "induction").unwrap();
    assert_eq!(event["sources"], json!([1, null, 2]));
    assert_eq!(event["consumed"], true);
    assert_eq!(g.enemies[0].state, [0, 116, 0]);
    assert_eq!(g.team[0].stats.combos, 1);
}

#[test]
fn aiming_a_repair_link_ignores_unrelated_machines() {
    let mut g = arena();
    g.spawn(3, V(6., -10.), None, 0, 1500);
    let action = Input { op: Op::Secondary, ally: Some(0), ..idle() };
    let peer = g.team[0].pos;
    g.begin(2, action);
    let c = g.team[2].cast.unwrap();
    assert!(c.target.is_none());
    assert_eq!(c.aim, V(-1., 0.));
    assert_eq!(c.pos, peer);
}

#[test]
fn a_shortened_facing_and_point_blank_target_keep_a_unit_axis() {
    for coincident in [false, true] {
        let mut g = arena();
        g.team[0].face = V(0.71, 0.71);
        if coincident {
            g.spawn(3, V::ZERO, None, 0, 80);
        }
        g.begin(0, pilot(Op::Primary));
        let aim = g.team[0].cast.unwrap().aim;
        assert!((aim.len() - 1.).abs() <= 0.001);
        assert!(aim.0 > 0.7 && aim.1 > 0.7);
    }
}

#[test]
fn every_night_rush_keeps_the_attacker_on_its_advertised_track_inside_the_storm() {
    let mut g = Game::new(setup(18));
    for k in 20..32 {
        let center = geo().night[((k - 20) / 3) as usize];
        g.center = center;
        for stage in [Stage::Night1, Stage::Night2] {
            g.night = [k, k];
            for (i, dir) in DIRS.iter().enumerate() {
                g.enter(stage);
                let radius = g.enemies[0].radius;
                let start = center + *dir * 15.25;
                g.enemies[0].pos = start;
                g.team[0].pos = center + (*dir + dir.perpendicular() * 0.19) * 55.;
                g.wind_up(0, Pattern::Rush, 0);
                let h = g.hazards[0];
                assert_eq!(h.pattern, Pattern::Rush);
                let (goal, frames) = g.enemies[0].destination.unwrap();
                assert_eq!(h.b, goal.cm());
                assert!(goal.dist(center) + radius <= NIGHT_RADIUS - 1.99);
                assert!(goal.dist(center) + radius >= NIGHT_RADIUS - 2.01);
                let mut old = start;
                for tick in g.tick + 1..=h.end {
                    g.tick = tick;
                    g.think();
                    let pos = g.enemies[0].pos;
                    let warned =
                        h.a + (h.b - h.a) * (tick.saturating_sub(h.impact) as f32 / frames as f32);
                    assert!(pos.dist(warned) < 0.013, "{k}:{i} {pos:?} != {warned:?}");
                    if tick >= h.impact {
                        assert!(h.active_at((pos + old) * 0.5, tick));
                    }
                    old = pos;
                }
                assert!(g.enemies[0].pos.dist(goal) < 0.002);
                g.hazards.clear();
                // A second outward command at the brake rail should be
                // a readable attack with a fresh windup, never a zero-length line.
                g.wind_up(0, Pattern::Rush, 0);
                assert_eq!(g.enemies[0].pattern, Some(Pattern::Slam));
                assert!(g.enemies[0].destination.is_none());
                assert!(g.hazards.iter().all(|h| h.pattern == Pattern::Slam && h.impact > g.tick));
            }
        }
    }
}

#[test]
fn field_rushes_stop_at_the_first_support_even_if_the_far_end_is_clear() {
    let pad = 1.25;
    let mut checked = 0;
    for &(_, x, z, r, _) in &geo().landmarks {
        if r >= 10. {
            continue;
        }
        let center = V(x, z);
        for direction in DIRS {
            let a = center - direction * (r + pad + 3.);
            let beyond = center + direction * (r + pad + 3.);
            if world::blocked(a, pad) || world::blocked(beyond, pad) {
                continue;
            }
            let end = world::rush_end(a, direction, a.dist(beyond), pad, false, None);
            assert!(a.dist(end) < 3.01);
            assert!(center.near_segment(a, end) > r + pad);
            for n in 0..=13 {
                let p = a + (end - a) * (n as f32 / 13.);
                assert!(!world::blocked(p, pad));
            }
            checked += 1;
        }
    }
    assert!(checked > 200);
}

#[test]
fn all_rail_departures_hold_clear_to_the_scheduled_landing() {
    use crate::preview::PreviewRequest;
    assert_eq!(geo().rails.len(), geo().launch_ticks.len());
    let mut game = Game::new(setup(12));
    game.enemies.clear();
    let rails: Vec<_> =
        game.sites.iter().filter_map(|s| s.to.map(|p| (s.pos, p, s.launch_ticks))).collect();
    assert_eq!(rails.len(), geo().rails.len() * 2);
    for &(pad, to, announced) in &rails {
        let duration = rail_ticks(to);
        assert_eq!(Some(duration), announced);
        assert_eq!(duration % STEP, 0);
        assert_eq!(rails.iter().filter(|pair| pair.1 == to).count(), 1);
        for offset in DIRS.into_iter().chain([V::ZERO]) {
            let from = pad + offset * 4.94;
            let mut machine = Player::new(0, 3);
            machine.pos = from;
            machine.base = surface(from);
            game.team[0] = machine;
            let action = pilot(Op::Use);
            assert!(game.illegal(0, &action).is_none(), "{from:?} to {to:?}");
            let frame = json!({"actor":game.team[0].public(),"arena":false,"tick":game.tick,"rail":to,"enemies":[],"action":action});
            let preview = serde_json::from_value::<PreviewRequest>(frame).unwrap().project().unwrap();
            game.begin(0, action);
            for step in 1..=duration {
                let old = game.team[0].pos;
                game.tick += 1;
                game.update_player(0, &idle());
                let p = &mut game.team[0];
                p.elevation(old, false);
                assert_eq!(p.busy, duration - step);
                assert_eq!(p.travel.is_some(), step < duration);
                if let Some(pose) = preview.get(step as usize) {
                    assert!(p.pos.dist(pose.pos) < 0.012);
                    assert!((p.height() - pose.height).abs() < 0.07);
                }
                let u = step as f32 / duration as f32;
                let height =
                    surface(from) * (1. - u) + surface(to) * u + (step * (duration - step)) as f32 / 15.;
                assert!((p.height() - height).abs() < 0.02, "{from:?} to {to:?} step {step} clipped");
            }
            let p = &game.team[0];
            assert_eq!(p.lift, 0.);
            assert_eq!(p.pos, to);
            assert_eq!(p.invuln, 0);
            assert!(game.illegal(0, &pilot(Op::Use)).is_none());
        }
    }
}

#[test]
fn storms_and_nightfall_do_not_drop_riders_into_scenery() {
    for failed in [false, true] {
        for [start, end] in geo().rails.iter().copied() {
            let mut g = Game::new(setup(972));
            g.enemies.clear();
            let duration = rail_ticks(end);
            g.team[0].pos = start;
            g.team[0].base = surface(start);
            g.team[0].hp = if failed { 1 } else { g.team[0].max_hp };
            // Keep the live partners at the night site.
            g.center = V(213., -221.);
            for i in 1..3 {
                g.team[i].pos = g.center + V(i as f32 * 6., 22.);
            }
            g.limit = 30;
            let mut act = Actions::default();
            act[0] = pilot(Op::Use);
            assert!(g.illegal(0, &act[0]).is_none());
            g.advance(act);
            for k in 1..=duration / STEP {
                if k > 1 {
                    g.advance(Actions::default());
                }
                let p = &g.team[0];
                let n = k * STEP;
                assert_eq!(g.stage == Stage::Night1, n >= 30);
                assert!(g.outcome.is_none());
                assert_eq!(p.busy, duration - n);
                assert_eq!(p.living(), !failed || n < 15);
                let ratio = n as f32 / duration as f32;
                let height = surface(start) * (1. - ratio)
                    + surface(end) * ratio
                    + (n * (duration - n)) as f32 / 15.;
                assert!((p.height() - height).abs() < 0.1, "{start:?} at {n} changed altitude");
                assert_eq!(p.travel.is_some(), n < duration);
            }
            let p = &g.team[0];
            assert_eq!(p.pos, end);
            assert_eq!(p.invuln, 0);
            assert_eq!(p.living(), !failed);
        }
    }
}

#[test]
fn aerial_overflight_cannot_vacuum_supplies_or_defer_a_wipe() {
    let mut g = Game::new(setup(972));
    let [start, end] = geo().rails[0];
    g.enemies.clear();
    g.team[0].pos = start;
    g.team[0].base = surface(start);
    g.team[0].hp = 33;
    let mut act = Actions::default();
    act[0] = pilot(Op::Use);
    let duration = rail_ticks(end);
    let mark = start + (end - start) * (6. / duration as f32);
    g.supplies.push((mark, 250));
    g.advance(act);
    g.advance(Actions::default());
    assert_eq!(g.team[0].hp, 33);
    assert_eq!(g.supplies.len(), 1);
    // Two pilots are already disabled and the third falls in transit.
    for p in &mut g.team[1..] {
        p.hp = 0;
        p.down = 1;
    }
    g.limit = 30;
    g.team[0].hp = 1;
    for _ in 0..3 {
        g.advance(Actions::default());
    }
    assert!(g.team[0].travel.is_some());
    assert_eq!(g.tick, 15);
    assert_eq!(g.outcome, Some("wipe"));
}

fn recovery_site(helper: usize, disabled: usize) -> (Game, usize, Input) {
    let mut g = Game::new(setup(68));
    g.enemies.clear();
    let station = g.sites.iter().position(|s| s.kind == SiteKind::Station).unwrap();
    let pos = g.sites[station].pos;
    let p = &mut g.team[helper];
    p.pos = pos;
    p.base = surface(pos);
    p.kits = 0;
    p.hp = 61;
    g.team[disabled].hp = 0;
    g.team[disabled].down = 1;
    g.team[disabled].gear = vec![2, 4, 6];
    let recall = Input { op: Op::Recall, ally: Some(disabled), ..idle() };
    (g, station, recall)
}

#[test]
fn two_reserves_per_day_and_manual_intervention_after_exhaustion() {
    let (mut g, _, _) = recovery_site(2, 0);
    g.team[0].kits = 1;
    for used in 1..=2 {
        g.team[0].hp = 0;
        g.team[0].down = 1;
        for _ in 0..HZ * 22 - 1 {
            g.update_player(0, &idle());
        }
        assert!(!g.team[0].living());
        g.update_player(0, &idle());
        let p = &g.team[0];
        assert!(p.living());
        assert_eq!((p.reboots, p.stats.reboots, p.kits), (used, used as u32, 0));
        assert_eq!(p.gear.len(), 3 - used as usize);
        let e = g.timeline.last().unwrap();
        assert_eq!(e["kind"], "reboot");
        assert_eq!(e["kit"], used == 1);
        assert_eq!(e["lost"], if used == 1 { 6 } else { 4 });
        assert_eq!(e["remaining"], 2 - used);
    }
    g.team[0].hp = 0;
    g.team[0].down = 1;
    for _ in 0..HZ * 49 {
        g.update_player(0, &idle());
    }
    let p = &g.team[0];
    assert!(!p.living());
    assert_eq!(p.gear, [2]);
    let (pos, base) = (p.pos, p.base);
    g.team[2].pos = pos;
    g.team[2].base = base;
    g.team[2].kits = 1;
    g.team[0].revives = 2;
    let action = Input { op: Op::Revive, ally: Some(0), ..idle() };
    assert_eq!(g.illegal(2, &action), None);
    g.begin(2, action);
    for _ in 0..58 {
        g.tick += 1;
        g.update_player(2, &idle());
    }
    assert!(g.team[0].living());
    assert_eq!(g.team[0].revives, 3);
    assert_eq!(g.team[2].kits, 0);
    g.enter(Stage::Night1);
    g.team[0].hp = 0;
    g.team[0].revives = 2;
    g.team[2].kits = 2;
    assert_eq!(g.illegal(2, &action), Some("cannot_revive"));
    g.enter(Stage::Day2);
    assert_eq!(g.team[0].reboots, 0);
    assert_eq!(g.team[0].stats.reboots, 2);
}

#[test]
fn station_recall_reserves_stock_and_overrides_the_timer_in_any_seat_order() {
    for (i, j) in [(0, 1), (1, 0), (2, 1), (1, 2)] {
        let (mut g, n, recall) = recovery_site(i, j);
        g.team[j].down = HZ * 22;
        assert_eq!(g.illegal(i, &recall), None);
        let mut actions = [idle(); 3];
        actions[i] = recall;
        g.advance(actions);
        for _ in 1..23 {
            g.advance([idle(); 3])
        }
        assert!(!g.sites[n].cleared);
        assert!(!g.team[j].living());
        g.advance([idle(); 3]);
        assert!(g.team[j].living());
        assert_eq!(g.team[j].reboots, 0);
        assert_eq!(g.team[j].gear, [2, 4, 6]);
        // The helpers hold their position until recovery. Collision pushes
        // the arriving chassis away by up to the sum of the two radii.
        assert!(g.team[j].pos.dist(g.sites[n].pos) <= 3.);
        assert!(g.team[j].pos.dist(g.team[i].pos) > 2.);
        assert_eq!((g.team[i].kits, g.team[i].hp), (0, 61));
        assert_eq!(g.team[i].stats.recalls, 1);
        assert!(g.sites[n].cleared && g.cleared.contains(&(n as u8)));
        assert!(g
            .events
            .iter()
            .any(|e| e["kind"] == "recall" && e["agent"] == i && e["to"] == j && e["site"] == n));
        assert_eq!(g.team[j].hp, g.team[j].max_hp / 2);
    }
}

#[test]
fn recall_needs_a_fresh_station_and_does_not_spend_it_on_a_failed_channel() {
    let (mut g, n, a) = recovery_site(0, 1);
    assert_eq!(g.illegal(2, &a), Some("cannot_recall"));
    let missing = pilot(Op::Recall);
    assert_eq!(g.illegal(0, &missing), Some("specify_ally"));
    assert_eq!(g.illegal(0, &Input { ally: Some(2), ..a }), Some("cannot_recall"));
    let unchanged = g.clone();
    g.team[1].down = HZ * 22 - 1;
    g.advance([a, idle(), idle()]);
    assert!(!g.team[1].living());
    g.team[0].cast = None;
    g.advance([idle(); 3]);
    assert!(g.team[1].living());
    assert_eq!(g.team[1].reboots, 1);
    assert!(!g.sites[n].cleared);
    // A local restart wins a race against a slower remote recall.
    let mut g = unchanged.clone();
    g.team[2].pos = g.team[1].pos + V(2.9, 0.);
    let help = Input { op: Op::Revive, ..a };
    assert_eq!(g.illegal(2, &help), None);
    g.advance([a, idle(), help]);
    for _ in 1..24 {
        g.advance([idle(); 3]);
    }
    assert!(g.events.iter().any(|e| e["kind"] == "missed_recall"));
    assert!(!g.sites[n].cleared);
    assert_eq!(g.team[2].stats.revives, 1);
    assert_eq!(g.team[0].stats.recalls, 0);
    // Spending a station normally during the channel blocks the recall.
    let mut g = unchanged.clone();
    g.team[2].pos = g.team[0].pos + V(3., 0.);
    g.team[2].base = g.team[0].base;
    g.team[1].reboots = 2;
    let normal = pilot(Op::Use);
    assert_eq!(g.illegal(2, &normal), None);
    g.advance([a, idle(), normal]);
    for _ in 1..24 {
        g.advance([idle(); 3]);
    }
    assert!(g.events.iter().any(|e| e["kind"] == "missed_recall"));
    assert!(g.sites[n].cleared);
    assert_eq!(g.team[0].kits, 2);
    assert!(!g.team[1].living());
    for _ in 0..4 {
        g.advance([idle(); 3]);
    }
    assert_eq!(g.illegal(0, &a), Some("cannot_recall"));
    // Night interrupts a pending station transaction.
    let mut g = unchanged;
    g.advance([a, idle(), idle()]);
    g.enter(Stage::Night1);
    assert!(g.team[0].cast.is_none());
    assert_eq!(g.illegal(0, &a), Some("cannot_recall"));
    assert!(!g.sites[n].cleared);
}

#[test]
fn local_revive_at_the_timer_preserves_equipment_and_reserves() {
    for (helper, disabled) in [(1, 0), (0, 1)] {
        let (mut g, _, a) = recovery_site(helper, disabled);
        g.team[disabled].down = HZ * 22;
        g.team[disabled].pos = g.team[helper].pos + V(2.8, 0.);
        g.team[disabled].base = g.team[helper].base;
        g.team[helper].kits = 1;
        let rescue = Input { op: Op::Revive, ..a };
        assert_eq!(g.illegal(helper, &rescue), None);
        let mut commands = [idle(); 3];
        commands[helper] = rescue;
        g.advance(commands);
        for _ in 1..17 {
            g.advance([idle(); 3]);
        }
        assert_eq!(g.team[helper].kits, 0);
        assert!(g.team[disabled].living());
        assert_eq!(g.team[disabled].gear, [2, 4, 6]);
        assert_eq!(g.team[disabled].reboots, 0);
        assert_eq!(g.team[helper].stats.revives, 1);
    }
}

#[test]
fn daylight_auxiliary_drive_is_slow_and_does_not_revive_or_scout() {
    let (mut g, _, _) = recovery_site(2, 0);
    let a = Input { dir: V(1., 1.), sprint: true, ..idle() };
    let start = V(0., 0.);
    for i in 0..2 {
        g.team[i].pos = V(i as f32 * 35., 0.);
        g.team[i].base = surface(g.team[i].pos);
    }
    g.team[0].reboots = 2;
    let energy = g.team[0].energy;
    g.spawn(3, V(3., 3.), Some(0), 0, 100);
    g.enemies[0].aggro = true;
    g.team[1].pos = V(-205., 0.);
    assert!(!g.detected(&g.enemies[0]));
    assert_eq!(g.illegal(0, &a), None);
    assert_eq!(g.illegal(0, &pilot(Op::Dodge)), Some("offline"));
    for _ in 0..HZ {
        g.update_player(0, &a)
    }
    assert_eq!(g.team[0].pos, start);
    for _ in 0..HZ {
        g.update_player(0, &a)
    }
    let p = &g.team[0];
    assert!(p.pos.dist(start) > 1.82 && p.pos.dist(start) < 3.46);
    assert_eq!(p.energy, energy);
    assert!(!p.living() && !g.detected(&g.enemies[0]));
    let at = p.pos;
    g.stage = Stage::Night1;
    for _ in 0..HZ {
        g.update_player(0, &a)
    }
    assert_eq!(g.team[0].pos, at);
}

#[test]
fn disabled_pilot_cannot_shove_an_ally_or_move_out_of_a_restart() {
    for (disabled, helper) in [(0, 1), (1, 0)] {
        let (mut g, _, mut a) = recovery_site(helper, disabled);
        let base = g.team[helper].pos;
        let foot = g.team[helper].base;
        g.team[disabled].pos = base + V(3., 0.);
        g.team[disabled].base = foot;
        g.team[disabled].down = 160;
        g.team[helper].kits = 1;
        let mut acts = Actions::default();
        acts[disabled].dir = V(-1., 0.);
        for _ in 0..9 {
            g.advance(acts);
        }
        assert!(g.team[helper].pos.dist(base) < 0.001);
        let pos = g.team[disabled].pos;
        assert!(pos.dist(base) >= 2.35 && pos.dist(base) < 3.);
        a.op = Op::Revive;
        acts[disabled].dir = V(1., 0.);
        assert_eq!(g.illegal(helper, &a), None);
        acts[helper] = a;
        g.advance(acts);
        acts[helper] = idle();
        for _ in 0..14 {
            g.advance(acts);
        }
        assert_eq!(g.team[disabled].pos, pos);
        assert!(!g.team[disabled].living());
        for _ in 0..3 {
            g.advance(Actions::default());
        }
        assert!(g.team[disabled].living());
        assert_eq!(g.team[helper].kits, 0);
    }
}

#[test]
fn repair_pads_have_flat_floors_except_on_the_graded_span() {
    let g = Game::new(setup(5021));
    let mut elevated = 0;
    for s in g.sites.iter().filter(|s| s.kind == SiteKind::Station) {
        let v = surface(s.pos);
        let span = world::deck(s.pos).is_some();
        if span {
            elevated += 1;
            assert!(v - height(s.pos) > 8.);
        }
        for dir in DIRS {
            let q = s.pos + dir * 4.01;
            let change = (surface(q) - v).abs();
            assert!(change < if span { 0.5 } else { 0.01 }, "pad {} rise {}", s.id, change);
        }
    }
    assert_eq!(elevated, 1);
}

#[test]
fn final_machines_brake_on_the_warned_bearing_and_leave_room_to_pass() {
    let mut g = arena();
    for kind in [32, 33, 34, 35, 36, 37, 40] {
        for phase in [1, 2] {
            if kind == 40 && phase > 1 {
                continue;
            }
            for direction in DIRS {
                g.enemies.clear();
                g.hazards.clear();
                g.spawn(kind, V::ZERO, None, 0, 18400);
                let e = &mut g.enemies[0];
                e.phase = phase;
                e.radius = Design::for_kind(kind, phase).radius;
                let safe = 52. - e.travel_pad(true);
                let start = direction * (safe - 8.);
                e.pos = start;
                let target = (start + (direction + direction.perpendicular() * 0.68) * 22.).limit(51.2);
                let aim = (target - start).unit();
                g.team[0].pos = target;
                g.wind_up(0, Pattern::Rush, 0);
                let h = g.hazards[0];
                let (end, n) = g.enemies[0].destination.unwrap();
                assert!((end.len() - safe).abs() < 0.002);
                assert!((end - start).dot(aim.perpendicular()).abs() < 0.002);
                assert_eq!(h.b, end.cm());
                assert_eq!(h.pattern, Pattern::Rush);
                let now = g.tick;
                for tick in now + 1..=h.end {
                    g.tick = tick;
                    g.think();
                    let p = g.enemies[0].pos;
                    let shown = h.a + (h.b - h.a) * (tick.saturating_sub(h.impact) as f32 / n as f32);
                    assert!(p.dist(shown) < 0.014, "{kind} {phase} {tick} {p:?} {shown:?}");
                    assert!(p.len() + g.enemies[0].radius <= 48.822);
                }
                g.wind_up(0, Pattern::Rush, 0);
                assert_eq!(
                    g.enemies[0].pattern,
                    Some(if kind == 40 { Pattern::Cut } else { Pattern::Slam })
                );
            }
        }
    }
}

fn after_detachment() -> Game {
    let mut g = arena();
    g.setup.boss = 1;
    g.tick = 112;
    g.spawn(33, V::ZERO, None, 2, 1000);
    g.enemies[0].hp = 530;
    g.think();
    for j in 1..=3 {
        g.enemies[j].pos = V(-18. + (j - 1) as f32 * 9., 0.);
        g.enemies[j].hp = 0;
    }
    g.clean();
    g.enemies[0].change = 0;
    g.enemies[0].vulnerable = 0;
    g.hazards.clear();
    g.team[0].pos = V(32., 0.);
    g.team[1].pos = V(-7., 0.);
    g.team[2].pos = V(0., 5.);
    g
}
#[test]
fn debris_positions_route_the_new_discharge_and_remain_visible() {
    let mut g = after_detachment();
    let radio = serde_json::to_value(g.frame()).unwrap();
    assert!(radio["enemies"][0].get("orbit").is_none());
    let points = [V(-18., 0.), V(-9., 0.), V::ZERO];
    assert_eq!(radio["enemies"][0]["relays"], json!(points));
    for turn in 0..6 {
        g.tick = g.since + turn * FINAL_AUX_TICKS;
        g.secondary_pressure();
        assert_eq!(g.hazards.len(), 1);
        let h = g.hazards.pop().unwrap();
        assert_eq!(h.port.unwrap(), (turn % 3) as u8);
        assert_eq!(h.a, points[(turn % 3) as usize]);
        assert_eq!(h.impact, g.tick + 51);
        assert_eq!(h.guide, Some((0, g.tick + 28)));
        assert_eq!(h.pattern, Pattern::Backfeed);
        assert_eq!(h.b, V(52., 0.));
        assert_eq!(h.source, g.enemies[0].id);
        assert!(h.beam);
    }
}
#[test]
fn a_single_grounded_pilot_can_shunt_the_entire_committed_lane() {
    let mut g = after_detachment();
    g.secondary_pressure();
    let h = g.hazards[0];
    g.tick = h.impact;
    for j in 1..=2 {
        g.team[j].pos = h.a + V(0., 3.7 - j as f32);
        g.team[j].energy = 65;
    }
    let before = g.enemies[0].stability;
    let mut missed = g.clone();
    g.impacts();
    assert_eq!(g.team[0].hp, g.team[0].max_hp);
    assert_eq!(g.team[1].energy, 65);
    assert_eq!(g.team[2].energy, 93);
    assert_eq!(g.enemies[0].vulnerable, 86);
    assert!(g.enemies[0].stability < before);
    assert!(g.events.iter().any(|e| e["kind"] == "shunt" && e["agent"] == 2 && e["hazard"] == h.id));
    missed.team[1].invuln = 1;
    missed.team[2].lift = 1.;
    missed.impacts();
    assert_eq!(missed.enemies[0].vulnerable, 0);
    assert!(missed.team[0].hp < g.team[0].hp);
    assert!(missed
        .events
        .iter()
        .any(|e| e["kind"] == "damage" && e["agent"] == 0 && e["hazard"] == h.id));
}
#[test]
fn the_relay_locks_before_release_and_does_not_follow_a_late_sidestep() {
    let mut g = after_detachment();
    g.secondary_pressure();
    let h = g.hazards[0];
    g.team[0].pos = V(8., -28.);
    g.tick = h.guide.unwrap().1;
    g.impacts();
    let bearing = g.hazards[0].b;
    assert!(bearing.1 < -36.);
    g.team[0].pos = V(28., 0.);
    g.tick = h.impact;
    g.impacts();
    assert_eq!(g.hazards[0].b, bearing);
    assert_eq!(g.team[0].hp, g.team[0].max_hp);
    assert_eq!(g.enemies[0].vulnerable, 0);
}

fn furnace_trial() -> Game {
    let mut g = arena();
    g.tick = 900;
    g.setup.boss = 4;
    g.spawn(36, V::ZERO, None, 0, 750);
    g.enemies[0].phase = 2;
    g.team[0].pos = V(14., 11.);
    g.team[1].pos = V(-14., 11.);
    g.team[2].pos = V(0., 17.);
    g
}
#[test]
fn hauling_on_opposite_bearings_exposes_the_drive() {
    let mut g = furnace_trial();
    g.wind_up(0, Pattern::Haul, 0);
    let link = g.hazards[0];
    assert_eq!(link.haul, Some((0, Some(1), 967)));
    assert_eq!(link.impact, 984);
    g.tick = 966;
    g.team[0].pos = V(13., -5.);
    g.impacts();
    assert_eq!(g.hazards[0].a, g.team[0].pos);
    assert!(g.enemies[0].charge > 0);
    let full = g.enemies[0].stability;
    g.tick += 1;
    g.team[0].pos = V(14., -1.);
    g.impacts();
    assert!(g.hazards.is_empty());
    assert_eq!(g.enemies[0].charge, 0);
    assert_eq!(g.enemies[0].stability, full - full / 4);
    assert_eq!(g.enemies[0].vulnerable, 99);
    assert!(g.events.iter().any(|e| e["kind"] == "snag" && e["agent"] == 0 && e["partner"] == 1));
}
#[test]
fn slack_placement_leaves_slag_and_the_hot_chain_stops_tracking() {
    let mut g = furnace_trial();
    g.wind_up(0, Pattern::Haul, 0);
    let link = g.hazards[0];
    g.tick = 967;
    g.impacts();
    assert_eq!(g.hazards.len(), 3);
    assert!(g
        .hazards
        .iter()
        .skip(1)
        .all(|p| p.shape == Shape::Pool && p.haul.is_none() && p.impact == 1005));
    g.team[0].pos = V(15., 18.);
    g.tick = 984;
    g.impacts();
    assert_eq!(g.hazards[0].a, link.a);
    assert_eq!(g.team[0].hp, g.team[0].max_hp);
    assert!(g.team[1].hp < g.team[1].max_hp);
    assert_eq!(g.enemies[0].vulnerable, 0);
    assert!(g.events.iter().any(|e| e["kind"] == "taut"));
}
#[test]
fn a_single_survivor_gets_a_fixed_haul_anchor_and_a_path_to_safety() {
    for pos in [V(32., -9.), V(-36., 6.), V(0., 29.), V::ZERO] {
        let mut g = furnace_trial();
        g.enemies[0].pos = pos;
        g.team[0].hp = 0;
        g.team[2].hp = 0;
        g.team[1].pos = pos + V(0., -11.);
        g.wind_up(0, Pattern::Haul, 1);
        let h = g.hazards[0];
        assert_eq!(h.haul, Some((1, None, 967)));
        assert!(h.b.len() < 52.);
        assert!(h.b.dist(pos) >= 20.9);
        g.team[1].pos = (pos + (pos - h.b).unit() * 11.).limit(51.);
        g.tick = 967;
        g.impacts();
        assert!(g.hazards.is_empty());
        assert_eq!(g.enemies[0].vulnerable, 99);
    }
}
#[test]
fn a_shutdown_before_tension_cancels_the_unfinished_winding() {
    let mut g = furnace_trial();
    g.wind_up(0, Pattern::Haul, 0);
    let drive = g.enemies[0].id;
    assert!(!g.hazards[0].survives_shutdown(drive, 968));
    assert!(!g.hazards[0].survives_shutdown(drive, 983));
    g.tick = 967;
    g.team[0].hp = 0;
    g.team[0].pos = V(11., 40.);
    g.impacts();
    assert_eq!(g.hazards[0].a, V(14., 11.));
    assert!(g.hazards[0].survives_shutdown(drive, 984));
}

#[test]
fn landing_announcement_covers_the_full_wreck_with_a_walkable_lane() {
    for i in 0..96 {
        let theta = i as f32 * 0.06545;
        let bearing = V(theta.cos(), theta.sin());
        for lane in DIRS {
            let mut g = arena();
            g.setup.boss = 3;
            g.spawn(35, lane * 26.51, None, 1, 2000);
            g.enemies[0].face = bearing;
            g.enemies[0].hp = 1060;
            g.tick = 20;
            g.think();
            let body = g.enemies[0].hull.as_deref().unwrap();
            let lane =
                g.hazards.iter().find(|h| h.pattern == Pattern::Keel && h.shape == Shape::Line).unwrap();
            assert!(g.enemies[0].wreck().is_none());
            for k in 0..9 {
                let p = body.0[k];
                assert!(p.len() <= 46.03, "dock edge at {p:?}");
                assert!(lane.covers(p), "no warning for {p:?} in {lane:?}");
                let inward = (body.0[(k + 1) % 9] - p).perpendicular();
                for corner in body.0 {
                    assert!((corner - p).dot(inward) >= -0.01);
                }
            }
        }
    }
}
fn stranded() -> Game {
    let mut g = arena();
    g.setup.boss = 3;
    g.spawn(35, V::ZERO, None, 1, 12000);
    g.enemies[0].face = V(-0.941144, 0.338005);
    g.enemies[0].hp = 6360;
    for _ in 0..78 {
        g.tick += 1;
        g.think();
    }
    g.hazards.clear();
    g
}
#[test]
fn fall_finishes_over_the_forecast_and_does_not_entomb_downed_pilots() {
    let mut g = arena();
    g.setup.boss = 3;
    g.spawn(35, V(25.41, 0.), None, 1, 12000);
    g.enemies[0].face = V(0.338005, 0.941144);
    g.enemies[0].hp = 6360;
    g.tick = 32;
    g.think();
    let slot = g.hazards.iter().find(|h| h.pattern == Pattern::Keel && h.shape == Shape::Low).unwrap().a;
    assert!(g.enemies[0].pos.dist(slot) > 9.);
    for j in 1..=69 {
        let old = g.enemies[0].pos;
        g.tick += 1;
        g.think();
        let e = &g.enemies[0];
        assert!(old.dist(e.pos) < 0.25);
        assert_eq!(e.wreck().is_some(), j == 69);
    }
    let e = &g.enemies[0];
    assert!(e.pos.dist(slot) < 0.008);
    g.team[0].pos = e.pos;
    g.team[0].hp = 0;
    g.team[1].pos = slot + V(18., 0.);
    g.separate();
    let hull = g.enemies[0].wreck().unwrap();
    assert!(hull.distance(g.team[0].pos) > 0.998);
    assert!(hull.distance(g.team[1].pos) > 0.716);
    let frame = serde_json::to_value(g.frame()).unwrap();
    let view = &frame["enemies"][0];
    assert_eq!(view["hull"], json!(hull));
    assert_eq!(view["contact"], json!(g.team.each_ref().map(|p| hull.closest(p.pos).cm())));
}
#[test]
fn every_class_can_reach_the_bow_and_stern_at_the_reported_contact() {
    use crate::preview::PreviewRequest;
    let g0 = stranded();
    for class in 0..6 {
        for at in [V(0., 36.5), V(9., -31.4), V(-18.7, 2.), V(16.3, 2.)] {
            let mut g = g0.clone();
            g.team[0] = Player::new(0, class);
            let p = &mut g.team[0];
            p.pos = at;
            p.base = 0.;
            let e = &g.enemies[0];
            let cmd = Input { op: Op::Primary, target: Some(e.id), ..idle() };
            let (aim, r) = e.contact(p.pos);
            assert!(r == 0. && aim.dist(at) < 3.);
            let frame = json!({"actor":p.public(),"arena":true,"tick":g.tick,"enemies":[e.public([true;3])],"action":cmd});
            let preview = serde_json::from_value::<PreviewRequest>(frame).unwrap().project().unwrap();
            g.begin(0, cmd);
            assert_eq!(g.team[0].cast.unwrap().pos, aim.snap());
            assert_eq!(preview[0].cast.unwrap().pos, aim.snap());
            let hp = g.enemies[0].hp;
            for _ in 0..20 {
                g.tick += 1;
                g.update_player(0, &cmd);
            }
            assert!(g.enemies[0].hp < hp, "class {class} could not hit at {at:?}");
        }
    }
}
#[test]
fn a_free_aim_ray_can_hit_the_edge_but_not_an_empty_corner_of_the_dock() {
    let g = stranded();
    let h = g.enemies[0].wreck().unwrap();
    let a = V(16., 28.);
    assert!(h.beam(a, V(-1., 0.), 16., 0.65).is_some());
    assert!(h.beam(a, V(-1., 0.), 9., 0.65).is_none());
    assert!(h.beam(a, V(0., -1.), 17., 0.65).is_none());
    assert!(h.beam(a, V(-1., 0.), 31., 0.).unwrap() > 11.);
    for &v in &h.0 {
        let start = v + v.unit() * 3.;
        let t = h.beam(start, -v.unit(), 3.01, 0.3).unwrap();
        assert!((0.3 - h.distance(start - v.unit() * t)).abs() < 0.005);
        let foot = h.separate(v, 0.72);
        assert!(h.distance(foot) > 0.716);
    }
}

#[test]
fn steam_vents_only_open_on_release_and_only_expose_local_armour() {
    let mut g = stranded();
    g.team[0].pos = V(-18.7, 2.);
    g.team[1].pos = V(16.3, 2.);
    g.team[2].pos = V(0., 36.5);
    g.wind_up(0, Pattern::Blowdown, 0);
    let h = g.hazards[0];
    let point = g.enemies[0].contact(g.team[0].pos).0;
    assert_eq!(h.a, point.cm());
    assert!(h.covers(g.team[0].pos));
    assert!(!h.covers(g.team[1].pos));
    assert_eq!(g.hazards[2].shape, Shape::Low);
    g.tick = h.impact - 1;
    g.impacts();
    assert!(g.enemies[0].vent.is_none());
    g.tick += 1;
    g.impacts();
    assert_eq!(g.enemies[0].vent, Some((h.a, 9., g.tick + 96)));
    let strike = |mut round: Game, at: V, open: bool| {
        round.team[0] = Player::new(0, 0);
        round.team[0].pos = at;
        if !open {
            round.enemies[0].vent = None;
        }
        let initial = round.enemies[0].hp;
        let cmd = Input { op: Op::Primary, target: Some(round.enemies[0].id), ..idle() };
        round.begin(0, cmd);
        for _ in 0..20 {
            round.tick += 1;
            round.update_player(0, &cmd);
        }
        (initial - round.enemies[0].hp, round.enemies[0].stability)
    };
    let a = V(-18.7, 2.);
    let b = V(16.3, 2.);
    let (closed, normal) = strike(g.clone(), a, false);
    let (breach, damaged) = strike(g.clone(), a, true);
    assert!(closed > 0 && breach * 10 > closed * 13 && damaged + 12 == normal);
    assert_eq!(strike(g.clone(), b, true), strike(g.clone(), b, false));
    g.tick += 96;
    g.think();
    assert!(g.enemies[0].vent.is_none());
}

#[test]
fn ruptured_sleeves_announce_one_fixed_bearing_per_active_pilot() {
    let mut g = arena();
    g.setup.boss = 4;
    g.spawn(36, V::ZERO, None, 0, 1000);
    g.enemies[0].phase = 2;
    g.team[2].pos = V(0., -43.);
    g.team[0].pos = V(19., 0.);
    g.team[0].velocity = V(0., 11.);
    g.team[1].hp = 0;
    g.secondary_pressure();
    assert_eq!(g.hazards.len(), 2);
    let far = g.hazards[0];
    let near = g.hazards[1];
    assert_eq!((far.port, near.port), (Some(0), Some(1)));
    assert!(far.covers(g.team[2].pos) && !far.covers(g.team[0].pos));
    assert!(near.covers(V(19., 4.17)) && !near.covers(g.team[0].pos));
    assert!(near.impact >= far.impact + 10);
    g.team[2].pos = V(18., 0.);
    g.tick = far.impact;
    g.impacts();
    assert_eq!(far.b, g.hazards[0].b);
    assert_eq!(g.team[2].hp, g.team[2].max_hp);
}

#[test]
fn every_night_opens_a_different_instrument_with_a_real_commitment() {
    let mut patterns = BTreeSet::new();
    for kind in RANK_NIGHT..FINAL {
        let mut g = arena();
        g.stage = Stage::Night2;
        g.spawn(kind, V::ZERO, None, weakness(kind), 1000);
        g.enemies[0].hp = 530;
        g.team[0].pos = V(23., 22.);
        g.team[1].pos = V(-18., 25.);
        g.team[2].pos = V(31., -11.);
        g.think();
        let e = &g.enemies[0];
        let pattern = e.pattern.unwrap();
        assert!(patterns.insert(format!("{pattern:?}")));
        assert_eq!(pattern, Design::for_kind(kind, 2).moves[0]);
        assert_eq!(e.change, 77);
        assert_eq!(e.charge, 43);
        let n = g.hazards.len();
        assert!((2..=7).contains(&n));
        assert!(g.hazards.iter().all(|h| h.start == 0 && h.impact >= 43 && h.pattern == pattern));
        assert_eq!(g.hazards.iter().map(|h| h.impact).min(), Some(43));
        assert!(g.hazards.iter().any(|h| (h.impact..=h.end).any(|t| h.active_at(g.team[0].pos, t))));
        for i in 1..=77 {
            g.tick = i;
            g.think();
            let e = &g.enemies[0];
            assert_eq!(e.change, 77 - i);
            assert_eq!(e.charge, 43u32.saturating_sub(i));
            assert_eq!(e.pattern, Some(pattern));
        }
        assert!(g.enemies[0].cooldown > 0);
    }
    assert_eq!(patterns.len(), 12);
}

#[test]
fn opposing_rail_wheels_occupy_only_the_active_length() {
    let mut g = arena();
    g.stage = Stage::Night1;
    g.spawn(30, V::ZERO, None, 1, 1000);
    g.team[0].pos = V(0., 35.);
    g.wind_up(0, Pattern::Crossing, 0);
    assert_eq!(g.hazards.len(), 3);
    for h in &g.hazards {
        assert!(h.active_at(h.a, h.impact) && !h.active_at(h.b, h.impact));
        assert!(h.active_at(h.b, h.end) && !h.active_at(h.a, h.end));
        assert!(!h.survives_shutdown(h.source, h.impact));
        for i in 0..100 {
            let x = h.a + (h.b - h.a) * (i as f32 / 100.);
            assert!((h.impact..=h.end).any(|t| h.active_at(x, t)));
        }
    }
}

#[test]
fn a_physical_shield_cannot_block_through_a_deck_or_under_the_hull() {
    let mut g = arena();
    g.spawn(20, V(0., -10.), None, 0, 1000);
    let id = g.enemies[0].id;
    g.begin(0, Input { target: Some(id), ..pilot(Op::Secondary) });
    let mut h = disk(id, 0);
    assert_eq!(g.brace(1, &h), Some(0));
    g.team[1].base += 6.;
    assert_eq!(g.brace(1, &h), None);
    g.team[1].base -= 6.;
    g.reinforce(0, 1, 12, 48);
    for shape in [Shape::Low, Shape::Pool] {
        h.shape = shape;
        assert_eq!(g.brace(0, &h), None);
        g.hurt(1, 24, Some(&h));
    }
    assert_eq!(g.team[1].stats.taken, 36);
    assert_eq!(g.team[0].stats.ally_prevented, 12);
    assert_eq!(g.team[0].counter, 0);
}

#[test]
fn group_tools_require_reachable_allies_at_release() {
    for (class, op) in [(0, Op::Skill), (0, Op::Ultimate), (5, Op::Secondary), (5, Op::Ultimate)] {
        let mut g = arena();
        g.team[0] = Player::new(0, class);
        for p in &mut g.team {
            p.base = 0.;
            p.pos = V::ZERO;
        }
        g.team[1].hp -= 60;
        let start = g.team[1].hp;
        g.begin(0, Input { ally: Some(1), ..pilot(op) });
        g.team[1].base += 7.;
        for _ in 0..42 {
            g.tick += 1;
            g.update_player(0, &idle());
        }
        assert_eq!(g.team[1].hp, start);
        assert_eq!(g.team[1].shield(), 0);
        if op != Op::Secondary {
            assert!(g.team[2].shield() > 0);
        }
    }
}

#[test]
fn field_taps_spend_the_last_group_pulse_without_drifting_the_clock() {
    for (offset, base, release, hit, charged) in [
        (5., 0., 30, true, true),
        (5.01, 0., 30, true, false),
        (2., 5.01, 30, true, false),
        (3., 0., 149, true, true),
        (3., 0., 150, true, false),
        (0., 0., 70, false, true),
    ] {
        let mut g = arena();
        g.team[1].hp -= 49;
        g.team[2].zone = Some((V(6. - offset, 0.), 181, base, 0));
        g.spawn(3, V(6., -12.), None, 2, 1000);
        for tick in 1..=181 {
            g.tick = tick;
            if tick + 6 == release {
                let aim = V(6., if hit { -10. } else { 10. });
                g.begin(2, Input { aim: Some(aim), ..pilot(Op::Primary) });
            }
            g.update_player(2, &idle());
            if tick == release {
                let shot = g.events.iter().find(|e| e["kind"] == "strike").unwrap();
                assert_eq!(
                    shot.get("tap").is_some(),
                    charged,
                    "offset={offset} release={release} shot={shot} zone={:?} at {:?} height {}",
                    g.team[2].zone,
                    g.team[2].pos,
                    g.team[2].height()
                );
                assert_eq!(g.team[2].stats.taps, u32::from(charged));
                assert_eq!(
                    g.enemies[0].hp,
                    if !hit {
                        1000
                    } else if charged {
                        964
                    } else {
                        984
                    }
                );
                assert_eq!(g.team[2].zone.unwrap().1, if charged { 151 } else { 181 });
            }
            let scheduled = if base > 5. {
                0
            } else if charged {
                5
            } else {
                6
            };
            assert_eq!(g.team[2].stats.ally_repairs, 5 * (tick / 30).min(scheduled));
        }
        assert!(g.team[2].zone.is_none());
    }
}

#[test]
fn metre_and_interval_boundaries_survive_kinematic_quantization() {
    for i in -480..=480 {
        let point = V(i as f32, -i as f32);
        assert_eq!(point.snap(), point);
        for k in [4., 5., 6., 9., 13., 19.] {
            assert_eq!((point + V(k, 0.)).snap().dist(point.snap()), k);
        }
    }
    for i in -480_000..=480_000 {
        let point = V(i as f32 / 1000., -i as f32 / 1000.);
        assert_eq!(point.snap(), point);
    }
}

#[test]
fn brace_cover_is_bounded_by_the_plate_and_direction() {
    let mut g = arena();
    g.spawn(2, V(0., -10.), None, 1, 400);
    let id = g.enemies[0].id;
    g.begin(0, Input { target: Some(id), ..pilot(Op::Secondary) });
    let front = disk(id, 2);
    for (p, in_lee) in [
        (V(0., -2.), false),
        (V(-3.2, 1.), false),
        (V(0., 6.01), false),
        (V(3., 0.), true),
        (V(0., 6.), true),
        (V(-2.7, 4.), true),
    ] {
        g.team[1].pos = p;
        assert_eq!(g.brace(1, &front).is_some(), in_lee, "{p:?}");
    }
}

#[test]
fn one_precision_evade_recovers_the_lunge_and_part_of_its_cost() {
    for elapsed in [1, 5, 6, 11] {
        let mut g = arena();
        g.team[0].class = 1;
        g.team[0].equip(15);
        g.begin(0, pilot(Op::Dodge));
        for _ in 0..elapsed {
            g.tick += 1;
            g.update_player(0, &idle());
        }
        g.team[0].cd[2] = 77;
        let before = g.team[0].energy;
        for i in 0..3 {
            g.hurt(0, 30, Some(&disk(i, 0)));
        }
        let expected = if elapsed <= 5 { (before + 13, 0) } else { (before, 36) };
        assert_eq!((g.team[0].energy, g.team[0].cd[2]), expected);
        assert_eq!(g.team[1].shield(), 16);
        assert_eq!(
            g.events.iter().filter(|e| e.get("refund").is_some()).count(),
            usize::from(elapsed <= 5)
        );
    }
}

#[test]
fn shells_recoil_only_after_departure_and_the_fringe_does_not_breach_armour() {
    for (op, kick) in [(Op::Primary, 11.), (Op::Secondary, 18.), (Op::Skill, 10.), (Op::Ultimate, 24.)] {
        let mut g = arena();
        g.team[0].class = 3;
        let ability = g.team[0].ability(content::button(op).unwrap());
        let aim = V(0., -15.);
        let reach = ability.area;
        g.spawn(3, aim, None, 2, 1000);
        g.spawn(3, aim + V(reach, 0.), None, 2, 1000);
        g.begin(0, Input { aim: Some(aim), ..pilot(op) });
        for _ in 0..ability.wind {
            g.tick += 1;
            g.update_player(0, &idle());
        }
        assert_eq!(g.team[0].pos, V::ZERO);
        let (direct, fringe) = (&g.enemies[0], &g.enemies[1]);
        assert!(direct.hp < fringe.hp && fringe.hp < 1000);
        assert_eq!(direct.vulnerable > 0, op == Op::Skill);
        assert_eq!(fringe.vulnerable, 0);
        assert!(g
            .events
            .iter()
            .any(|e| e["kind"] == "hit" && e["glancing"] == true && e["id"] == fringe.id));
        for _ in 0..8 {
            g.tick += 1;
            g.update_player(0, &idle());
        }
        assert!(g.team[0].pos.dist(V(0., 4. * kick / 30.)) < 0.005);
    }
}

#[test]
fn station_has_a_service_floor_and_heavies_only_yield_one_kit() {
    let mut g = Game::new(setup(90031));
    let station = g.sites.iter().find(|s| s.kind == SiteKind::Station).unwrap();
    let (n, at) = (station.id, station.pos);
    for (i, p) in g.team.iter_mut().enumerate() {
        p.pos = at + V([18., 18.02, 4.][i], 0.);
        p.base = surface(at) + [8., 0., 8.5][i];
        p.kits = 0;
        p.hp = 1;
    }
    g.clear(n);
    assert_eq!(g.team.each_ref().map(|q| (q.hp, q.kits)), [(136, 2), (1, 0), (1, 0)]);
    for (kits, after) in [([2, 1, 0], [2, 2, 0]), ([1, 1, 1], [2, 1, 1]), ([4; 3], [4; 3])] {
        let field = g.sites.iter().find(|s| s.kind == SiteKind::Field && !s.cleared).unwrap();
        let (n, at) = (field.id, field.pos);
        for (i, p) in g.team.iter_mut().enumerate() {
            p.pos = at + V([3., 32., 32.1][i], 0.);
            p.kits = kits[i];
            p.hp = 1;
        }
        g.clear(n);
        assert_eq!(g.team.each_ref().map(|q| q.kits), after);
        assert_eq!(g.team.each_ref().map(|q| q.hp), [1; 3]);
    }
}

#[test]
fn overlapping_plates_earn_their_own_counter_and_shelter_from_the_front() {
    let mut g = arena();
    g.spawn(20, V(0., -10.), None, 0, 1000);
    let h = disk(g.enemies[0].id, 0);
    for (i, p) in g.team.iter_mut().enumerate() {
        p.guard = if i == 2 { 0 } else { 18 };
        p.face = V(0., -1.);
        p.pos = V(i as f32, [0., -1., 3.][i]);
    }
    for i in 0..3 {
        assert_eq!(g.brace(i, &h), Some(i.min(1)))
    }
    g.team.swap(0, 1);
    assert_eq!(g.brace(2, &h), Some(0));
    g.hurt(1, 40, Some(&h));
    assert_eq!(g.team[0].counter, 0);
    assert_eq!(g.team[1].counter, 44);
}

#[test]
fn escorts_drive_physical_sectors_that_retract_when_open_or_staggered() {
    let fire = |leader, dx, down, vulnerable| {
        let mut g = arena();
        g.spawn(leader, V::ZERO, Some(3), 2, 1800);
        g.enemies[0].face = V(0., 1.);
        g.enemies[0].vulnerable = vulnerable;
        g.spawn(2, V(15., 0.), Some(3), 0, 900);
        g.spawn(1, V(-15., 0.), Some(4), 0, 900);
        g.enemies[1].break_left = down;
        let id = g.enemies[0].id;
        let p = V(dx, 0.);
        g.team[0].pos = p;
        g.begin(0, Input { target: Some(id), ..pilot(Op::Primary) });
        let before = g.enemies[0].stability;
        for _ in 0..24 {
            g.tick += 1;
            g.update_player(0, &idle());
        }
        let hit = g.events.iter().find(|h| h["kind"] == "hit" && h["id"] == id).unwrap();
        let e = &g.enemies[0];
        (hit["guarded"] == true, 1800 - e.hp, before - e.stability)
    };
    for leader in [12, 17, FIRST_PLANT] {
        let d = Design::for_kind(leader, 1).radius + 2.;
        let (block, protected, load) = fire(leader, d, 0, 0);
        let (unguarded, back, force) = fire(leader, -d, 0, 0);
        assert!(block && !unguarded);
        assert!((back as f32 * 0.36 - protected as f32).abs() < 1.);
        assert_eq!(load, force * 2 / 5);
        assert_eq!(fire(leader, d, 18, 0), (false, back, force));
        assert!(!fire(leader, d, 0, 12).0);
    }
}

#[test]
fn shutter_bearings_are_public_without_sending_hidden_escort_telemetry() {
    let mut g = Game::new(setup(21));
    g.enemies.clear();
    g.spawn(12, V::ZERO, Some(3), 0, 1100);
    g.spawn(0, V(22., 0.), Some(3), 1, 120);
    for p in &mut g.team {
        p.pos = V(-55., 0.);
    }
    let frame = serde_json::to_value(g.frame()).unwrap();
    let v = frame["enemies"].as_array().unwrap();
    assert_eq!(v.len(), 1);
    assert_eq!(v[0]["vanes"], 0x803);
    g.enemies[1].pos = V(0., 31.);
    assert_eq!(g.vanes(&g.enemies[0]), 0x1c);
    g.enemies[1].pos = V(0., 33.);
    assert_eq!(g.vanes(&g.enemies[0]), 0);
    g.enemies[1].pos = V(0., 29.);
    g.enemies[1].base = g.enemies[0].base + 9.05;
    assert_eq!(g.vanes(&g.enemies[0]), 0);
}

#[test]
fn restart_keeps_the_whole_punish_and_warns_once_per_break() {
    for kind in RANK_NIGHT..MODULE {
        for phase in 1..=2 {
            let mut g = arena();
            g.spawn(kind, V(0., -15.), None, 1, 5000);
            let major = &mut g.enemies[0];
            major.break_left = 110;
            major.phase = phase;
            major.cooldown = 17;
            major.charge = 0;
            if kind < FINAL {
                g.stage = Stage::Night2;
            }
            if kind == 33 && phase == 2 {
                major.relays = Some([Some(V(10., -5.)), None, Some(V(30., 0.))]);
            }
            g.tick = 50;
            for k in 1..=110 {
                g.tick += 1;
                g.think();
                let fronts = g.hazards.iter().filter(|h| h.pattern == Pattern::Recoil).count();
                assert_eq!(fronts, usize::from(k >= 87));
                assert_eq!(g.enemies[0].break_left, 110 - k);
                assert_eq!(g.enemies[0].cooldown, 17);
            }
            let h = g.hazards.first().unwrap();
            assert_eq!(h.impact - h.start, 30);
            assert_eq!(h.impact, g.tick + 7);
            assert_eq!(h.shape, Shape::Low);
            assert!(g.hazards.iter().all(|h| h.impact > g.tick));
            if phase == 2 && kind >= FINAL && kind != 34 {
                assert!(g.hazards.len() > 1);
            }
            for d in 1..=38 {
                let p = h.a + V(0., d as f32);
                assert!((h.impact..=h.end).any(|at| h.active_at(p, at)));
            }
            let t = h.impact;
            for p in &mut g.team {
                p.pos = V(0., -3.);
                p.invuln = 0
            }
            let before = g.team[0].hp;
            g.team[0].lift = 1.52;
            g.team[2].invuln = 25;
            g.tick = t;
            for _ in 0..18 {
                g.impacts();
                g.tick += 1;
            }
            assert_eq!(g.team[0].hp, before);
            assert!(g.team[1].hp < g.team[1].max_hp);
            assert_eq!(g.team[2].hp, g.team[2].max_hp);
        }
    }
}

#[test]
fn live_energy_costs_include_plates_springs_and_hot_feed() {
    for class in 0..6 {
        for (items, dodge) in [(vec![], 27), (vec![3], 19), (vec![5], 32), (vec![3, 5, 10], 24)] {
            let mut g = arena();
            let p = &mut g.team[0];
            p.class = class;
            p.gear = items;
            let a = pilot(Op::Dodge);
            let cost = ability(class, 0).cost + if p.has(10) { 3 } else { 0 };
            let observation = json!(g.frame());
            let charges = &observation["team"][0]["cost"];
            assert_eq!(charges[0], cost);
            assert_eq!(charges[4], dodge);
            g.team[0].energy = dodge - 1;
            assert_eq!(g.illegal(0, &a), Some("energy"));
            g.team[0].energy = dodge;
            assert_eq!(g.illegal(0, &a), None);
            g.begin(0, a);
            assert_eq!(g.team[0].energy, 0);
        }
    }
}

#[test]
fn compact_first_load_and_night_allowance_reward_visiting_a_station() {
    for profile in [Profile::Compact, Profile::Agent, Profile::Local] {
        let mut g = Game::new(Setup { profile, ..setup(919) });
        let compact = profile == Profile::Compact;
        assert_eq!(g.team[0].kits, if compact { 2 } else { 3 });
        for stage in [Stage::Day2, Stage::Prepare] {
            for (p, k) in g.team.iter_mut().zip([0, 1, 2]) {
                p.kits = k;
            }
            g.enter(stage);
            assert_eq!(g.team.each_ref().map(|p| p.kits), if compact { [1, 2, 2] } else { [1, 2, 3] });
        }
        for (p, k) in g.team.iter_mut().zip([3, 0, 4]) {
            p.kits = k;
        }
        g.enter(Stage::Final);
        assert_eq!(g.team.each_ref().map(|p| p.kits), [3, 0, 4]);
    }
}

#[test]
fn a_tractor_stops_on_the_near_side_of_its_own_chassis() {
    let mut g = arena();
    g.spawn(34, V::ZERO, None, 1, 5000);
    let body = &mut g.enemies[0];
    body.aggro = true;
    let id = body.id;
    let range = body.radius + 0.72;
    g.team[0].pos = V(-range - 1., 0.);
    g.team[1].pos = V(0., 32.);
    g.team[2].pos = V(10., 32.);
    let mut h = disk(id, 1);
    h.radius = 20.;
    h.pull = 11.;
    h.pattern = content::Pattern::Tractor;
    g.tick = h.impact;
    g.hazards.push(h);
    g.impacts();
    assert_eq!(g.team[0].pos, V(-range - 1., 0.));
    assert!(g.team[0].impulse.is_some());
    assert!(json!(g.frame())["team"][0]["impulse"].is_array());
    for _ in 0..20 {
        let from = g.team[0].pos;
        g.tick += 1;
        g.update_player(0, &idle());
        g.separate();
        let to = g.team[0].pos;
        assert!(to.dist(from) < 0.96);
        assert!(to.0 <= 0.001 - range);
    }
    assert!(g.team[0].impulse.is_none());
    assert!((g.team[0].pos.0 + range).abs() < 0.002);
    assert!(json!(g.frame())["team"][0].get("impulse").is_none());
}

#[test]
fn pressure_pushes_have_a_bounded_stroke_and_invulnerability_stops_them() {
    let mut g = arena();
    let mut h = disk(12, 2);
    h.radius = 10.;
    h.pull = -4.;
    g.tick = h.impact;
    g.team[1].invuln = 12;
    g.hazards.push(h);
    g.impacts();
    assert!(g.team[1].impulse.is_none());
    assert_eq!(g.team[2].impulse, Some(V(4., 0.)));
    for _ in 0..20 {
        g.tick += 1;
        g.update_player(2, &idle());
    }
    assert!(g.team[2].impulse.is_none());
    assert!((g.team[2].pos.0 - 10.).abs() < 0.002);
}

#[test]
fn sealed_relays_choose_one_carrier_and_are_never_an_ordinary_drop() {
    let g = Game::new(setup(27561));
    let s = g.sites.iter().find(|s| s.stock == Some(11)).unwrap();
    for seat in 0..3 {
        let mut q = g.clone();
        let winner = (seat + 1) % 3;
        q.team[seat].pos = s.pos;
        q.team[seat].equip(11);
        q.team[winner].pos = s.pos + V(1., 1.);
        q.team[(seat + 2) % 3].pos = s.pos + V(2., 2.);
        q.clear(s.id);
        for (i, p) in q.team.iter().enumerate() {
            assert_eq!(p.offer.unwrap().contains(&11), i == winner);
        }
        q.team[winner].equip(11);
        for _ in 0..100 {
            q.offer((seat + 2) % 3, 1);
            assert!(!q.team[(seat + 2) % 3].offer.unwrap().contains(&11));
        }
    }
}

#[test]
fn an_uncut_loose_cable_keeps_its_remaining_integrity_at_the_departure_point() {
    for phase in [1, 2] {
        for hp in [0, 28, 206] {
            let mut g = planted(phase);
            let start = g.enemies[0].pos;
            g.enemies[1].hp = hp;
            g.tick = g.hazards[1].impact;
            g.think();
            let post = g.enemies.iter().find(|e| e.kind == SPOOL);
            assert_eq!(post.is_some(), hp > 0 && phase == 2);
            if let Some(post) = post {
                assert_eq!((post.pos, post.hp, post.max_hp), (start, hp, 206));
                assert!(post.change > 0);
            }
        }
    }
}

#[test]
fn spools_retain_two_returns_and_never_a_third() {
    let mut g = planted(2);
    for n in 0..3 {
        if n > 0 {
            g.enemies[0].pos = V(-16., 13. * n as f32);
            g.wind_up(0, Pattern::Tension, 0);
        }
        g.tick = g.enemies[0].timing[1];
        g.think();
    }
    let posts = g.enemies.iter().filter(|e| e.kind == SPOOL).map(|e| e.pos).collect::<Vec<_>>();
    assert_eq!(posts, vec![V(-16., 13.), V(-16., 26.)]);
    assert!(g.events.iter().any(|s| s["kind"] == "unwind"));
}

#[test]
fn paired_return_is_live_until_the_second_mount_fails_or_is_crushed() {
    for mode in 0..3 {
        let mut g = arena();
        g.setup.boss = 5;
        g.spawn(37, V(21., 0.), None, 0, 12000);
        g.enemies[0].phase = 2;
        g.spawn(SPOOL, V(-18., 0.), None, 2, 190);
        g.spawn(SPOOL, V(-2., 13.), None, 2, 100);
        g.wind_up(1, Pattern::Tripline, 0);
        assert_eq!(g.hazards.len(), 2);
        let pair = g.enemies[2].id;
        let h = g.hazards[1];
        assert_eq!(h.feed, Some(pair));
        assert_eq!(g.hazards[0].guide, Some((0, h.impact - 16 - 19)));
        assert_eq!(h.guide, Some((0, h.impact - 19)));
        g.tick = h.impact;
        if mode == 0 {
            g.enemies[0].pos = V(-2., 14.);
        }
        if mode == 1 {
            g.enemies[2].hp = 0;
        }
        if mode == 2 {
            g.enemies[1].hp = 0;
        }
        g.think();
        assert_eq!(g.hazards.len(), usize::from(mode != 2));
        assert_eq!(g.events.iter().any(|event| event["kind"] == "overrun"), mode == 0);
        assert_eq!(g.enemies[0].vulnerable > 0, mode == 0);
        assert!(!g.hazards.iter().any(|h| h.feed == Some(pair)));
    }
}

#[test]
fn a_blade_or_shield_must_face_the_reel_in_the_locked_window() {
    for (class, op, align, offset, should_cut) in [
        (0, Op::Secondary, true, -18, true),
        (1, Op::Primary, true, -19, false),
        (1, Op::Primary, true, 0, true),
        (0, Op::Primary, true, 1, false),
        (1, Op::Primary, false, -2, false),
        (2, Op::Primary, true, -5, false),
    ] {
        let mut g = arena();
        g.setup.boss = 5;
        g.spawn(SPOOL, V(-18., 0.), None, 2, 160);
        g.wind_up(0, Pattern::Tripline, 0);
        g.team[0].class = class;
        let aim = if align { g.enemies[0].pos } else { V(14., 0.) };
        g.begin(0, Input { aim: Some(aim), ..pilot(op) });
        let c = g.team[0].cast.as_mut().unwrap();
        c.elapsed = c.wind.max(1);
        g.tick = (g.hazards[0].impact as i32 + offset) as u32;
        g.shear_lines();
        assert_eq!(g.enemies[0].hp == 0, should_cut);
        assert_eq!(g.hazards.is_empty(), should_cut);
        assert_eq!(g.team[0].stats.damage, if should_cut { 160 } else { 0 });
        assert_eq!(g.events.iter().any(|e| e["kind"] == "shear"), should_cut);
    }
}

#[test]
fn a_rim_pull_tracks_the_announced_motion_all_the_way_to_its_public_endpoint() {
    for x in 0..32 {
        let a = x as f32 * std::f32::consts::TAU / 32.;
        let axis = V(a.sin(), a.cos());
        for start in [0., 14., 27., 34., 39.] {
            let mut g = arena();
            g.setup.boss = 5;
            g.spawn(37, (axis * start).snap(), None, 0, 12000);
            let vault = &mut g.enemies[0];
            vault.phase = 2;
            vault.radius = Design::for_kind(37, 2).radius;
            g.team[0].pos = axis * 51.;
            g.wind_up(0, Pattern::Tension, 0);
            let line = g.hazards[1];
            for frame in 1..=line.end {
                g.tick = frame;
                g.think();
                if frame < line.impact {
                    continue;
                }
                let u = (frame - line.impact) as f32 / (line.end - line.impact) as f32;
                let predicted = line.a + (line.b - line.a) * u;
                assert!(predicted.dist(g.enemies[0].pos) < 0.02);
            }
        }
    }
}

fn raised_lens(bearing: usize) -> Game {
    let mut g = arena();
    g.setup.boss = 2;
    g.spawn(34, V::ZERO, None, 0, 20000);
    g.enemies[0].phase = 2;
    g.enemies[0].radius = Design::for_kind(34, 2).radius;
    g.tick = FINAL_AUX_TICKS * 2;
    g.team[0].pos = vanes::NORMALS[bearing] * 33.;
    g.secondary_pressure();
    g
}

#[test]
fn each_open_lens_declares_the_actual_armour_and_the_single_return() {
    for i in 0..12 {
        let g = raised_lens(i);
        let lens = *g.hazards.iter().find(|h| h.pattern == Pattern::Lens).unwrap();
        assert_eq!(lens.port.unwrap() as usize, (i + 6) % 12);
        assert_eq!(g.vanes(&g.enemies[0]).count_ones(), 5);
        for j in 0..12 {
            let mut s = g.clone();
            s.tick += 9;
            let from = vanes::NORMALS[j] * 14.;
            assert_eq!(lens.covers(from), g.guarded(&g.enemies[0], from));
            s.short_lens(2, 0, from);
            let open = j == (i + 6) % 12;
            assert_eq!(s.vanes(&s.enemies[0]) == 0, open);
            assert_eq!(s.enemies[0].vulnerable > 0, open);
            assert_eq!(s.hazards.len(), if open { 1 } else { 2 });
            assert_eq!(s.hazards[0].pattern, Pattern::Pulse);
        }
    }
}

#[test]
fn the_opposing_contact_requires_a_primary_hit_before_the_shot_passes() {
    for (op, inside, offset, power) in [
        (Op::Primary, true, 0, true),
        (Op::Primary, false, -2, false),
        (Op::Primary, true, -63, false),
        (Op::Primary, true, -62, true),
        (Op::Primary, true, 1, false),
        (Op::Secondary, true, -6, false),
    ] {
        let mut g = raised_lens(0);
        let release = g.hazards.last().unwrap().impact;
        g.team[1].pos = if inside { V(-23., 0.) } else { V(23., 0.) };
        let cast = Input { target: Some(g.enemies[0].id), ..pilot(op) };
        g.begin(1, cast);
        let wind = g.team[1].cast.unwrap().wind;
        g.tick = (release as i32 + offset) as u32 - wind;
        for _ in 0..wind {
            g.tick += 1;
            g.update_player(1, &idle());
        }
        assert_eq!(g.events.iter().any(|e| e["kind"] == "short"), power);
        assert_eq!(g.hazards.iter().all(|h| h.pattern != Pattern::Lens), power);
        assert!(g.team[1].stats.damage > 0);
    }
}
