# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.12.4] - 2026-12-31

### Changed
- Ajuste de layout en la pantalla de especies: logo de facción centrado sobre la lista (con margen), lista de especies alineada a la izquierda, imagen de especie más ancha y panel de rasgos más angosto/separado del borde.

[0.12.4]: https://github.com/MMillones9914/epic-select-champion/releases/tag/v0.12.4

## [0.12.3] - 2026-12-31

### Changed
- En la pantalla de especies, el logo de la facción se muestra arriba a la izquierda (sobre la lista) y la lista de especies queda alineada a la izquierda.

[0.12.3]: https://github.com/MMillones9914/epic-select-champion/releases/tag/v0.12.3

## [0.12.2] - 2026-12-31

### Fixed
- La pantalla de especies ahora filtra por la facción elegida en el asistente (ya no muestra todas las especies si hay facción seleccionada).
- Lectura de rasgos de especie más fiel al compendio: se resuelven referencias `@UUID` a nombres reales y se cargan rasgos concedidos por `advancement`.
- Se muestran datos básicos de la especie (tipo, tamaño, velocidad, sentidos) tomados del documento del manual.

[0.12.2]: https://github.com/MMillones9914/epic-select-champion/releases/tag/v0.12.2

## [0.12.1] - 2026-12-31

### Added
- Configuración de "imagen grande" por especie (botón de imagen en el menú de clases por especie), usada en la pantalla de selección de especie.

### Fixed
- La imagen grande de especie ya no se muestra con borde/panel en la pantalla del jugador.
- Los rasgos de especie ahora cargan también los ítems concedidos por `advancement` (dnd5e 2024), evitando nombres/rasgos mal traducidos o faltantes.

[0.12.1]: https://github.com/MMillones9914/epic-select-champion/releases/tag/v0.12.1

## [0.12.0] - 2026-12-30

### Added

- **Parte 3 (asistente del jugador, pantalla de especies)**: la flecha de la pantalla de facciones avanza ahora al paso de especies, con el logo de la facción elegida en la esquina superior derecha y botón para volver.
- Columna vertical de especies a la izquierda (respetando `speciesFactions` y `showUnassignedSpecies`), con brillo dorado en la especie seleccionada.
- Imagen grande de la especie en vertical junto a la lista, y columna de rasgos a su derecha leída desde el documento del compendium (descripción, rasgos embebidos y lista de rasgos de dnd5e 2024).
- Fondo a pantalla completa del paso de especies con encuadre y opacidad generales; `CreationDraft` conserva facción y especie al navegar entre pasos.

[0.12.0]: https://github.com/MMillones9914/epic-select-champion/releases/tag/v0.12.0

## [0.11.0] - 2026-12-30

### Added

- Each faction now has its own full-screen backdrop (`FactionDefinition.background`), configured directly below its logo in the faction menu with `FilePicker` and a preview.
- Selecting a faction in the hero-creation wizard switches the full-screen backdrop to that faction's image immediately.
- Backdrop vertical framing and opacity remain shared across all factions (no per-faction opacity).

[0.11.0]: https://github.com/MMillones9914/epic-select-champion/releases/tag/v0.11.0

## [0.10.4] - 2026-12-30

### Changed

- Removed the border and card box from faction logos; hover/selection now highlight the image itself with a golden glow.
- Increased the bottom description panel height so its content breathes.

[0.10.4]: https://github.com/MMillones9914/epic-select-champion/releases/tag/v0.10.4

## [0.10.3] - 2026-12-30

### Changed

- Faction cards no longer display the faction name; the name appears only in the description panel.
- Description panel moved down into the bottom footer with a fixed height, so selecting a faction no longer shifts or distorts the logos.
- Description title now uses dnd5e's manual typography (`Modesto Condensed`).

[0.10.3]: https://github.com/MMillones9914/epic-select-champion/releases/tag/v0.10.3

## [0.10.2] - 2026-12-30

### Changed

- Faction step layout: description now appears below the factions in a wide, shorter panel.
- Faction logos/cards now use a consistent fixed size so all images render at the same dimensions.

[0.10.2]: https://github.com/MMillones9914/epic-select-champion/releases/tag/v0.10.2

## [0.10.1] - 2026-12-30

### Fixed

- Image file pickers now use Foundry's configured `FilePicker` implementation, so hosting-integrated asset libraries (such as Sqyre/S3 storage sources) appear instead of only local core sources.

[0.10.1]: https://github.com/MMillones9914/epic-select-champion/releases/tag/v0.10.1

