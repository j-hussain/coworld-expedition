//! Numeric content IDs are stable wire identifiers. Display names live in data/names.json.
use crate::Op;
pub const RANK_NIGHT: u8 = 20;
pub const FINAL: u8 = 32;
pub const MODULE: u8 = 38;
pub const TENDER: u8 = 44;
pub const SCREEN: u8 = 45;
pub const CLAMP: u8 = 46;
pub const FIRST_PLANT: u8 = 47;
pub const LAST_PLANT: u8 = 50;
pub const SPOOL: u8 = 51;
pub fn plant(kind: u8) -> bool {
    (FIRST_PLANT..=LAST_PLANT).contains(&kind)
}
pub fn reconfigures(kind: u8) -> bool {
    (16..38).contains(&kind) || plant(kind)
}
pub fn flanking(kind: u8) -> bool {
    (12..38).contains(&kind) || plant(kind)
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, serde::Serialize)]
#[serde(rename_all = "snake_case")]
pub enum Pattern {
    Cut,
    Slam,
    Beam,
    Mortar,
    Rush,
    Pulse,
    Orbit,
    Lance,
    Crush,
    Mend,
    Salvo,
    Sweep,
    Crossfire,
    Barrage,
    Vents,
    Hammer,
    Grid,
    Chains,
    Split,
    Surge,
    Flood,
    Satellite,
    Furnace,
    Collapse,
    Tractor,
    Wake,
    Arc,
    Seeds,
    Drill,
    Barricade,
    Ricochet,
    Scorch,
    Jettison,
    Link,
    Inversion,
    Keel,
    Capacitor,
    Vortex,
    Fracture,
    Bore,
    Triangulate,
    Winch,
    Broadside,
    Refraction,
    Tension,
    Discharge,
    Traverse,
    Winnow,
    Pour,
    Sluice,
    Backfeed,
    Haul,
    Blowdown,
    Meridian,
    Aperture,
    Parallax,
    Windrow,
    Drawdown,
    Downburst,
    Compactor,
    Trawl,
    Flashover,
    Lockdown,
    Crossing,
    Cascade,
    Recoil,
    Tripline,
    Lens,
}
pub struct Design {
    pub hp: i32,
    pub stability: i32,
    pub radius: f32,
    pub speed: f32,
    pub reach: f32,
    pub gap: u32,
    pub damage: i32,
    pub moves: &'static [Pattern],
}
impl Design {
    pub fn for_kind(kind: u8, phase: u8) -> Self {
        use Pattern::*;
        // Base integrity, poise, footprint, travel, engagement band, recovery, force and ordered cycle.
        type Row = (i32, i32, f32, f32, f32, u32, i32, &'static [Pattern]);
        let (hp, stability, radius, speed, reach, gap, damage, moves): Row = match kind {
            0 => (115, 45, 1.8, 0., 27., 62, 17, &[Beam, Beam, Salvo]),
            1 => (94, 38, 1.25, 7., 11., 38, 13, &[Rush, Cut, Arc]),
            2 => (151, 57, 2.3, 2.5, 24., 56, 14, &[Mortar, Pulse, Beam]),
            3 => (135, 64, 2., 5.8, 5., 42, 16, &[Cut, Sweep, Rush]),
            4 => (113, 51, 1.6, 3.2, 20., 48, 12, &[Flood, Mortar, Surge]),
            5 => (108, 51, 1.7, 3.5, 15., 48, 13, &[Mend, Arc, Mend, Salvo]),
            6 => (189, 91, 2.4, 3.6, 6., 52, 22, &[Slam, Drill]),
            7 => (123, 55, 1.65, 4.7, 16., 55, 17, &[Vents, Chains]),
            8 => (102, 43, 1.5, 6.4, 17., 40, 14, &[Rush, Pulse, Scorch]),
            9 => (182, 87, 2.25, 4.2, 8., 53, 18, &[Barricade, Lance, Slam]),
            10 => (97, 39, 1.35, 8.6, 13., 34, 12, &[Rush, Arc, Ricochet]),
            11 => (126, 45, 1.65, 3., 19., 56, 16, &[Mend, Beam, Mend, Grid]),
            12 => (515, 170, 3.6, 3.7, 28., 39, 20, &[Salvo, Beam, Orbit, Lance]),
            13 => (550, 172, 3.8, 5.3, 16., 41, 22, &[Sweep, Surge, Rush, Seeds]),
            14 => (683, 230, 4.1, 3.8, 14., 49, 25, &[Drill, Chains, Furnace, Slam]),
            15 => (605, 215, 3.7, 4.7, 18., 42, 20, &[Barricade, Ricochet, Grid, Crossfire]),
            16 => (
                1790,
                350,
                5.5,
                4.1,
                26.,
                36,
                26,
                if phase == 1 {
                    &[Grid, Lance, Tractor, Crush]
                } else {
                    &[Satellite, Beam, Crossfire, Barrage]
                },
            ),
            17 => (
                1920,
                320,
                5.8,
                5.7,
                22.,
                30,
                24,
                if phase == 1 { &[Surge, Seeds, Cut, Wake] } else { &[Rush, Orbit, Sweep, Flood] },
            ),
            18 => (
                2300,
                435,
                6.1,
                4.,
                16.,
                38,
                30,
                if phase == 1 {
                    &[Hammer, Vents, Rush, Drill]
                } else {
                    &[Furnace, Chains, Collapse, Scorch]
                },
            ),
            19 => (
                2050,
                380,
                5.5,
                4.7,
                23.,
                33,
                25,
                if phase == 1 {
                    &[Crush, Arc, Barricade, Lance]
                } else {
                    &[Crossfire, Grid, Split, Salvo]
                },
            ),
            20 => (
                1,
                590,
                7.,
                3.6,
                34.,
                31,
                25,
                if phase == 1 {
                    &[Beam, Salvo, Grid, Tractor]
                } else {
                    &[Meridian, Crossfire, Surge, Beam, Satellite, Split]
                },
            ),
            21 => (
                1,
                650,
                7.2,
                6.8,
                26.,
                32,
                26,
                if phase == 1 {
                    &[Orbit, Crush, Lance, Pulse]
                } else {
                    &[Aperture, Arc, Rush, Wake, Orbit, Barrage]
                },
            ),
            22 => (
                1,
                555,
                6.7,
                4.2,
                30.,
                26,
                24,
                if phase == 1 {
                    &[Barrage, Lance, Satellite, Split]
                } else {
                    &[Parallax, Grid, Tractor, Collapse, Crossfire]
                },
            ),
            23 => (
                1,
                585,
                7.1,
                5.7,
                21.,
                30,
                25,
                if phase == 1 {
                    &[Sweep, Seeds, Wake, Rush]
                } else {
                    &[Windrow, Drill, Surge, Cut, Orbit, Flood]
                },
            ),
            24 => (
                1,
                698,
                7.5,
                3.3,
                30.,
                37,
                27,
                if phase == 1 {
                    &[Flood, Crush, Vents, Tractor]
                } else {
                    &[Drawdown, Seeds, Mortar, Surge, Split, Pulse]
                },
            ),
            25 => (
                1,
                620,
                7.9,
                5.6,
                28.,
                34,
                24,
                if phase == 1 {
                    &[Arc, Salvo, Rush, Orbit]
                } else {
                    &[Downburst, Barrage, Wake, Chains, Sweep, Surge]
                },
            ),
            26 => (
                1,
                720,
                8.1,
                4.4,
                19.,
                38,
                29,
                if phase == 1 {
                    &[Drill, Hammer, Slam, Vents]
                } else {
                    &[Compactor, Crush, Tractor, Furnace, Collapse]
                },
            ),
            27 => (
                1,
                675,
                7.,
                5.3,
                24.,
                33,
                28,
                if phase == 1 {
                    &[Chains, Rush, Scorch, Tractor]
                } else {
                    &[Trawl, Sweep, Chains, Wake, Furnace, Split]
                },
            ),
            28 => (
                1,
                655,
                7.7,
                3.9,
                32.,
                37,
                26,
                if phase == 1 {
                    &[Scorch, Salvo, Furnace, Grid]
                } else {
                    &[Flashover, Vents, Barrage, Crossfire, Surge]
                },
            ),
            29 => (
                1,
                664,
                7.6,
                4.6,
                26.,
                32,
                25,
                if phase == 1 {
                    &[Barricade, Lance, Crush, Grid]
                } else {
                    &[Lockdown, Split, Barrage, Hammer, Rush]
                },
            ),
            30 => (
                1,
                560,
                6.8,
                7.5,
                27.,
                27,
                24,
                if phase == 1 {
                    &[Rush, Ricochet, Wake, Cut]
                } else {
                    &[Crossing, Orbit, Rush, Crossfire, Sweep, Lance]
                },
            ),
            31 => (
                1,
                640,
                7.6,
                4.,
                31.,
                36,
                26,
                if phase == 1 {
                    &[Satellite, Tractor, Arc, Split]
                } else {
                    &[Cascade, Collapse, Barricade, Grid, Surge, Salvo]
                },
            ),
            32 => (
                22900,
                920,
                if phase == 1 { 9.6 } else { 7.7 },
                if phase == 1 { 4.5 } else { 8. },
                28.,
                36,
                34,
                if phase == 1 {
                    &[Barrage, Hammer, Bore, Salvo, Crush, Split, Drill]
                } else {
                    &[Rush, Bore, Wake, Crossfire, Rush, Sweep, Lance]
                },
            ),
            33 => (
                18500,
                715,
                7.3,
                4.3,
                38.,
                42,
                30,
                if phase == 1 {
                    &[Orbit, Triangulate, Split, Satellite, Tractor, Grid]
                } else {
                    &[Surge, Split, Crush, Crossfire, Tractor]
                },
            ),
            34 => (
                22900,
                850,
                if phase == 1 { 10. } else { 6.3 },
                3.1,
                39.,
                31,
                33,
                if phase == 1 {
                    &[Refraction, Orbit, Crush, Grid, Beam, Surge]
                } else {
                    &[Collapse, Tractor, Refraction, Split, Arc, Furnace]
                },
            ),
            35 => (
                21100,
                740,
                if phase == 1 { 10.8 } else { 9. },
                if phase == 1 { 7. } else { 0. },
                34.,
                34,
                31,
                if phase == 1 {
                    &[Broadside, Wake, Salvo, Rush, Satellite, Split]
                } else {
                    &[Blowdown, Broadside, Scorch, Chains, Collapse, Blowdown, Vents, Salvo]
                },
            ),
            36 => (
                21900,
                930,
                8.7,
                if phase == 1 { 5.7 } else { 4.4 },
                29.,
                32,
                32,
                if phase == 1 {
                    &[Chains, Winch, Rush, Furnace, Hammer, Wake, Scorch]
                } else {
                    &[Tractor, Winch, Vents, Haul, Surge, Split]
                },
            ),
            37 => (
                23300,
                810,
                if phase == 1 { 13.72 } else { 8.2 },
                if phase == 1 { 0. } else { 9.2 },
                54.,
                35,
                31,
                if phase == 1 {
                    &[Seeds, Tension, Chains, Crush, Split, Flood]
                } else {
                    &[Rush, Tension, Seeds, Sweep, Ricochet, Collapse]
                },
            ),
            38 => (1290, 198, 2.7, 6.5, 23., 80, 19, &[Beam, Pulse]),
            39 => (1270, 207, 2.9, 5.5, 26., 76, 19, &[Mortar, Arc]),
            40 => (1220, 180, 2.6, 7.5, 19., 83, 20, &[Lance, Rush]),
            41 => (1080, 180, 3., 0., 38., 76, 21, &[Salvo, Scorch]),
            42 => (1150, 180, 2.6, 0., 38., 72, 19, &[Vents, Beam]),
            SPOOL => (206, 99, 1.81, 0., 100., 84, 36, &[Tripline]),
            CLAMP => (206, 122, 1.46, 0., 0., 30, 0, &[Tension]),
            47 => (
                2240,
                416,
                6.08,
                2.3,
                34.,
                32,
                27,
                if phase == 1 {
                    &[Traverse, Satellite, Barrage, Lance]
                } else {
                    &[Tractor, Traverse, Crush, Split, Grid]
                },
            ),
            48 => (
                2310,
                391,
                6.25,
                3.6,
                24.,
                31,
                26,
                if phase == 1 {
                    &[Winnow, Sweep, Surge, Seeds]
                } else {
                    &[Arc, Winnow, Rush, Flood, Orbit]
                },
            ),
            49 => (
                2580,
                462,
                6.43,
                3.4,
                24.,
                33,
                30,
                if phase == 1 {
                    &[Pour, Arc, Drill, Chains]
                } else {
                    &[Scorch, Pour, Wake, Hammer, Furnace]
                },
            ),
            50 => (
                2420,
                417,
                6.2,
                2.1,
                26.,
                32,
                26,
                if phase == 1 {
                    &[Sluice, Barricade, Flood, Arc]
                } else {
                    &[Tractor, Sluice, Ricochet, Split, Crossfire]
                },
            ),
            TENDER => (2120, 320, 3.95, 0., 32., 42, 22, &[Mortar, Surge, Arc, Scorch]),
            SCREEN => (2540, 402, 4.2, 0., 34., 32, 24, &[Grid, Lance, Split, Salvo]),
            _ => (810, 185, 2.5, 0., 33., 82, 17, &[Seeds, Mend]),
        };
        Self { hp, stability, radius, speed, reach, gap, damage, moves }
    }
}
// The normal launcher and signature route through a core. The smaller
// implements keep the native drive so a tuned team can still combine
// unlike channels in one attack window.
pub const CHANNEL: [usize; 6] = [2, 2, 1, 0, 1, 1];
pub const RESIDUE: u32 = 116;
pub(crate) const FINAL_AUX_TICKS: u32 = 116;
pub const COUPLE_TICKS: u32 = 36;
pub const COUPLE_FORCE: i32 = 16;
pub fn channel(class: u8, key: usize, gear: &[u8]) -> usize {
    let native = CHANNEL[class as usize];
    if matches!(key, 1 | 2) {
        return native;
    }
    gear.iter().find(|&&id| id < 3).map_or(native, |&id| id as usize)
}
pub const INTEGRITY: [i32; 6] = [206, 141, 136, 166, 147, 151];
#[derive(Clone, Copy, Serialize, Debug)]
pub struct Ability {
    pub wind: u32,
    pub active: u32,
    pub recovery: u32,
    pub cost: i32,
    pub cd: u32,
    pub reach: f32,
    pub power: i32,
    pub force: i32,
    pub area: f32,
}
use serde::Serialize;
pub fn button(op: Op) -> Option<usize> {
    match op {
        Op::Primary => Some(0),
        Op::Secondary => Some(1),
        Op::Skill => Some(2),
        Op::Ultimate => Some(3),
        Op::Dodge => Some(4),
        Op::Jump => Some(5),
        Op::Repair => Some(6),
        _ => None,
    }
}
pub fn ability(class: u8, key: usize) -> Ability {
    let (wind, active, recovery, cost, cd, reach, power, force, area) = match (class, key) {
        (0, 0) => (9, 4, 11, 7, 0, 4.7, 22, 16, 3.2),
        (0, 1) => (1, 31, 4, 15, 52, 5.8, 28, 36, 5.),
        (0, 2) => (10, 6, 12, 23, 198, 10., 43, 50, 6.),
        (0, 3) => (18, 5, 15, 0, 1050, 11., 114, 120, 11.),
        (1, 0) => (5, 4, 7, 6, 0, 4.2, 17, 8, 2.9),
        (1, 1) => (13, 4, 13, 14, 49, 6., 47, 23, 3.8),
        (1, 2) => (4, 7, 9, 22, 131, 13., 56, 28, 3.),
        (1, 3) => (10, 18, 16, 0, 878, 9., 178, 76, 7.),
        (2, 0) => (8, 2, 10, 6, 0, 27., 16, 6, 0.),
        (2, 1) => (27, 2, 17, 16, 65, 38., 57, 16, 0.),
        (2, 2) => (9, 2, 10, 21, 230, 34., 22, 26, 1.),
        (2, 3) => (26, 3, 17, 0, 946, 42., 148, 72, 1.),
        (3, 0) => (17, 3, 15, 10, 0, 24., 31, 21, 4.8),
        (3, 1) => (26, 4, 21, 22, 87, 29., 62, 41, 7.5),
        (3, 2) => (11, 3, 17, 19, 201, 17., 44, 75, 9.),
        (3, 3) => (32, 5, 16, 0, 1110, 33., 154, 102, 12.),
        (4, 0) => (7, 3, 10, 6, 0, 19., 16, 10, 2.),
        (4, 1) => (14, 3, 13, 14, 59, 22., 29, 23, 6.),
        (4, 2) => (12, 4, 10, 21, 183, 24., 38, 33, 8.),
        (4, 3) => (21, 5, 12, 0, 978, 26., 102, 84, 12.),
        (5, 0) => (7, 3, 9, 6, 0, 18., 16, 8, 0.),
        (5, 1) => (13, 2, 10, 17, 267, 19., 0, 0, 4.),
        (5, 2) => (9, 3, 14, 24, 278, 14., 31, 41, 9.),
        (5, 3) => (22, 4, 16, 0, 1190, 21., 78, 40, 19.),
        (_, 4) => (0, 11, 7, 27, 21, 0., 0, 0, 0.),
        (_, 5) => (0, 22, 2, 9, 32, 0., 0, 0, 0.),
        (_, 6) => (27, 1, 12, 0, 224, 0., 0, 0, 0.),
        _ => unreachable!(),
    };
    Ability { wind, active, recovery, cost, cd, reach, power, force, area }
}
