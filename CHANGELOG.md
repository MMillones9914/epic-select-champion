# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.2.0] - 2026-12-22

### Added

- Drag-and-drop actor enrollment in the configuration window via `foundry.applications.ux.DragDrop`, restricted to world actors and GM users.
- Role filters relocated to a vertical rail on the left, next to the champion cards.
- Four golden diamond navigation buttons on the right dossier: **Identity**, **Statistics**, **Features & spells** and **Inventory**.
- Identity tab: borderless large artwork, biography/history read from the actor sheet (`system.details.biography`, `description`, `history`, `notes`) and ordered gender/physical/profile traits. Description sits beside the art when the panel is wide enough, otherwise below it via container queries.
- Statistics tab: prominent core abilities (STR/DEX/CON/INT/WIS/CHA), saving throw proficiencies, skills and instrument/tool proficiencies.
- Features & spells tab: features, cantrips and leveled spells grouped by level, with short descriptions.
- Inventory tab: equipped-first sorting, quantity, weight and type.
- System-agnostic `buildActorDetail()` projection with optional dnd5e skill labels and UUID resolution for race/class/background; Vitest coverage included.

### Changed

- Full-screen layout now uses a left filter rail + roster and a right diamond-tabbed dossier.
- Configuration draft stays in sync on drag-and-drop without discarding unsaved edits.

[0.2.0]: https://github.com/MMillones9914/epic-select-champion/releases/tag/v0.2.0

## [0.1.0] - 2026-12-21

### Added

- Manifest for Foundry VTT v14 (verified on 14.371) with English and Spanish localization.
- GM-only control group appended to the end of the scene toolbar with **Start selection** and **Configure selection**.
- World setting that stores background image, champion actors, role, optional artwork and visibility.
- Configuration window with `FilePicker` support for the background and a persistent draft while adding/removing rows.
- Zen-mode, frameless full-screen picker: filters (`All`, `Tank`, `Melee DPS`, `Ranged DPS`, `Healer`), champion cards, large artwork panel, custom-character card and close button / `Esc`.
- Default dark SVG background and custom-character placeholder artwork.
- Public API (`openSelection`, `closeSelection`, `openConfig`) and `epic-select-champion.ready` hook.
- Vitest coverage for config normalization and roster projection; Vite/Sass build and release workflow.

[0.1.0]: https://github.com/MMillones9914/epic-select-champion/releases/tag/v0.1.0