## [0.10.0] - 2026-12-30

### Added

- **Parte 2 (asistente del jugador, pantalla de facciones)**: «Crear el tuyo» abre ahora el asistente a pantalla completa en lugar del diálogo de próximamente.
- Valida si el MJ configuró facciones; si no hay, muestra un aviso en lugar de una lista vacía.
- Las facciones aparecen centradas en fila, con tamaño adaptado a su cantidad, logo central y título «Elige tu facción» arriba.
- Al pasar el cursor se iluminan en dorado y muestran el nombre abajo; al hacer clic quedan iluminadas y su descripción se abre a la derecha.
- Flecha de «Proseguir» en la inferior derecha (los siguientes pasos se añadirán en entregas posteriores).
- Fondo a pantalla completa configurable para el paso de facción, estado inicial `CreationDraft` y protección de `Escape` para no cerrar el selector al salir del asistente.

[0.10.0]: https://github.com/MMillones9914/epic-select-champion/releases/tag/v0.10.0

## [0.9.4] - 2026-12-30

### Fixed

- Removed the border and box from the compact class toggle so it is just the icon.
- Toggling a class (or selecting a species) no longer resets the scroll position of either column.

[0.9.4]: https://github.com/MMillones9914/epic-select-champion/releases/tag/v0.9.4

## [0.9.3] - 2026-12-30

### Changed

- The per-species class toggle is now the compact 26×26 icon button from the previous version, centered in its column.

[0.9.3]: https://github.com/MMillones9914/epic-select-champion/releases/tag/v0.9.3

## [0.9.2] - 2026-12-30

### Changed

- **Clases por especie** is now a simpler per-species selector: click a species on the left to select it (highlighted), then use the switch on each class to enable/disable that class for the selected species.
- Removed the rope drag-and-drop linking; all classes remain enabled by default and can be toggled per species.
- Class icons are smaller in this menu so more classes are visible at once.

[0.9.2]: https://github.com/MMillones9914/epic-select-champion/releases/tag/v0.9.2

## [0.9.1] - 2026-12-29

### Fixed

- The **Clases por especie** board styles now target `.esc-species-class__*` (matching the template and app), so both columns, cards and ropes render correctly instead of appearing blank/clipped.
- Rope endpoints now anchor to the outer edges of the species and class icons so clicking an icon to change its image is never intercepted by a rope.

[0.9.1]: https://github.com/MMillones9914/epic-select-champion/releases/tag/v0.9.1

## [0.9.0] - 2026-12-29

### Changed

- The **Clases por especie** menu is now a visual two-column board: available species on the left, available classes on the right.
- Species and class cards automatically display the icon/image shipped by the manual (from the compendium index); clicking any image opens the FilePicker to save a custom override, with a button to restore the manual image.
- Right-clicking a class image opens a context menu to change its image or disable/enable the class globally.
- Drag a species image onto a class to draw a curved rope between them; clicking a rope removes that species→class link. Everything stays enabled by default, and links are saved as `speciesClasses`, custom icons as `speciesIcons`/`classIcons`, and disabled classes as `disabledClasses`.

[0.9.0]: https://github.com/MMillones9914/epic-select-champion/releases/tag/v0.9.0

## [0.8.0] - 2026-12-29

### Added

- New **Especies y clases que puede aprender** option in hero-creation settings, with a **Configurar clases por especie** button opening a dedicated menu.
- The menu lists the species available from the enabled manuals (honoring faction assignments and the show-unassigned-species setting) and uses Foundry v14's native `<multi-select>` (`HTMLMultiSelectElement`) to enable/disable classes per species: chosen classes appear as removable tags above the select so more can be added. Everything is enabled by default, with *Habilitar todas* and per-species *Todas* shortcuts.
- Class restrictions are persisted as `speciesClassExclusions`, so newly added manuals, classes or species default to fully enabled.

[0.8.0]: https://github.com/MMillones9914/epic-select-champion/releases/tag/v0.8.0

## [0.7.2] - 2026-12-28

### Changed

- Faction backdrop field removed (the step already uses the general backdrop setting); the label was simplified to **Icono de facción / Faction icon**.
- Faction menu now includes a checkbox to **show species without a faction** in the player list (persisted as `showUnassignedSpecies`, shown when there are 2+ factions).

[0.7.2]: https://github.com/MMillones9914/epic-select-champion/releases/tag/v0.7.2

## [0.7.1] - 2026-12-28

### Added

