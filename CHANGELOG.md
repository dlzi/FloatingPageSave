# Changelog

All notable changes to this project will be documented in this file.

## [1.1.0] - 2026-12-20

### Fixed
- Keep the cloned dropdown menu open during tiny scroll nudges instead of dismissing it on every scroll event; close it only when the button hides, resizes, or drifts more than 2px from where the menu opened.
- Close the dropdown menu on `focusin` when keyboard focus leaves both the floating button wrapper and the menu.
- Keep `title` and `aria-label` in sync with the native Save controls and avoid re-cloning child nodes on attribute-only mutations.

## [1.0.9] - 2026-12-12

### Added
- Support for setup and module edit screens (templates, fields, modules, and language translations), configurable via the **Setup & module editors** option (enabled by default).
- Hide the floating Save button when the page or scroll container already fits in the viewport without meaningful scrolling (`MIN_SCROLL_RATIO = 1.05`).
- Demo screenshot in `README.md`.

## [1.0.8] - 2026-12-02

### Fixed
- Bind ProcessWire's `wiretabclick` event via jQuery so tab switches (including the Delete tab) properly update button visibility and clear the collision cache.
- Strip `pw-button-dropdown-<n>` classes and `data-pw-dropdown-input` from the cloned dropdown menu so ProcessWire's header dropdown toggle does not bind to `#FloatingPageSaveMenu`.
- Use `$wire->config->urls->get('FloatingPageSave')` instead of `$wire->config->urls('FloatingPageSave')` (`@since 3.0.130`) to maintain declared ProcessWire 3.0.0+ compatibility.
- Measure `#content > .pw-container` (falling back to `#content`) and include `.pw-masthead`, `.pw-footer`, `#sidebar`, `#head_button`, and `.uk-modal.uk-open` in collision checks for `AdminThemeDefault`, `AdminThemeReno`, and UIkit modal compatibility.
- Guard cloned dropdown menu item clicks against disabled or hidden native Save controls.

### Changed
- Hook `after ProcessPageEdit::execute` instead of `before` to skip asset registration on POST redirects and exception paths.
- Pre-filter the collision control cache outside the editor container, use a single `getBoundingClientRect()` check per control, ignore scroll events originating inside `#ProcessPageEdit`, and scope `MutationObserver` to `disabled` and `style` attributes to avoid hover-driven updates.
- Clone native button child nodes with `cloneNode(true)` instead of `innerHTML`, and set a distinct translatable `aria-label` (`%s options`) on the split dropdown toggle.

## [1.0.7] - 2026-10-27

- Initial public release.
