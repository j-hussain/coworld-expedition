//! On the wire, named records are objects. The default Serde struct
//! decoder also accepts positional arrays. Reserve arrays for actual
//! vectors and lists, and keep duplicate and unknown field checks.
use serde::{
    de::{value::MapAccessDeserializer, MapAccess, Visitor},
    Deserialize, Deserializer,
};
use std::{fmt, marker::PhantomData};

struct Object<T>(PhantomData<T>);

impl<'de, T: Deserialize<'de>> Visitor<'de> for Object<T> {
    type Value = T;
    fn expecting(&self, f: &mut fmt::Formatter) -> fmt::Result {
        f.write_str("a JSON object")
    }
    fn visit_map<A: MapAccess<'de>>(self, map: A) -> Result<T, A::Error> {
        T::deserialize(MapAccessDeserializer::new(map))
    }
}
pub(crate) fn object<'de, D: Deserializer<'de>, T: Deserialize<'de>>(d: D) -> Result<T, D::Error> {
    d.deserialize_map(Object(PhantomData))
}
#[derive(Deserialize)]
struct Record<T: for<'a> Deserialize<'a>>(#[serde(deserialize_with = "object")] T);

pub(crate) fn optional<'de, D: Deserializer<'de>, T: for<'a> Deserialize<'a>>(
    d: D,
) -> Result<Option<T>, D::Error> {
    Ok(Option::<Record<T>>::deserialize(d)?.map(|v| v.0))
}

pub fn decode<T: for<'a> Deserialize<'a>>(frame: &str) -> Result<T, serde_json::Error> {
    serde_json::from_str::<Record<T>>(frame).map(|v| v.0)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::{Decision, Selection};
    #[test]
    fn reject_accidental_arrays_duplicates_and_trailing_values() {
        for raw in [
            r#"[0,{}]"#,
            r#"{"tick":0,"action":[]}"#,
            r#"{"tick":0,"action":{"ping":["route",[1,2]]}}"#,
            r#"{"tick":0,"action":{"op":"primary","op":"ultimate"}}"#,
            r#"{"tick":0,"tick":3,"action":{}}"#,
            r#"{"tick":0,"action":{}}{}"#,
        ] {
            assert!(decode::<Decision>(raw).is_err(), "{raw}")
        }
        assert!(decode::<Selection>("[3,null,true]").is_err());
        assert!(decode::<Selection>(r#"{"class":3,"ready":true}"#).is_ok());
        for raw in [
            r#"{"tick":3,"action":{"ping":null}}"#,
            r#"{"tick":3,"action":{"move":[0.0,1.0],"ping":{"kind":"help","pos":[1,2]}}}"#,
        ] {
            assert!(decode::<Decision>(raw).is_ok(), "{raw}")
        }
    }
}