- Each faction now has a **logo/icon** and a **general backdrop** field with `FilePicker`, inline path input and image preview, persisted in `FactionDefinition` (`logo`, `backdrop`).

### Fixed

- Adding several factions in a row no longer left the previous faction hidden until the next click: faction actions/render passes are serialized through a queue and the species index is cached per source set, so every new faction appears immediately.

[0.7.1]: https://github.com/MMillones9914/epic-select-champion/releases/tag/v0.7.1

## [0.7.0] - 2026-12-28

### Added

- Faction step configuration: the creation rules now show a short description of the faction step and a **Configure factions** button (showing the faction count, `0` by default) instead of a checkbox.
- New **Factions & species** menu (`FactionConfigApp`): define named factions (with optional description), and when at least one faction exists, automatically list every species found in the packs of the chosen manuals. With 2+ factions, each species can be assigned to a specific faction or excluded.
- Selection is persisted in `CreationConfig` (`factions`, `speciesFactions`); `factionsEnabled` is derived from having at least one faction.

[0.7.0]: https://github.com/MMillones9914/epic-select-champion/releases/tag/v0.7.0

## [0.6.0] - 2026-12-28

### Added

- Creation sources are now chosen as **complete manuals** in a dedicated picker (`ManualPickerApp`): one entry per installed package shown by its main name, automatically including every compendium inside that manual.
- Selected manuals are persisted in world configuration (`CreationConfig.manuals`), with `sources` resolved from all packs of those manuals.

### Changed

- The manuals section is now the first section of the hero-creation tab; segmented `scope.pack` inputs were removed.

[0.6.0]: https://github.com/MMillones9914/epic-select-champion/releases/tag/v0.6.0

## [0.5.2] - 2026-12-28

### Fixed

- Tab switching in the GM configuration window no longer depends on `ApplicationV2.TABS`/`changeTab` internals: explicit `switchConfigTab` action toggles nav buttons and panels, preserving form drafts on every switch.
- Removed the `TABS` static config entirely so v14 tab initialization cannot interfere with rendering.

[0.5.2]: https://github.com/MMillones9914/epic-select-champion/releases/tag/v0.5.2

## [0.5.1] - 2026-12-28

### Fixed

- Configuration window failed to open on v14: tabs are now prepared explicitly (`_prepareTabs`) with localized labels and an active panel, without relying on `labelPrefix` or `super._prepareContext`.
- `openConfig()` now reports any rendering error through `ui.notifications` and the browser console instead of failing silently.

[0.5.1]: https://github.com/MMillones9914/epic-select-champion/releases/tag/v0.5.1

## [0.5.0] - 2026-12-27

### Added

- Hero creation **Part 1**: the GM configuration menu now has two tabs — **Selección de campeones** (unchanged) and **Creación de héroes**.
- `CreationConfig` world setting: starting level, ability score method (standard array / 27-point buy / 4d6 drop lowest), background adjustment (+2/+1 or +1 to three), faction toggle, compendium source list, and full-screen backdrops with vertical framing and opacity per step.
- Added/removed compendium sources via installed pack picker or manual `scope.pack` entry; `FilePicker` for creation step backdrops.
- Spanish/English localization, documentation and unit tests for the new config model.

[0.5.0]: https://github.com/MMillones9914/epic-select-champion/releases/tag/v0.5.0

## [0.4.1] - 2026-12-26

### Changed

- Feature group headers show the actual race/class/subclass/background name (not a generic label).
- Feat entries show provenance below the description (origin/general/weapon mastery/epic boon + level/requirement when available).

[0.4.1]: https://github.com/MMillones9914/epic-select-champion/releases/tag/v0.4.1

## [0.4.0] - 2026-12-26

### Added

- Separate **Features** and **Spells** tabs (Spells diamond shown only for magical actors).
- Backdrop/fading header applied to Features, Spells and Inventory (same as Identity/Stats).
- Features grouped by category (race, class, subclass, background, feat, other).
- Spells grouped into cantrips and per-level sections.
- Inventory grouped by category (weapons, armor/equipment, consumables, tools, containers, loot).

[0.4.0]: https://github.com/MMillones9914/epic-select-champion/releases/tag/v0.4.0

## [0.3.9] - 2026-12-26

### Changed

- Raised the dossier content higher over the backdrop fade (`margin-top: clamp(-190px, -17vh, -130px)`) so the artwork reads more as a background behind Identity/Statistics content.

### Fixed

- Restored the hover **"Cuadrar imagen" / "Frame image"** button by making the backdrop container click-through while keeping the image and controls interactive; the button now also appears when hovering the image area itself.

