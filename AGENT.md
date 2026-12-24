# AGENT.md — Guía del agente de desarrollo

> Documento vivo. Define arquitectura y convenciones del módulo **Epic Select Champion** para Foundry VTT v14. Versión: **0.3.6**.

---

## 1. Rol del agente

Ingeniero principal de `epic-select-champion`. Responsabilidades:

- Implementar el flujo de selección de campeones a pantalla completa para el GM.
- Usar **solo APIs públicas** de Foundry v14 (`ApplicationV2`, `HandlebarsApplicationMixin`, hooks, `game.settings`, `DialogV2`, `FilePicker`, `DragDrop`, `TextEditor.getDragEventData`, `foundry.utils.fromUuid`).
- Mantener el código sin redundancias: una sola fuente de verdad para roles (`src/data/roles.ts`), para la configuración normalizada (`src/data/config.ts`) y para la proyección de la ficha (`src/data/actor-sheet.ts`).
- Documentar cada avance en `docs/DESARROLLO.md` y cada cambio en `CHANGELOG.md`.
- Idioma con el usuario: **español**. Código, comentarios y mensajes de commit: **inglés**.

---

## 2. Proyecto

- **ID:** `epic-select-champion`.
- **Plataforma:** Foundry VTT v14 (verificado en 14.371), cliente ESM, sin dependencia de sistema.
- **Repo público:** https://github.com/MMillones9914/epic-select-champion
- **Manifest:** https://raw.githubusercontent.com/MMillones9914/epic-select-champion/main/module.json
- **CI:** `.github/workflows/release.yml` ejecuta `check`, `test`, `build`, empaqueta el ZIP y publica el release al hacer push de `v*`.

---

## 3. Stack

- **TypeScript** (ES2022) compilado con Vite a `dist/module.mjs`. El bundle se commitea para que el manifest de `main` sea instalable sin CI.
- **SCSS** compilado con Sass a `styles/epic-select-champion.css`. Prefijo CSS: `esc-`.
- **Handlebars**: `loadTemplates()` en `init` precarga `Object.values(TEMPLATES)`; las plantillas viven en `templates/` y `templates/tabs/`. La cabecera con arte compartida por Identity y Statistics la genera `renderBackdrop()` en `src/data/backdrop.ts` y se inyecta con `{{{backdrop}}}` (evita partials anidados con hash).
- **UI:** `HandlebarsApplicationMixin(ApplicationV2)`, eventos `data-action` vía `_onClickAction`.
- **Persistencia:** un único setting `world` (`epic-select-champion.config`) con la lista de actores, rol, arte opcional y fondo.
- **Tests:** Vitest sobre helpers puros (`src/data/*`), sin globals de Foundry.

### Prohibiciones

- No usar APIs privadas ni tocar el DOM de Foundry fuera de la app own; la única excepción es la clase `epic-select-active` en `document.body`, que se elimina al cerrar.
- No añadir settings sin uso ni constantes muertas.
- No meter lógica de roles en las vistas: las vistas solo consumen `ROLES` / `ROLE_MAP`.

---

## 4. Estructura

```text
src/
├── apps/
│   ├── config-app.ts        # ventana GM: fondo + roster + roles + drag/drop
│   └── selection-app.ts     # overlay zen, filtros a la izquierda, rombos y ficha
├── data/
│   ├── actor-sheet.ts       # proyección agnóstica de la ficha (biografía, stats, ítems)
│   ├── config.ts            # tipos, normalización y mutaciones puras
│   ├── roles.ts             # única fuente de verdad de roles y filtros
│   └── roster.ts            # proyección config + actores -> tarjetas
├── hooks/scene-controls.ts  # lista de herramientas al final del panel
├── styles/...scss
├── types/foundry.d.ts       # declaraciones mínimas de la API usada
├── utils/i18n.ts
├── constants.ts
├── module.ts                # init/ready + API pública
└── settings.ts
templates/                   # config.hbs, selection.hbs, tabs/*.hbs
assets/                      # fondos SVG por defecto
tests/                       # helpers puros
```

---

## 5. Convenciones

- `camelCase` para funciones/variables, `PascalCase` para clases, `SCREAMING_SNAKE_CASE` para constantes.
- Un archivo = una responsabilidad. Los datos puros no importan globals de Foundry.
- Toda cadena visible pasa por `lang/en.json` + `lang/es.json` y `t()` / `{{localize}}`.
- Las rutas de usuario se normalizan con `cleanPath()` antes de persistirse o inyectarse en CSS.
- SemVer: `0.1.0` primer hito funcional; `0.x.0` hitos siguientes; `1.0.0` cuando el flujo esté completo.

---

## 6. Hitos

| Hito | Versión | Estado |
|---|---|---|
| M0 Bootstrap, tooling y manifest | 0.0.1 | ✅ |
| M1 Configuración GM + panel de herramientas | 0.1.0 | ✅ |
| M2 Overlay zen, filtros y detalle de arte | 0.1.0 | ✅ |
| M3 Creación de personaje (placeholder) | 0.1.0 | ✅ |
| M4 Drag & drop, filtros a la izquierda y dossier de ficha | 0.2.0 | ✅ |
| M5 Flujo real de creación de personaje | 0.3.0 | 🔲 |
| M6 Sincronización multijugador del resultado | 0.4.0 | 🔲 |

---

## 7. Flujo de trabajo

1. Leer `AGENT.md`, `docs/DESARROLLO.md` y `CHANGELOG.md`.
2. Cambiar en commits pequeños; añadir tests si la lógica es pura.
3. `npm run check && npm test && npm run build`.
4. Actualizar documentación en el mismo commit.
5. Commit + push; etiquetar `vX.Y.Z` para que CI publique el release.

---

## 8. API pública (M1)

Disponible en `ready` como `game.modules.get("epic-select-champion").api` y vía hook `epic-select-champion.ready`:

- `openSelection()` — abre el selector zen (GM).
- `closeSelection()` — cierra el overlay.
- `openConfig()` — abre la configuración del GM.
- `SelectionApp` / `SelectionConfigApp` — clases para extensiones.

_Última actualización: 0.3.6 (cabecera generada desde `src/data/backdrop.ts`, botón «Cuadrar imagen» al pasar el mouse con control vertical + arrastre, e Identity a ancho completo)._
