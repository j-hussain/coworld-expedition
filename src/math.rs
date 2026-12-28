//! Authoritative planar coordinates in metres, quantised at movement boundaries.
use serde::{Deserialize, Serialize};
use std::ops::{Add, Mul, Neg, Sub};

#[derive(Clone, Copy, Default, Debug, Serialize, Deserialize, PartialEq)]
pub struct V(pub f32, pub f32);
impl V {
    pub const ZERO: V = V(0., 0.);
    pub fn dot(self, v: Self) -> f32 {
        self.0 * v.0 + self.1 * v.1
    }
    pub fn len2(self) -> f32 {
        self.dot(self)
    }
    pub fn len(self) -> f32 {
        self.len2().sqrt()
    }
    pub fn dist(self, v: Self) -> f32 {
        (self - v).len()
    }
    pub fn unit(self) -> Self {
        let n = self.len();
        if n < 0.0001 {
            V::ZERO
        } else {
            self * (1. / n)
        }
    }
    pub fn perpendicular(self) -> Self {
        V(-self.1, self.0)
    }
    pub fn rot(self, c: f32, s: f32) -> Self {
        self * c + self.perpendicular() * s
    }
    pub fn limit(self, m: f32) -> Self {
        if self.len2() > m * m {
            self.unit() * m
        } else {
            self
        }
    }
    // Divide by an exact integer. Multiplication by a rounded reciprocal
    // shifts even some integral positions past an inclusive range test.
    pub fn snap(self) -> Self {
        V((self.0 * 1000.).round() / 1000., (self.1 * 1000.).round() / 1000.)
    }
    pub fn cm(self) -> Self {
        V((self.0 * 100.).round() / 100., (self.1 * 100.).round() / 100.)
    }
    pub fn valid(self) -> bool {
        self.0.abs() <= 1.001 && self.1.abs() <= 1.001
    }
    pub fn near_segment(self, a: Self, b: Self) -> f32 {
        let d = b - a;
        self.dist(a + d * ((self - a).dot(d) / d.len2().max(0.0001)).clamp(0., 1.))
    }
}
impl Add for V {
    type Output = Self;
    fn add(self, v: Self) -> Self {
        V(self.0 + v.0, self.1 + v.1)
    }
}
impl Sub for V {
    type Output = Self;
    fn sub(self, v: Self) -> Self {
        V(self.0 - v.0, self.1 - v.1)
    }
}
impl Neg for V {
    type Output = Self;
    fn neg(self) -> Self {
        V(-self.0, -self.1)
    }
}
impl Mul<f32> for V {
    type Output = Self;
    fn mul(self, m: f32) -> Self {
        V(self.0 * m, self.1 * m)
    }
}

#[derive(Clone, Copy, Debug, Serialize)]
pub struct Rng(pub u64);
impl Rng {
    pub fn pick(&mut self, n: u32) -> u32 {
        self.0 = self.0.wrapping_add(0x9e3779b97f4a7c15);
        let mut a = self.0;
        a = (a ^ (a >> 30)).wrapping_mul(0xbf58476d1ce4e5b9);
        a = (a ^ (a >> 27)).wrapping_mul(0x94d049bb133111eb);
        ((a ^ (a >> 31)) % n as u64) as u32
    }
}
const D: f32 = std::f32::consts::FRAC_1_SQRT_2;
pub const DIRS: [V; 8] =
    [V(1., 0.), V(D, D), V(0., 1.), V(-D, D), V(-1., 0.), V(-D, -D), V(0., -1.), V(D, -D)];