### Added

- Per-champion backdrop **opacity** control (0–100%, saved as `artworkOpacity`) in the same framing panel as vertical positioning, with live preview.

[0.3.9]: https://github.com/MMillones9914/epic-select-champion/releases/tag/v0.3.9

## [0.3.8] - 2026-12-24

### Changed

- The banner artwork now acts as a background: `.esc-backdrop__image` paints behind the dossier blocks (`z-index: -1`) and the first block of Identity and Statistics rides up over its faded lower half (`margin-top: clamp(-140px, -12vh, -80px)`), so the image and its gradient dissolve behind the content instead of pushing it down. The hover "Frame image" button and vertical control remain above every block (`z-index: 20`).

### Added

- New **Character** block above Profile in Identity, showing creature type, speed, senses (including passive Perception), resistances, vulnerabilities, weapon proficiencies, armor proficiencies and languages. Labels are localized from `CONFIG.DND5E` when available, with plain-field fallbacks for other systems.

[0.3.8]: https://github.com/MMillones9914/epic-select-champion/releases/tag/v0.3.8

## [0.3.7] - 2026-12-24

### Changed

- The backdrop banner is taller (`clamp(240px, 32vh, 340px)`) with a longer, multi-stop fade (`28% → 96%`) so the artwork dissolves gradually instead of ending abruptly.
- Removed `overflow: hidden` from `.esc-backdrop` and raised its stacking order (`z-index: 5`, button/controls `z-index: 10`) so the hover "Frame image" button and its vertical control are never clipped at the bottom and always sit above the dossier content.

[0.3.7]: https://github.com/MMillones9914/epic-select-champion/releases/tag/v0.3.7

## [0.3.6] - 2026-12-24

### Fixed

- The champion artwork was missing in both Identity and Statistics: the shared header is now generated by `renderBackdrop()` in `src/data/backdrop.ts` and injected with `{{{backdrop}}}` instead of relying on a nested Handlebars partial with hash arguments.

### Added

- Hovering the backdrop now reveals a **"Cuadrar imagen" / "Frame image"** button; clicking it opens a vertical Up/Down control to reframe the artwork. Direct up/down dragging on the image still works, and both save `artworkY` per champion.
- All Identity blocks now span the full width of the dossier.

[0.3.6]: https://github.com/MMillones9914/epic-select-champion/releases/tag/v0.3.6

## [0.3.5] - 2026-12-23

### Changed

- Identity and Statistics now share one backdrop header partial (`templates/parts/backdrop.hbs`) and stylesheet (`.esc-backdrop`): opaque, face-framed champion artwork with the localized display-font title, scrolling with the dossier. Identity was reorganized into a name/role/summary header followed by Profile and Description/History.
- Added vertical-only drag framing on the backdrop: hovering the image and dragging up/down adjusts its `background-position-y` (0–100%) independently for each champion and saves the offset in the world config.

[0.3.5]: https://github.com/MMillones9914/epic-select-champion/releases/tag/v0.3.5

## [0.3.4] - 2026-12-23

### Changed

- Statistics background artwork is now a real, fully opaque backdrop element framed on the character's face (`background-position: center 25%`) that stays crisp through the upper 42% of the banner and fades smoothly into the stats below, instead of an almost invisible gradient on a very short banner.
- The localized "Estadísticas / Statistics" title uses Foundry's display heading font (`--font-h1`, Modesto Condensed) with uppercase tracking.
- The dossier column is now slightly narrower than the champion list (`1.15fr` vs `1fr`).

[0.3.4]: https://github.com/MMillones9914/epic-select-champion/releases/tag/v0.3.4

## [0.3.3] - 2026-12-23

### Changed

