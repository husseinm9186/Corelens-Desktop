//! Which build this is: the direct download, or the Mac App Store's.
//!
//! The store's copy is built with the `store` feature and without
//! `updater`: it has no update check, because the store updates it, and it
//! does not use the converters a stencil import uses, because the sandbox
//! stops them working. Tried in the sandbox on a Mac: LibreOffice from
//! /Applications starts, but a conversion fails with nothing written, its
//! single-instance pipe and its reads of the folders above the files being
//! refused; Homebrew's programs, libvisio's tools among them, are refused
//! at the start.

/// True in the Mac App Store's build.
pub const STORE: bool = cfg!(feature = "store");

/// The edition's name, as `app_info` reports it to the page.
pub fn name() -> &'static str {
    if STORE {
        "store"
    } else {
        "direct"
    }
}

/// What to do about a converter that is not there, after a dash in the
/// message that skips the files: what this system's copy is told (to
/// install it, or that it is not offered here), or, in the store's copy,
/// where installing it would not help, the other ways in.
pub fn converter_advice(direct: &str) -> String {
    advice_for(STORE, direct)
}

fn advice_for(store: bool, direct: &str) -> String {
    if store {
        "the App Store edition cannot start a converter. Bring the shapes in as SVG".into()
    } else {
        direct.to_string()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_edition_is_the_one_this_was_built_as() {
        assert_eq!(name() == "store", cfg!(feature = "store"));
        assert_eq!(STORE, cfg!(feature = "store"));
    }

    #[test]
    fn a_missing_converter_is_installed_or_explained() {
        assert_eq!(advice_for(false, "install libreoffice-draw and reload"), "install libreoffice-draw and reload");
        let store = advice_for(true, "install libreoffice-draw and reload");
        assert!(store.contains("App Store edition cannot start a converter"), "{store}");
        assert!(!store.contains("install"), "installing would not help in the sandbox: {store}");
        // A buyer cannot get the other copy, so is not sent to it.
        assert!(!store.contains("direct download"), "{store}");
        // The library reads SVG; a PNG is not a shape it takes.
        assert!(store.contains("as SVG") && !store.contains("PNG"), "{store}");
    }
}
