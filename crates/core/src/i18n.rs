//! The core's messages in English and Ukrainian, from Fluent catalogs
//! (`crates/core/locales/*.ftl`). Each thread speaks the language set with
//! [`set_lang`]: the app sets it before running a command, the CLI once.

use std::cell::Cell;
use std::sync::OnceLock;

use fluent_bundle::concurrent::FluentBundle;
use fluent_bundle::{FluentArgs, FluentResource};
use serde::{Deserialize, Serialize};

pub use fluent_bundle::FluentValue;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Default, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Lang {
    #[default]
    En,
    Uk,
}

impl Lang {
    /// From a language tag such as "uk", "uk-UA" or "en_GB.UTF-8"; English
    /// for anything else.
    pub fn from_tag(tag: &str) -> Lang {
        if tag.to_ascii_lowercase().starts_with("uk") {
            Lang::Uk
        } else {
            Lang::En
        }
    }
}

pub const EN_FTL: &str = include_str!("../locales/en.ftl");
pub const UK_FTL: &str = include_str!("../locales/uk.ftl");

thread_local! {
    static LANG: Cell<Lang> = const { Cell::new(Lang::En) };
}

/// The language this thread's messages come out in.
pub fn set_lang(lang: Lang) {
    LANG.with(|l| l.set(lang));
}

/// An axis the analyses name in English ("roll", "pitch", "yaw") in the
/// chosen language; anything else as it is.
pub fn axis(name: &str) -> String {
    match name {
        "roll" | "pitch" | "yaw" => message(&format!("plot-axis-{name}"), None),
        _ => name.to_owned(),
    }
}

pub fn lang() -> Lang {
    LANG.with(Cell::get)
}

fn bundle(text: &str, tag: &str) -> FluentBundle<FluentResource> {
    let res = FluentResource::try_new(text.to_owned()).unwrap_or_else(|(res, errors)| {
        debug_assert!(errors.is_empty(), "{tag} catalog: {errors:?}");
        res
    });
    let mut b = FluentBundle::new_concurrent(vec![tag.parse().expect("language tag")]);
    // No Unicode isolation marks around arguments: the text goes into HTML and terminals.
    b.set_use_isolating(false);
    b.add_resource(res).expect("unique message ids");
    b
}

fn bundles() -> &'static (FluentBundle<FluentResource>, FluentBundle<FluentResource>) {
    static B: OnceLock<(FluentBundle<FluentResource>, FluentBundle<FluentResource>)> = OnceLock::new();
    B.get_or_init(|| (bundle(EN_FTL, "en"), bundle(UK_FTL, "uk")))
}

/// Message `id` in this thread's language, falling back to English, then to
/// the id itself.
pub fn message(id: &str, args: Option<&FluentArgs>) -> String {
    let (en, uk) = bundles();
    let order: [&FluentBundle<FluentResource>; 2] = if lang() == Lang::Uk { [uk, en] } else { [en, uk] };
    for b in order {
        if let Some(pattern) = b.get_message(id).and_then(|m| m.value()) {
            let mut errors = Vec::new();
            return b.format_pattern(pattern, args, &mut errors).into_owned();
        }
    }
    id.to_owned()
}

/// A number with `digits` decimals in this thread's language: a decimal
/// comma in Ukrainian.
pub fn num(v: f64, digits: usize) -> String {
    let s = format!("{v:.digits$}");
    if lang() == Lang::Uk {
        s.replace('.', ",")
    } else {
        s
    }
}

/// `t!("id")` or `t!("id", name = value, ...)`: a message in the current
/// language. Values are anything Fluent takes (strings, numbers).
#[macro_export]
macro_rules! t {
    ($id:expr) => {
        $crate::i18n::message($id, None)
    };
    ($id:expr, $($key:ident = $value:expr),+ $(,)?) => {{
        let mut args = ::fluent_bundle::FluentArgs::new();
        $(args.set(stringify!($key), $crate::i18n::FluentValue::from($value));)+
        $crate::i18n::message($id, Some(&args))
    }};
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Message ids of a catalog.
    fn ids(text: &str) -> std::collections::BTreeSet<String> {
        let res = FluentResource::try_new(text.to_owned()).expect("catalog parses");
        res.entries()
            .filter_map(|e| match e {
                fluent_syntax::ast::Entry::Message(m) => Some(m.id.name.to_owned()),
                _ => None,
            })
            .collect()
    }

    fn same_keys(en: &str, uk: &str, what: &str) {
        let (e, u) = (ids(en), ids(uk));
        let missing: Vec<_> = e.difference(&u).collect();
        let extra: Vec<_> = u.difference(&e).collect();
        assert!(missing.is_empty() && extra.is_empty(), "{what}: missing in Ukrainian {missing:?}, only in Ukrainian {extra:?}");
    }

    #[test]
    fn catalogs_have_the_same_messages() {
        same_keys(EN_FTL, UK_FTL, "core catalog");
        same_keys(include_str!("../../app/ui/locales/en.ftl"), include_str!("../../app/ui/locales/uk.ftl"), "UI catalog");
    }

    /// Every literal t("…") key the interface uses is in its catalog.
    #[test]
    fn interface_keys_exist() {
        let js = include_str!("../../app/ui/app.js");
        let known = ids(include_str!("../../app/ui/locales/en.ftl"));
        let mut missing = Vec::new();
        for (i, _) in js.match_indices("t(\"") {
            // Only the t() function, not words ending in t (`set(`, `get(`…).
            if js[..i].chars().next_back().is_some_and(|c| c.is_alphanumeric() || c == '_' || c == '.') {
                continue;
            }
            let rest = &js[i + 3..];
            let key: String = rest.chars().take_while(|c| *c != '"').collect();
            if !key.is_empty() && !known.contains(&key) {
                missing.push(key);
            }
        }
        missing.sort();
        missing.dedup();
        assert!(missing.is_empty(), "interface keys missing from en.ftl: {missing:?}");
    }

    #[test]
    fn messages_in_both_languages() {
        set_lang(Lang::En);
        assert_eq!(t!("test-hello", name = "Yev"), "Hello, Yev");
        assert_eq!(num(3.25, 1), "3.2");
        set_lang(Lang::Uk);
        assert_eq!(t!("test-hello", name = "Yev"), "Привіт, Yev");
        assert_eq!(num(3.25, 1), "3,2");
        // Ukrainian plurals: one, few, many.
        assert_eq!(t!("test-flights", n = 1), "1 політ");
        assert_eq!(t!("test-flights", n = 3), "3 польоти");
        assert_eq!(t!("test-flights", n = 5), "5 польотів");
        assert_eq!(t!("no-such-message"), "no-such-message");
        set_lang(Lang::En);
        assert_eq!(t!("test-flights", n = 1), "1 flight");
        assert_eq!(Lang::from_tag("uk_UA.UTF-8"), Lang::Uk);
        assert_eq!(Lang::from_tag("en-GB"), Lang::En);
    }
}