- Statistics artwork and title now live inside the scrollable dossier as a compact top-anchored banner that scrolls with the content instead of staying fixed; the fade starts right away and finishes before the first statistics block.
- Fixed the proficiency icon/label/value class mismatch (Foundry's global `img` border also no longer inflates the small icons), leaving a clean single-line `icon - name - modifier` row with identical borders and regular weight.

[0.3.3]: https://github.com/MMillones9914/epic-select-champion/releases/tag/v0.3.3

## [0.3.2] - 2026-12-23

### Changed

- Statistics now reserves the top half of the right panel for the champion's artwork: crisp at the top, fading from ~1/4 and gone by 1/2, with the localized "Statistics" title overlaid; stats start below the faded area.
- Saving throws, skills and tools use uniform cell borders and a single-line `icon - name - modifier` layout with 11 px icons and regular (non-bold) text.

[0.3.2]: https://github.com/MMillones9914/epic-select-champion/releases/tag/v0.3.2

## [0.3.1] - 2026-12-23

### Changed

- Statistics no longer shows a separate portrait column: the champion's artwork now fills the entire right-hand panel as a top-anchored background, softly blurred and fading downward under the stats.
- Core abilities use Font Awesome icons: fist (STR), footprints (DEX), heart (CON), brain (INT), eye (WIS) and theater masks (CHA).
- Saving throws span the full width; saving throws, skills and tools render as responsive 2+ column tables with small muted icons and prominent letters/values.
- Removed click-to-open references from stats; each entry now shows an informational tooltip (including Foundry rules text when available).
- Foundry `@`-codes in rich text (`@UUID[...]{...}`, `@Compendium[...]{...}`, etc.) are translated into readable names in descriptions and tooltips.

[0.3.1]: https://github.com/MMillones9914/epic-select-champion/releases/tag/v0.3.1

## [0.3.0] - 2026-12-23

### Added

- Statistics tab now shows the champion's top-anchored portrait (same layout as Identity) with name/role and descriptive identity line.
- The selected champion's artwork is also used as a full-window backdrop fixed to the top, softly blurred and faded downward so all tab content stays readable.
- Core abilities show their dnd5e icon instead of the key abbreviation, without borders, and highlight the strongest scores.
- Saving throws, skills and tools show small dnd5e/manual icons; clicking an ability, save, skill or tool opens its Foundry rules description or item sheet.

[0.3.0]: https://github.com/MMillones9914/epic-select-champion/releases/tag/v0.3.0

## [0.2.6] - 2026-12-22

### Fixed

- Diamond buttons (including Statistics) now switch tabs: `data-action="tab"` was intercepted by Foundry's `ApplicationV2` built-in tab handler instead of reaching `_onClickAction()`; renamed to `data-action="detail-tab"`. Removed the extra hover listeners added in 0.2.5.

[0.2.6]: https://github.com/MMillones9914/epic-select-champion/releases/tag/v0.2.6

## [0.2.5] - 2026-12-22

### Fixed

- Diamond rail (including Statistics) stayed hidden or unclickable after a re-render or when the pointer was over the rail: visibility is now re-applied to the freshly rendered rail, hover/focus keeps it visible and clickable, and the 3-second auto-hide only starts after the pointer leaves the rail. The right-edge reveal zone is now 80 px.

[0.2.5]: https://github.com/MMillones9914/epic-select-champion/releases/tag/v0.2.5

## [0.2.4] - 2026-12-22

### Changed

- Statistics tab refined to a three-level hierarchy: full-width ability row, Saving throws | Skills in two columns, then Instruments & tools full width, with compact two-column proficiency grids and tighter spacing.
- Proficient saving throws now highlight their ability card and save pill (reads `system.saves[key].proficient`, the dnd5e shape), and boolean proficiency values are supported across all proficiency lists.

[0.2.4]: https://github.com/MMillones9914/epic-select-champion/releases/tag/v0.2.4

## [0.2.3] - 2026-12-22

### Changed

- Identity tab: species, class, subclass (when available) and background now appear as a descriptive line under the portrait; the Profile block on the right now precedes the history/description and contains only the remaining traits.

[0.2.3]: https://github.com/MMillones9914/epic-select-champion/releases/tag/v0.2.3

## [0.2.2] - 2026-12-22

### Changed

- Identity artwork now fills the entire width of its column (`width: 100%`, `aspect-ratio: 3 / 4`) and sits closer to the biography (`gap: 12px`), while staying top-anchored with the name/role caption attached.

[0.2.2]: https://github.com/MMillones9914/epic-select-champion/releases/tag/v0.2.2

## [0.2.1] - 2026-12-22

### Fixed

- Identity tab artwork no longer stretches or shrinks with long biographies or narrow windows: the art frame is top-anchored with fixed proportions (`380px`, `3 / 4`), `object-fit: contain`, and the name/role caption pinned to the bottom of that frame.
- Artwork column no longer stretches to the height of the biography (`align-items: start` + sticky top).

### Changed

- Golden diamond buttons moved to a `position: fixed` vertical rail on the right edge of the window, hidden by default (`pointer-events: none`). They appear when the pointer moves within 36 px of the right edge (or on keyboard focus) and auto-hide after 3 seconds.

[0.2.1]: https://github.com/MMillones9914/epic-select-champion/releases/tag/v0.2.1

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
