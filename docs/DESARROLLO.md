# Manual de avance — Epic Select Champion

> Este documento es un **manual de desarrollo paso a paso**. Cada paso explica qué se hizo, por qué se hizo así, qué API de Foundry VTT 14 se usó y cómo verificarlo dentro de Foundry. Fecha de la primera entrega: **2026-12-21**. Versión del cliente verificado: **Foundry VTT 14.371 Stable**.

---

## Paso 0 — Investigación de la API (antes de escribir código)

Objetivo: no usar recetas de versiones anteriores. Se consultó la documentación oficial de v14:

| Tema | Decisión tomada | Fuente oficial |
|---|---|---|
| Ventanas | `foundry.applications.api.ApplicationV2` + `HandlebarsApplicationMixin`; eventos con `data-action` y `_onClickAction` | [ApplicationV2](https://foundryvtt.com/api/v14/classes/foundry.applications.api.ApplicationV2.html), [HandlebarsApplicationMixin](https://foundryvtt.com/api/v14/functions/foundry.applications.api.HandlebarsApplicationMixin.html) |
| Plantillas | `loadTemplates()` en `init` y `static PARTS = { main: { template } }` | [loadTemplates](https://foundryvtt.com/api/v14/functions/foundry.applications.handlebars.loadTemplates.html), [HandlebarsTemplatePart](https://foundryvtt.com/api/v14/interfaces/foundry.HandlebarsTemplatePart.html) |
| Panel de herramientas | Hook `getSceneControlButtons`; añadir un `SceneControl` con `order = max + 1` | [getSceneControlButtons](https://foundryvtt.com/api/v14/functions/hookEvents.getSceneControlButtons.html), [SceneControl](https://foundryvtt.com/api/v14/interfaces/foundry.SceneControl.html) |
| Persistencia | `game.settings.register` con `scope: "world"` y un `registerMenu` con `restricted: true` | [ClientSettings](https://foundryvtt.com/api/v14/classes/foundry.helpers.ClientSettings.html) |
| Diálogo placeholder | `DialogV2.prompt` | [DialogV2](https://foundryvtt.com/api/v14/classes/foundry.applications.api.DialogV2.html) |
|selector de imágenes| `new foundry.applications.apps.FilePicker({ type: "image", callback })` | [FilePicker](https://foundryvtt.com/api/v14/classes/foundry.applications.apps.FilePicker.html) |
| Ciclo de vida | `_prepareContext`, `_preFirstRender`, `_preClose`, `_insertElement` son hooks **protegidos y documentados** | [ApplicationV2](https://foundryvtt.com/api/v14/classes/foundry.applications.api.ApplicationV2.html) |

**Resultado:** se descartó `ApplicationV1`, el hook `renderApplicationV1` y cualquier manipulación del DOM de Foundry fuera de nuestra propia app.

---

## Paso 1 — Bootstrap del repositorio y del manifest

Se creó el repositorio público `MMillones9914/epic-select-champion` y la estructura base:

```text
module.json
package.json / tsconfig.json / vite.config.ts
src/module.ts
src/styles/epic-select-champion.scss
lang/en.json / lang/es.json
```

Decisiones:

- **TypeScript** con `strict: true` para evitar errores silenciosos en el puente con la API de Foundry. El bundle resultante es JavaScript ESM (`dist/module.mjs`), que es lo que Foundry ejecuta.
- **Vite** en modo `lib`, sin minificar, para que el código generado sea depurable desde el navegador.
- **Sass** genera `styles/epic-select-champion.css`; se commitea junto al bundle para que el manifest de `main` funcione sin esperar a CI.
- `compatibility`: `minimum: "14"`, `verified: "14.371"`. No se fija `maximum` para no romper parches de la rama 14.

**Verificación:** `npm install && npm run build` debe crear `dist/module.mjs` y `styles/epic-select-champion.css`.

---

## Paso 2 — Modelo de datos y normalización (`src/data/config.ts`)

Toda la configuración del GM vive en **un solo setting de mundo**:

```ts
interface SelectionConfig {
  background: string;
  champions: Array<{
    actorId: string;
    role: "tank" | "melee" | "ranged" | "healer" | "unassigned";
    artwork: string;
    enabled: boolean;
  }>;
}
```

Por qué un solo setting y no uno por actor:

- una sola escritura al guardar;
- la lista mantiene el **orden** que el GM elige;
- los actores borrados del mundo no rompen la configuración: se filtran al renderizar.

`normalizeConfig()` es la única entrada: deduplica `actorId`, rechaza roles desconocidos, convierte `enabled !== false` en `true` y limpia rutas con `cleanPath()`. Las mutaciones (`addChampion`, `removeChampion`) son puras y devuelven un objeto nuevo, por lo que se pueden testear sin Foundry.

`cleanPath()` elimina `< > " ' ( ) \ { } ;` y saltos de línea. Es lo que evita que una ruta maliciosa se convierta en `background-image: url(...)` inyectable.

**Verificación:** `npm test` cubre duplicados, roles inválidos, rutas peligrosas y mutaciones.

---

## Paso 3 — Roles como fuente única (`src/data/roles.ts`)

Los cuatro roles pedidos más un fallback:

- `Tank`, `Melee DPS`, `Ranged DPS`, `Healer` → se muestran en la barra de filtros.
- `Unassigned` → se puede asignar en configuración, pero no tiene botón propio de filtro; esos campeones aparecen en **All**.

Cada rol guarda `labelKey` e `icon`. Ni la configuración ni las plantillas definen colores o textos propios: todo viene de aquí y de `lang/*.json`.

**Verificación:** cambiar un `labelKey` debe reflejarse en la barra de filtros y en la configuración sin tocar las vistas.

---

## Paso 4 — Registro en `init` y panel de herramientas (`src/module.ts`, `src/hooks/scene-controls.ts`)

En `init` se hacen tres cosas, en este orden:

1. `registerSettings()` registra el setting de mundo.
2. `game.settings.registerMenu(...)` registra el acceso desde *Game Settings* (además del botón del panel).
3. `Hooks.on("getSceneControlButtons", registerSceneControls)` se suscribe al hook.

`loadTemplates()` se lanza en `init` sin bloquear con las seis plantillas (`config`, `selection` y los cuatro partials de `templates/tabs/`): cuando el GM pulsa un botón (ya en `ready`) están cacheadas. Se añade `.catch()` para dejar constancia en consola si falla una carga.

`registerSceneControls()` calcula `lastOrder = max(order)` y crea:

```text
controls["epic-select-champion"] = {
  name, title, icon: fa-solid fa-crown, order: lastOrder + 1,
  tools: {
    start:     { icon: fa-solid fa-play,   button: true, onChange: openSelection },
    configure: { icon: fa-solid fa-sliders, button: true, onChange: openConfig },
  },
};
```

El grupo se ve **solo para GM** (`if (!game.user.isGM) return`).

**Verificación dentro de Foundry:** recargar el mundo con el módulo activo → el último grupo de la barra de herramientas debe ser *Champion Select* con dos botones. Con un usuario jugador, el grupo no aparece.

---

## Paso 5 — Ventana de configuración (`src/apps/config-app.ts`, `templates/config.hbs`)

Características implementadas:

- `ApplicationV2` **con marco**, 760×640, redimensionable.
- `PARTS.main.template = TEMPLATES.config`, con `scrollable: [".esc-config__rows"]`.
- `_prepareContext()` prepara filas con el nombre real del actor; si el actor ya no existe, marca la fila como `is-missing` y muestra su ID para que el GM pueda corregirlo.
- **Draft local:** `this.draft` conserva los cambios sin guardar. Antes de añadir o eliminar una fila se llama a `#readForm()`, así que escribir en un campo y después pulsar *Add champion* no pierde lo escrito.
- `data-action="pickImage"` abre `FilePicker` y escribe la ruta elegida en el input `background`.
- `data-action="save"` normaliza, escribe el setting, muestra notificación y cierra.
- `data-action="cancel"` cierra sin guardar.
- `_canRender()` bloquea la ventana para no-GM como segunda barrera de seguridad.

**Verificación:** cambiar el fondo, añadir dos actores, asignar roles, guardar y recargar la página. Los valores deben permanecer. Probar también *Browse images* y comprobar que la ruta aparece en el campo.

---

## Paso 6 — Overlay zen (`src/apps/selection-app.ts`, `templates/selection.hbs`)

Aquí está el núcleo visual:

- `window: { frame: false, positioned: false }` y `position: { width: "100%", height: "100%" }`.
- `_insertElement()` hace `document.body.appendChild(element)` en lugar de insertar dentro de `#ui`. Esto es clave: permite ocultar `#ui`, `#board`, `#hud`, `#tooltip` y `#context-menu` con CSS sin ocultar nuestra propia app.
- `_preFirstRender()` añade `body.epic-select-active` y registra `Esc` para cerrar; `_preClose()` revierte ambos. No queda estado residual.
- `z-index: 2147483000` mantiene el modo zen por encima del resto; al abrir `DialogV2` se baja a `1` temporalmente (Paso 7).
- La cabecera solo muestra el título; la **X** va en la esquina superior derecha, por encima del fondo.
- El cuerpo es una rejilla: **izquierda** = carril vertical de filtros junto a las tarjetas de campeones + tarjeta *Create your own*; **derecha** = rombos dorados + panel de ficha (detallado en los Pasos 11–13).
- Al pulsar un filtro o una tarjeta se re-renderiza con `this.render({ force: true })`; si el campeón seleccionado desaparece del filtro, se selecciona automáticamente el primero visible.
- El fondo se inyecta como `background-image: {{{backgroundStyle}}}` desde `cssUrl()`, ya sanitizado en el Paso 2.

**Verificación:** pulsar *Start selection*. Debe verse **solo** el overlay: ni herramientas, ni chat, ni escena. Probar los cuatro filtros del carril izquierdo, seleccionar un campeón, comprobar que el dossier cambia a la derecha, pulsar `Esc` y verificar que la interfaz de Foundry vuelve exactamente como estaba.

---

## Paso 7 — Tarjeta «Crear personaje»

La tarjeta siempre se renderiza al final de la lista, incluso si no hay campeones. Su acción llama a:

```ts
await foundry.applications.api.DialogV2.prompt({
  window: { title: t("EPIC_SELECT.selection.custom.dialogTitle") },
  content: `<p>${t("EPIC_SELECT.selection.custom.dialogContent")}</p>`,
  modal: true,
  ok: { label: t("EPIC_SELECT.selection.custom.ok") },
});
```

Es deliberadamente un placeholder: deja el cableado listo para que el hito M5 sustituya el diálogo por el formulario de creación sin tocar el overlay.

Mientras el diálogo está abierto se baja temporalmente el `z-index` del overlay (`1` en estilo inline) y se marca `#dialogOpen` para que `Esc` cierre el diálogo y no el overlay. `DialogV2` se inserta en `document.body` y usa `bringToFront()`, por lo que queda visible por encima. Al cerrarse se eliminan ambos estados. No se toca `#ui`.

**Verificación:** pulsar la tarjeta debe abrir el diálogo **sobre** el fondo zen; al cerrarlo el overlay sigue intacto.

---

## Paso 8 — SCSS y accesibilidad

- Prefijo `esc-` en todas las clases; variables al inicio del archivo.
- `object-fit: cover` en tarjetas, `contain` en el arte grande para no recortar ilustraciones.
- `aria-pressed` en filtros y tarjetas; `aria-label` en la X.
- `:focus-visible` con cambio de borde dorado.
- `@container` en el panel derecho coloca la descripción al costado del arte si hay ancho suficiente y la baja debajo cuando no lo hay; también adapta la rejilla de atributos.
- Media query a 1100 px convierte el carril de filtros en fila horizontal y apila lista y detalle.
- El degradado `::before` del overlay garantiza legibilidad incluso con un fondo claro personalizado.

**Verificación:** tabular con `Tab` desde el overlay; el foco debe recorrer la X, los filtros, las tarjetas, la tarjeta de creación y los cuatro rombos.

---

## Paso 9 — Build, tests y publicación

Comandos, en este orden:

```bash
npm run check   # TypeScript estricto, sin salida
npm test        # lógica pura
npm run build   # CSS + bundle
npm run zip     # paquete para release
```

Flujo de publicación:

1. Commit de los artefactos generados (`dist/`, `styles/`).
2. `git tag v0.2.0 && git push --follow-tags` (o `gh release create v0.2.0 epic-select-champion.zip`).
3. El workflow `.github/workflows/release.yml` ejecuta los mismos comandos, crea `epic-select-champion.zip` y publica el release.
4. El `download` del manifest apunta a ese ZIP; el `manifest` apunta al `module.json` de `main`.

**Verificación final en Foundry:** instalar desde la URL del manifest en un mundo limpio, activar el módulo, crear dos actores de prueba, configurarlos y ejecutar el flujo completo como GM.

---

## Paso 10 — Arrastrar actores en configuración (v0.2.0)

Para que el GM no tenga que elegir actores de un desplegable uno a uno, `SelectionConfigApp` enlaza un controlador oficial de Foundry v14 en `_onRender()`:

```ts
new foundry.applications.ux.DragDrop({
  dropSelector: ".esc-config__section--roster",
  permissions: { drop: () => game.user.isGM },
  callbacks: { dragenter, dragleave, dragover, drop },
}).bind(this.element);
```

El enlace se hace una sola vez por elemento (`data-esc-drop-bound`), para no duplicar listeners al re-renderizar. En `drop` se extraen los datos con `foundry.applications.ux.TextEditor.getDragEventData(event)`, se resuelve el UUID con `foundry.utils.fromUuid()` y se comprueba que el actor pertenece a `game.actors`. Así se evita añadir actores de compendios que luego aparecerían como *missing*. Antes de mutar se llama a `#readForm()`, por lo que los cambios sin guardar se conservan; `addChampion()` rechaza duplicados y se notifica al GM.

**Verificación:** abrir *Configure selection* y arrastrar un actor desde el panel lateral de Actores. Debe aparecer una nueva fila con su nombre, sin perder los roles ya escritos. Repetir el mismo actor debe avisar de que ya está en la lista.

---

## Paso 11 — Filtros a la izquierda y rombos dorados (v0.2.0)

La distribución del Paso 6 se refina sin cambiar la división general:

- `esc-selection__left` es una rejilla de `128px` + `1fr`: el carril vertical de filtros queda **junto a** las tarjetas de campeones. En pantallas ≤1100 px pasa a fila horizontal.
- `esc-diamonds` es un rail vertical **`position: fixed` en el borde derecho de toda la ventana** (fuera de `.esc-selection__panel`, para que `container-type: inline-size` no lo atrape), con cuatro botones de `clip-path: polygon(50% 0, 100% 50%, 50% 100%, 0 50%)`, degradado dorado y un icono centrado sin rotar. El texto queda como etiqueta accesible oculta y se muestra en `title`.
- Por defecto el rail está oculto (`opacity: 0`, `pointer-events: none`, desplazado fuera de la pantalla). `SelectionApp` escucha `pointermove` en el overlay y muestra `.is-visible` cuando el cursor está a ≤36 px del borde derecho (también al enfocar un botón con `Tab`), y lo oculta de nuevo tras **3 segundos**.
- Los botones usan `data-action="detail-tab"` (no `tab`): `ApplicationV2` reserva internamente `data-action="tab"` para `_onClickTab()` y no delega esos clics a `_onClickAction()`. Al re-renderizar (`_onRender`) se reaplica `.is-visible` al nuevo rail y el temporizador consulta el elemento actual.
- Estado activo: degradado más brillante, halo dorado e icono oscuro. El estado se guarda en `#tab` y se recupera al cambiar de campeón.

**Verificación:** al abrir el overlay los rombos se ven 3 s y desaparecen; acercar el mouse al borde derecho los hace reaparecer. Pulsar cada rombo (incluido *Statistics*) debe cambiar solo el panel derecho; cambiar de campeón debe conservar la pestaña activa.

---

## Paso 12 — Proyección agnóstica de la ficha (`src/data/actor-sheet.ts`)

`buildActorDetail(actor, options)` es una función pura que convierte `actor.system` + `actor.items` en los view models de las cuatro pestañas. No importa globals de Foundry, así que está cubierta por Vitest.

- **Descripción/historia:** `extractDescription()` recorre rutas habituales (`details.biography.value`, `details.biography.public`, `details.description`, `details.history`, `details.notes`, `biography.value`, `description`, …) y `toPlainText()` convierte el rich text a texto legible escapado por Handlebars (sin inyectar HTML). Antes de quitar etiquetas, `translateFoundryRefs()` detecta los códigos `@` de Foundry (`@UUID[…]{Etiqueta}`, `@Compendium[…]{Etiqueta}`, `@Actor[…]`, …) y los traduce a nombres legibles: usa la `{etiqueta}` si existe, si no el nombre resuelto vía `fromUuid()` y, en último caso, un título formateado a partir del objetivo.
- **Línea descriptiva bajo el arte:** `getSummary()` reúne especie (`details.species` o `details.race`), clase (`details.class` o ítem `class`), subclase (`details.subclass` o ítem `subclass`) y trasfondo (`details.background`), en ese orden y sin repetir valores, como texto descriptivo debajo de la imagen.
- **Perfil:** `TRAIT_FIELDS` fija el orden del resto: **género primero**, después edad, altura, peso, ojos, piel, cabello, tamaño, alineamiento y nivel. Solo se renderizan los campos con valor.
- **Atributos:** `str`, `dex`, `con`, `int`, `wis`, `cha` con valor, modificador (calculado si falta) y salvación; la competencia se toma de `system.saves[key].proficient` (forma de dnd5e) o de `system.abilities[key].proficient`, y `isProficient()` admite tanto booleanos como números. `isBest` marca los valores más altos (máximo > 10, dentro de 1 punto del máximo) para resaltarlos.
- **Competencias:** salvaciones, `system.skills` y `system.tools` más ítems de tipo `tool` con competencia.
- **Iconos y tooltips:** `ABILITY_ICONS` asigna a los atributos `fa-hand-fist` (Fuerza), `fa-shoe-prints` (Destreza), `fa-heart` (Constitución), `fa-brain` (Inteligencia), `fa-eye` (Sabiduría) y `fa-masks-theater` (Carisma). `DetailLabelOptions` acepta `icon(kind, key)` (icono pequeño de manual para skills y herramientas), `tooltip(kind, key, label, value)` y `resolveRef(target, type)`. `SelectionApp.#prepareDetail()` precarga en caché los documentos referenciados por `CONFIG.DND5E.abilities[*].reference`, `CONFIG.DND5E.skills[*].reference`, `CONFIG.DND5E.tools[*].id` y los `@` de las descripciones; con ellos construye tooltips legibles (`Atributo central: Fuerza (+3) — …`) a partir del texto de reglas de Foundry, ya traducido de sus `@UUID`. No hay clics en las estadísticas: solo `title` con el tooltip.
- **Rasgos y conjuros:** ítems `feat`/`feature` y `spell`, separando trucos (`level === 0`) y agrupando el resto por nivel.
- **Inventario:** ítems físicos ordenados con los equipados primero, con cantidad y peso.

En `SelectionApp.#prepareDetail()` se resuelven UUIDs de `species`, `race`, `class`, `subclass`, `background` y `alignment` con `foundry.utils.fromUuid()` (formato de dnd5e v5) y se pasan las etiquetas de `CONFIG.DND5E.skills` cuando existen; si el sistema no las aporta se usa `prettyLabel()`.

**Verificación:** `npm test` incluye un actor de ejemplo con biografía HTML, seis atributos, salvaciones, skills, herramientas, rasgo, truco, conjuro de nivel 3 y dos objetos; comprueba orden de rasgos, signos `+/-`, agrupación y orden de inventario.

---

## Paso 13 — Cuatro pestañas de dossier (`templates/tabs/*.hbs`)

Cada pestaña es un partial cargado en `init` y renderizado condicionalmente desde `selection.hbs` según `tab`:

0. **Cabecera compartida** (`renderBackdrop()` en `src/data/backdrop.ts`, inyectada como `{{{backdrop}}}` en `identity.hbs` y `stats.hbs`, estilo `.esc-backdrop`): la usan **Identity** y **Statistics** con el mismo aspecto, sin depender de partials anidados con argumentos hash. Muestra el arte del campeón como fondo (`opacity` configurable, `background-image` desde `cssUrl`, `background-size: cover`) encuadrado según `artworkY` (`center <Y>%`, por defecto `25 %`) y con opacidad `artworkOpacity` (0–100%, por defecto `100%`), anclado al borde superior del panel con scroll y desplazándose con el contenido. La cabecera es más alta (`clamp(240px, 32vh, 340px)`) y sin `overflow: hidden`. Se mantiene nítido el primer 28 % y se difumina gradualmente con varias paradas (`mask-image: #000 0% → #000 28% → rgba(…,.85) 45% → rgba(…,.55) 65% → rgba(…,.2) 82% → transparent 96%`), de modo que la imagen se desvanece antes del borde inferior sin cortes bruscos. **El arte actúa como fondo:** `.esc-backdrop__image` tiene `z-index: -1` y `.esc-backdrop` usa `pointer-events: none` (reactivado en la imagen y los controles), mientras el primer bloque del dossier (`.esc-identity > .esc-backdrop + *`, `.esc-stats > .esc-backdrop + *`) sube con `margin-top: clamp(-190px, -17vh, -130px)`, `z-index: 1` y superficie oscura semitransparente para superponerse al tramo desvanecido. El título localizado usa la fuente de display de Foundry (`var(--font-h1, "Modesto Condensed", "Cinzel", serif)`), mayúsculas y espaciado, con `pointer-events: none`.
   - **Botón al pasar el mouse y ajuste vertical/opacidad:** al hacer hover sobre la imagen aparece `.esc-backdrop__frame-btn` (*Cuadrar imagen / Frame image*), también accesible por foco/hover directo. Al pulsarlo (`data-action="frame-backdrop"`) se alterna `.is-framing`, que muestra un control con etiquetas *Arriba / Abajo*, un `input[type="range"]` vertical (`0–100 %`) para la posición, un deslizador de **opacidad** (`0–100 %`, vista previa en vivo) y un botón *Listo*; botón y control tienen `z-index: 20`, por encima de todos los bloques, y el panel no recorta la cabecera. Además `.esc-backdrop__image` admite arrastre vertical directo (`cursor: ns-resize`, `pointerdown`/`pointermove`/`pointerup`/`pointercancel` enlazados una sola vez sobre el elemento raíz, captura de puntero y delta solo en `clientY`). Ambos métodos actualizan `background-position-y`/`opacity` en vivo y al soltar guardan en `ChampionEntry.artworkY` y `artworkOpacity` del setting de mundo (`setConfig`), por campeón y en ambas pestañas; `#readForm()` de `ConfigApp` preserva esos campos al guardar la configuración.
1. **Identity** (`identity.hbs`): **todos los bloques a ancho completo** (`grid-template-columns: 1fr`). Debajo de la cabecera compartida (*Identidad / Identity*), `.esc-identity__header` muestra nombre, rol e icono y la línea descriptiva *especie · clase · subclase · trasfondo*; después `.esc-identity__info` apila, en este orden: **Personaje / Character** (`esc-traits--stacked`, una fila por campo a ancho completo), **Perfil** (rasgos) y **Descripción e historia**, con `12px` de separación. El bloque **Personaje** (`getCharacter()` en `src/data/actor-sheet.ts`, contexto `detail.sheet.character`) muestra **tipo de criatura, velocidad, sentidos (incluida la percepción pasiva), resistencias, vulnerabilidades, competencias con armas, competencias con armaduras y lenguajes**; si un campo está vacío se muestra `—`. Lee `details.type`, `attributes.movement`, `attributes.senses`, `skills.prc.passive` y `traits` (`dr`, `dv`, `weaponProf`, `armorProf`, `languages`), con etiquetas localizadas desde `CONFIG.DND5E` vía `DetailLabelOptions.traitLabel` en `SelectionApp.#prepareDetail()` y respaldo genérico para otros sistemas.
2. **Statistics** (`stats.hbs`): debajo de la cabecera compartida (*Estadísticas / Statistics* desde `EPIC_SELECT.stats.title`), los seis atributos **sin borde** a ancho completo con su icono FontAwesome (puño, pie, corazón, cerebro, ojo, máscaras de teatro), valor grande, modificador, píldora de salvación y resaltado dorado (`is-best`) para los mejores; debajo, **Tiradas de salvación** a todo el ancho y **Habilidades** / **Instrumentos y herramientas** como tablas responsivas de 2 o más columnas (`repeat(auto-fit, minmax(min(180px, 45%), 1fr))`). Todas las celdas comparten el **mismo borde** y una única línea `icono - nombre - modificador`, con iconos **de 12 px** (con `!important` para vencer `body.game .app img`) y texto sin negrita. Ningún elemento es clickeable: todos llevan un `title` de tooltip que explica qué es y muestra la regla resumida de Foundry. Los `@container` adaptan la fila de atributos a 3 o 2 columnas cuando el panel se estrecha.
3. **Features & spells** (`magic.hbs`): rasgos, trucos y conjuros agrupados por `Nivel N`, con un fragmento de descripción.
4. **Inventory** (`inventory.hbs`): lista con miniatura, etiqueta *Equipado*, tipo, cantidad, peso y descripción breve.

**Verificación:** en un actor dnd5e con biografía larga, comprobar que **Identity** y **Statistics** muestran el arte y el título localizado en fuente de display desplazándose al hacer scroll, que el arte y su degradado quedan **detrás** del primer bloque del dossier (superpuesto más arriba, ~50 px extra), que todos los bloques de Identity cubren el ancho completo y que el bloque **Personaje** aparece antes que Perfil con tipo de criatura, velocidad, sentidos, resistencias, vulnerabilidades, competencias con armas y armaduras y lenguajes; que al pasar el mouse sobre la imagen aparece el botón *Cuadrar imagen*, que abre el control vertical *Arriba / Abajo* y la **opacidad** por encima de todo, y que tanto los controles como el arrastre reencuadran solo esa imagen y conservan posición/opacidad al cambiar de pestaña o de campeón (y tras recargar); que Statistics conserva los iconos pedidos, las tablas de borde uniforme con `icono - nombre - modificador` en una línea y los tooltips sin clics; y que el panel derecho es más estrecho que la lista de personajes.

---

## Paso 14 — Investigación de creación de personajes (D&D 2024 + Foundry/dnd5e v5)

Antes de tocar código se verificaron las fuentes oficiales:

| Tema | Hallazgo | Fuente |
|---|---|---|
| Orden canónico 2024 | 1) Clase, 2) Origen (trasfondo + especie + idiomas), 3) Puntuaciones (array estándar / 4d6 descartando el menor / 27 puntos + ajustes del trasfondo, máx. 20), 4) Alineamiento, 5) Detalles (PG, CA, iniciativa, salvaciones, habilidades, Percepción pasiva, CD/espacios de conjuro, equipo) | [D&D Beyond — Creating a Character (BR 2024)](https://www.dndbeyond.com/sources/dnd/br-2024/creating-a-character) |
| Compendiums 2024 | `dnd5e.classes24`, `dnd5e.origins24` (backgrounds + species), `dnd5e.feats24`, `dnd5e.spells24`, `dnd5e.equipment24`, `dnd5e.content24`, `dnd5e.subclasses`; la especie sigue siendo un ítem `race` | [dnd5e `release-5.3.3`](https://github.com/foundryvtt/dnd5e/tree/release-5.3.3), `system.json` (`compatibility.verified: "14"`) |
| Avances | `AdvancementManager.forNewItem()` / `forLevelChange()` aplica las decisiones de los ítems oficiales (competencias, herramientas, idiomas, dote, ajustes `AbilityScoreImprovement`, PG, maestrías, conjuros) sobre un clon del Actor | `module/applications/advancement/advancement-manager.mjs` |
| Equipo inicial | Clases y trasfondos traen `system.startingEquipment` como árbol (`AND`/`OR`), aunque el GM podrá definir listas manuales por clase y trasfondo | `packs/_source/classes24/fighter/fighter.yml`, `packs/_source/origins24/backgrounds/acolyte.yml` |
| Tabpanel v14 | `ApplicationV2.TABS` con `labelPrefix`, `changeTab`, `_prepareTabs` y `nav[data-group]` + `section.tab[data-tab]` | [ApplicationV2](https://foundryvtt.com/api/v14/classes/foundry.applications.api.ApplicationV2.html), [ApplicationTabsConfiguration](https://foundryvtt.com/api/v14/interfaces/foundry.applications.types.ApplicationTabsConfiguration.html) |

**Decisión de arquitectura:** el asistente recoge las decisiones en un borrador con el **orden visual inmersivo** elegido por el usuario (Facción → Especie → Clase → Subclase → Magias → Trasfondo → Dotes → Estadísticas → Equipo) y las aplica internamente en el **orden canónico de dnd5e**, creando un Actor real con ítems de los compendiums y delegando los cálculos derivados en `AdvancementManager`. Nunca se calculan PG, CA, iniciativa ni CD a mano.

**Verificación:** sin cambios de código en este paso; decisiones confirmadas con el usuario antes de editar.

---

## Paso 15 — Parte 1: tabpanel Selección/Creación y modelo `CreationConfig`

Objetivo: abrir la puerta a la creación sin tocar el comportamiento de la selección de campeones.

1. **Modelo separado** (`src/data/creation-config.ts`): `CreationConfig` vive en su propio setting de mundo (`epic-select-champion.creationConfig`) para no alterar `SelectionConfig`. Guarda:
   - `startingLevel` (1–20, por defecto 1): decide si se piden subclase y dotes.
   - `abilityMethod`: `standardArray`, `pointBuy27`, `roll4d6`.
   - `abilityAdjustment`: `twoAndOne` (+2/+1 o +1/+1/+1) o `allThree`.
   - `factionsEnabled`: interruptor del GM; si está desactivado, el jugador puede elegir cualquier especie.
   - `sources`: lista de compendiums en formato `ámbito.paquete`, validada y sin duplicados.
   - `backdrops`: fondo a pantalla completa por paso (`faction`, `species`, `class`, `stats`, `equipment`), con `path` saneado por `cleanPath`, encuadre vertical `y` y `opacity` (0–100 %), reutilizando `clampBackdropY`/`clampBackdropOpacity`/`cssUrl`.
   - `normalizeCreationConfig()` defiende el setting contra entradas corruptas; `creationBackdropStyle()` construye el CSS inline seguro; `getCreationConfigLabelKeys()` da etiquetas e iconos por paso.
2. **Settings** (`src/settings.ts`): `registerSettings()` registra el nuevo setting de mundo y se añaden `getCreationConfig()` / `setCreationConfig()`.
3. **Tabpanel** (`src/apps/config-app.ts`, `templates/config.hbs`, `templates/config-selection.hbs`, `templates/config-creation.hbs`):
   - El cambio entre pestañas es **explícito** (`data-action="switchConfigTab"` + `#activateTab()`), sin depender de `ApplicationV2.TABS`, `_prepareTabs` ni `changeTab` de v14: el botón activo y el `section` visible se alternan a mano y `#syncDrafts()` conserva los cambios del formulario antes de cada cambio. `_prepareContext()` construye `tabs` con etiquetas localizadas y `activeTab`, y `openConfig()` captura y notifica cualquier error de renderizado.
   - El formulario envuelve los dos `section.tab` y el `footer` compartido; los partials se registran en `TEMPLATES` y se cargan en `init`.
   - Se conserva el `draft` de selección y se añade `creationDraft`. Antes de cualquier acción (`add`, `remove`, `addSource`, `removeSource`, `pickImage`, `pickCreationImage`) o `save`, `#syncDrafts()` lee **ambas** pestañas del DOM para no perder cambios al cambiar de tab.
   - La pestaña de creación permite elegir nivel, método y ajuste, activar facciones, añadir/quitar compendiums instalados o escritos a mano y configurar el fondo, encuadre vertical y opacidad de cada paso (con `FilePicker`).
4. **Estilos** (`src/styles/epic-select-champion.scss`): `.esc-config` pasa a columna flexible; `.esc-config__tabs`, `.esc-config__tab`, `.esc-config__tabpanel` y los bloques `__creation-grid`, `__sources*`, `__backdrops`, `__backdrop*`, `__framing` mantienen la estética dorada del selector. El footer queda fijo abajo y el panel de creación tiene scroll propio.
5. **i18n** (`lang/es.json`, `lang/en.json`): claves nuevas para las pestañas, reglas, métodos, fuentes y fondos (171 claves en cada idioma).
6. **Pruebas** (`tests/creation-config.test.ts`): valida defaults, rangos, deduplicación de compendiums, saneado de fondos y claves de etiquetas.

**Verificación dentro de Foundry:** abrir *Configuración del módulo → Configurar selección y creación*; comprobar que la pestaña **Selección de campeones** conserva fondo, roster, arrastre de actores y encuadre/opacidad por campeón; en **Creación de héroes**, cambiar nivel/método/ajuste/facciones, añadir y quitar fuentes, elegir fondos con `FilePicker` y mover los deslizadores; guardar, recargar y confirmar que todo persiste y que cambiar de pestaña no descarta ediciones. Comando local: `npm run check && npm test && npm run build` (30/30 pruebas).

---

## Paso 16 — Próximos hitos (creación del héroe, por partes)

Orden visual del jugador: **Facción → Especie → Clase → Subclase → Magias → Trasfondo → Dotes → Estadísticas → Equipo → Revisión** (los pasos que no apliquen según nivel/clase/facción se omiten).

1. **Parte 2 — Motor `CreationDraft`:** estado por paso, navegación y adaptador del orden visual al orden canónico de dnd5e.
2. **Parte 3 — Paso Facción** (opcional): fondo propio, info editable y filtro de especies.
3. **Parte 4 — Paso Especie:** fondo distinto por especie, ficha editable, identidad completa (nombre, género, edad, altura, peso, apariencia, personalidad, fe, ojos, cabello, piel, trasfondo/alineamiento) y cuadrícula de alineamiento de 2 ejes (1 por eje, máx. 2 marcas → alineamiento canónico).
4. **Parte 5 — Paso Clase y Subclase:** filtro Especie×Clase y fondos propios.
5. **Parte 6 — Paso Magias/Trucos, Trasfondo y Dotes:** apartado propio para clases mágicas justo tras la clase.
6. **Parte 7 — Paso Estadísticas:** método fijado por el GM + ajustes del trasfondo y fondo propio.
7. **Parte 8 — Paso Equipo inicial:** listas manuales del GM por clase y por trasfondo, con casilla *«Asignar equipamiento inicial a los 2»*, y revisión final.
8. **Parte 9 — Creación real:** `Actor.create` + `AdvancementManager`, `ownership` por jugador y visibilidad/edición en el selector (cada jugador edita solo sus héroes y ve el resto de la party en solo lectura; el GM edita todo).
9. **Parte 10 — i18n, SCSS, documentación, pruebas y release.**

---

## Paso 17 — Fuentes por manual completo (v0.6.0)

Primera pieza de las reglas de creación, solicitada antes de seguir con el resto de pasos:

1. **Menú dedicado** (`src/apps/manual-picker.ts`, `templates/manual-picker.hbs`, `.esc-manual-picker` en SCSS): `ManualPickerApp` lista una sola vez cada **paquete/manual instalado** por su nombre principal (`game.system.title` / `game.modules.get(scope).title`, con `scope` como respaldo), sin mostrar compendiums segmentados ni formatos `ámbito.paquete`.
2. **Todo el contenido de cada manual** (`src/data/manuals.ts`): `getInstalledManuals()` agrupa `game.packs` por ámbito; `resolveManualSources(manuals)` devuelve **todos** los compendiums pertenecientes a los ámbitos marcados. `CreationConfig` guarda `manuals` (ámbitos elegidos) y `sources` (compendiums resueltos) en el setting de mundo `epic-select-champion.creationConfig`.
3. **Persistencia inmediata**: al confirmar el menú se guarda con `setCreationConfig()` y se refresca la configuración; el botón *Guardar* principal también conserva `manuals` y recalcula `sources`. `normalizeCreationConfig()` sigue validando ambos campos y `deriveManualsFromSources()` migra configuraciones antiguas basadas en `sources`.
4. **Orden**: la sección de manuales va **primera** en la pestaña *Creación de héroes*, antes de las reglas; muestra solo los nombres principales de los manuales elegidos y el botón *Elegir manuales*.
5. **i18n y pruebas**: claves `EPIC_SELECT.configCreation.manuals*` y `manualPicker.*` (172 por idioma); `tests/manuals.test.ts` verifica agrupación por manual y resolución completa de compendiums.

---

## Paso 18 — Paso de facciones y asignación de especies (v0.7.0)

Segunda pieza de las reglas de creación:

1. **Reglas** (`templates/config-creation.hbs`): se elimina el check `factionsEnabled`; en su lugar aparece una breve descripción del paso de facciones y el botón **Configurar facciones** con el contador (0 por defecto).
2. **Menú de facciones** (`src/apps/faction-config.ts`, `templates/faction-config.hbs`, `.esc-faction-config`): permite añadir/quitar facciones (nombre, descripción breve e **Icono de facción** con `FilePicker` y vista previa), con 0 facciones por defecto. Al existir al menos una, muestra automáticamente las **especies disponibles en los compendiums de los manuales elegidos**; con 2 o más facciones, cada especie tiene un selector para decidir a qué facción pertenece (o *Sin facción* para excluirla) y un check **«Mostrar especies sin facción en la lista del jugador»** (`showUnassignedSpecies`). Con una sola facción, todas se asignan a ella por defecto. Las acciones y los re-renders se encolan (`#enqueue`) y el índice de especies se cachea por conjunto de fuentes, evitando el desfase de un render al crear varias facciones seguidas.
3. **Descubrimiento de especies** (`src/data/factions.ts`): `getAvailableSpecies()` recorre `game.packs` filtrados por `CreationConfig.sources` y usa `pack.getIndex({ fields: ["type", "img"] })`, aceptando documentos `Item` de tipo `race` (dnd5e 2024/2014) o `species`; identifica cada especie por su UUID de compendium.
4. **Persistencia** (`src/data/creation-config.ts`): `factions: FactionDefinition[]` y `speciesFactions: Record<uuid, factionId>` en `CreationConfig` (setting de mundo); `factionsEnabled` se deriva de `factions.length > 0`. `normalizeCreationConfig()` sanea ids/nombres y poda asignaciones huérfanas; `UNASSIGNED_FACTION = "none"` conserva exclusiones explícitas.
5. **i18n y pruebas**: 189 claves por idioma; `tests/factions.test.ts` y `tests/creation-config.test.ts` cubren descubrimiento de especies, altas/bajas de facciones, rutas de imagen saneadas y asignaciones.

---

## Paso 19 — Selector de clases por especie (v0.9.4)

Tercera pieza de las reglas de creación, simplificada a selección directa:

1. **Opción en la configuración** (`templates/config-creation.hbs`): sección **«Especies y clases que puede aprender»** con el botón **Configurar clases por especie** y un contador de especies con ajustes.
2. **Menú por especie** (`src/apps/species-class-config.ts`, `templates/species-class-config.hbs`, `.esc-species-class-config`): columna izquierda de especies y columna derecha de clases. Se **selecciona una especie** (queda resaltada) y a la derecha se muestran todas las clases con un **interruptor** para habilitar/deshabilitar cada clase para esa especie. Todo está habilitado por defecto.
3. **Imágenes**: `getAvailableSpecies()` y `getAvailableClasses()` leen `img` del índice del compendium (`pack.getIndex({ fields: ["type", "img"] })`) y lo sanean con `cleanPath`; si el manual trae imagen se usa automáticamente. Pulsar una imagen abre `FilePicker` para guardar una sobreescritura en `speciesIcons` / `classIcons`, con botón para volver a la imagen del manual (también por clic derecho).
4. **Fuentes, facciones y persistencia**: `CreationConfig.speciesClasses` guarda `speciesUuid → classUuid[]` permitidos (ausente = todas las clases habilitadas). La lista de especies usa `playerSpecies()` (`src/data/factions.ts`), que respeta `speciesFactions` y `showUnassignedSpecies`; `normalizeCreationConfig()` sanea enlaces e iconos.
5. **i18n y pruebas**: 212 claves por idioma; `tests/species-classes.test.ts`, `tests/factions.test.ts` y `tests/creation-config.test.ts` cubren descubrimiento de imágenes, habilitación por especie, iconos, saneado y filtrado por facciones.

## Paso 19 (histórico) — Tablero visual de clases por especie (v0.9.1)

Tercera pieza de las reglas de creación, remodelada como tablero de arrastre con cuerdas:

1. **Opción en la configuración** (`templates/config-creation.hbs`): sección **«Especies y clases que puede aprender»** con el botón **Configurar clases por especie** y un contador de especies con enlaces configurados (0 por defecto = todo habilitado).
2. **Tablero visual** (`src/apps/species-class-config.ts`, `templates/species-class-config.hbs`, `.esc-species-class-config`): columna izquierda de especies y columna derecha de clases, con `foundry.applications.ux.DragDrop`. Al arrastrar la imagen de una especie hasta una clase, se traza una **cuerda** SVG curvada entre ambos iconos (con vista previa en vivo durante el arrastre); pulsar una cuerda elimina el enlace. Los paths se recalculan al hacer render, scroll y resize.
3. **Imágenes**: `getAvailableSpecies()` y `getAvailableClasses()` leen `img` del índice del compendium (`pack.getIndex({ fields: ["type", "img"] })`) y lo sanean con `cleanPath`; si el manual trae imagen se usa automáticamente. Pulsar cualquier imagen abre `FilePicker` para guardar una sobreescritura en `speciesIcons` / `classIcons`, con botón para volver a la imagen del manual. El **clic derecho** sobre la imagen de una clase abre un menú contextual para cambiar su imagen, restaurar la del manual o **deshabilitar/habilitarla** (`disabledClasses`); las clases deshabilitadas no aceptan cuerdas ni cuentan como permitidas.
4. **Fuentes, facciones y persistencia**: `CreationConfig.speciesClasses` guarda `speciesUuid → classUuid[]` permitidos (ausente = todas las clases habilitadas, `[]` = ninguna). La lista de especies usa `playerSpecies()` (`src/data/factions.ts`), que respeta `speciesFactions` y `showUnassignedSpecies`; `normalizeCreationConfig()` sanea enlaces, iconos y clases deshabilitadas.
5. **i18n y pruebas**: 210 claves por idioma; `tests/species-classes.test.ts`, `tests/factions.test.ts` y `tests/creation-config.test.ts` cubren descubrimiento de imágenes, enlaces por arrastre, iconos, clases deshabilitadas, saneado y filtrado por facciones.

---

## Paso 20 — Parte 2: asistente del jugador, pantalla de facciones (v0.10.0)

Primera pantalla del asistente, solicitada antes de continuar con el resto de pasos:

1. **Entrada**: `templates/selection.hbs` conserva el botón «Crear el tuyo», pero `selection-app.ts` sustituye el diálogo de próximamente por `openHeroCreation()` (`src/apps/creation-app.ts`).
2. **Validación y estado**: `src/data/creation-draft.ts` define `CreationDraft` (`factionId`), `createDraft()`, `visibleSteps()` (muestra el paso de facción solo si `config.factions.length > 0`) y `withDraftFaction()`. El fondo del paso usa `creationBackdropStyle(config.backdrops.faction)`; `isHeroCreationOpen()` evita que `Escape` cierre el selector mientras el asistente está encima.
3. **Interfaz** (`templates/creation.hbs`, `.esc-creation` en SCSS): título «Elige tu facción» arriba, fila centrada de facciones con logo central y tamaño calculado según su número, nombre revelado y brillo dorado al pasar el cursor, selección persistente iluminada con la descripción a la derecha, y botón circular de «Proseguir» abajo a la derecha. Si no hay facciones, muestra un aviso.
4. **Alcance**: «Proseguir» aún no avanza (los pasos de especie, clase y siguientes se implementan en entregas posteriores); no se crea ningún actor ni se escribe en el mundo.
5. **i18n y pruebas**: 215 claves por idioma; `tests/creation-draft.test.ts` cubre el estado inicial, la selección y la visibilidad condicional del paso.

---

## Paso 21 — Fondo por facción con opacidad general (v0.11.0)

1. **Modelo**: `FactionDefinition.background` guarda la ruta saneada del fondo propio de cada facción; `normalizeCreationConfig()` la sanea junto al logo.
2. **Menú de facciones** (`templates/faction-config.hbs`, `src/apps/faction-config.ts`): campo de fondo justo debajo del logo, con `FilePicker` (implementación configurada por el hosting) y miniatura de vista previa.
3. **Asistente**: `factionBackdropStyle()` aplica el fondo de la facción seleccionada usando siempre el encuadre vertical y la **opacidad general** del paso de facción; si la facción no tiene fondo, se usa el fondo por defecto del paso.
4. **Pruebas**: 44 tests; `tests/creation-config.test.ts` y `tests/creation-draft.test.ts` cubren el saneado del fondo y el uso de encuadre/opacidad compartidos.

---

## Paso 22 — Parte 3: pantalla de especies (v0.12.0 / ajustes v0.12.1-v0.12.2)

1. **Navegación y estado**: `CREATION_STEPS` pasa a `["faction", "species"]` y `CreationDraft` guarda `speciesUuid` además de `factionId`. La flecha de «Elige tu facción» avanza al paso de especies, con botón de volver y preservación de la selección en ambos sentidos. `visibleSteps()` muestra el paso de facción solo si hay facciones; sin ellas el asistente arranca directamente en especies.
2. **Fondo y facción**: el paso de especies usa `creationBackdropStyle(config.backdrops.species)` (encuadre vertical y opacidad generales); la cabecera muestra el logo de la facción elegida en la esquina superior derecha si existe.
3. **Interfaz** (`templates/creation.hbs`, `.esc-creation__species-*` en SCSS): columna vertical de especies a la izquierda (`playerSpecies()`, `speciesImage()`), selección con brillo dorado, imagen grande de la especie en vertical a su derecha (sin borde/panel) y columna de rasgos a la derecha.
4. **Rasgos** (`src/data/species-traits.ts`): `loadSpeciesDetails()` carga el documento del compendium con `foundry.utils.fromUuid()` y extrae la descripción, los rasgos embebidos (`system.traits`, `system.features`, `data.items`) y también los ítems concedidos por `advancement` (ItemGrant/ItemChoice, dnd5e 2024). Resuelve referencias `@UUID` a nombres reales y muestra datos básicos (tipo, tamaño, velocidad, sentidos) desde el documento del manual.
5. **Configuración GM**: además del icono pequeño, cada especie puede tener una `speciesArtwork` (imagen grande) configurable desde el menú de clases por especie.
6. **i18n y pruebas**: 223 claves por idioma; 50 tests en total, incluyendo `tests/species-traits.test.ts` y la ampliación de `tests/creation-draft.test.ts`.

1. **Navegación y estado**: `CREATION_STEPS` pasa a `["faction", "species"]` y `CreationDraft` guarda `speciesUuid` además de `factionId`. La flecha de «Elige tu facción» avanza al paso de especies, con botón de volver y preservación de la selección en ambos sentidos. `visibleSteps()` muestra el paso de facción solo si hay facciones; sin ellas el asistente arranca directamente en especies.
2. **Fondo y facción**: el paso de especies usa `creationBackdropStyle(config.backdrops.species)` (encuadre vertical y opacidad generales); la cabecera muestra el logo de la facción elegida en la esquina superior derecha si existe.
3. **Interfaz** (`templates/creation.hbs`, `.esc-creation__species-*` en SCSS): columna vertical de especies a la izquierda (`playerSpecies()`, `speciesImage()`), selección con brillo dorado, imagen grande de la especie en vertical a su derecha y columna de rasgos a la derecha.
4. **Rasgos** (`src/data/species-traits.ts`): `loadSpeciesDetails()` carga el documento del compendium con `foundry.utils.fromUuid()` y extrae la descripción, los rasgos embebidos (`system.traits`, `system.features`, `data.items`) y la lista simple de nombres de dnd5e 2024, convirtiendo el texto enriquecido a texto plano.
5. **i18n y pruebas**: 221 claves por idioma; 49 tests en total, incluyendo `tests/species-traits.test.ts` y la ampliación de `tests/creation-draft.test.ts`.

## Apéndice A — Decisiones descartadas

| Opción descartada | Motivo |
|---|---|
| `Application` (V1) | Deprecada en v14; `ApplicationV2` es la API pública recomendada. |
| Inyectar botones con `getApplicationHeaderButtons` | El pedido pide el panel de herramientas; `getSceneControlButtons` es el hook oficial. |
| Esconder `#ui` con `display:none` desde dentro de `#ui` | También escondería nuestra app; por eso se inserta el overlay en `document.body`. |
| Un setting por actor | Más escrituras y orden no garantizado. |
| Detectar roles desde datos del sistema | El módulo debe funcionar con cualquier sistema; el GM decide el rol. |

## Apéndice B — Solución de problemas

| Síntoma | Causa probable | Acción |
|---|---|---|
| No aparece el grupo en la barra | Módulo desactivado o usuario no GM | Activar módulo / entrar como GM. |
| La pantalla queda oscura sin contenido | `loadTemplates` falló | Revisar consola; recargar el mundo. |
| El fondo no se ve | Ruta con caracteres no permitidos | Usar `cleanPath`: solo letras, números, `/`, `.`, `-`, `_`, `:` y espacios. |
| El overlay no tapa el chat | CSS no cargado | Comprobar que `styles/epic-select-champion.css` esté en `module.json`. |
| Los cambios no se guardan | Setting de mundo sin permisos | El GM debe ser el que guarda. |
| Arrastrar un actor no añade fila | Actor de compendio o no del mundo | Arrastra actores del panel *Actors* del mundo. |
| La descripción no aparece | El sistema usa otra ruta en `actor.system` | Añadir la ruta a `extractDescription()` en `src/data/actor-sheet.ts`. |
