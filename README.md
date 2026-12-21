# Epic Select Champion

Módulo para **Foundry VTT v14** que muestra un selector de campeones a pantalla completa, con modo zen, filtros por rol y el artwork ampliado del campeón seleccionado.

> Estado actual: **v0.1.0**. Configuración del GM y overlay zen funcionando. La tarjeta «Crear personaje» abre un diálogo placeholder; la creación real llegará en el hito siguiente.

---

## Instalación en Foundry

1. Abre **Game Settings → Manage Modules → Install Module**.
2. Pega esta URL en **Manifest URL**:

   ```text
   https://raw.githubusercontent.com/MMillones9914/epic-select-champion/main/module.json
   ```

3. Instala y activa el módulo en tu mundo.
4. También puedes descargar el ZIP desde la [última release](https://github.com/MMillones9914/epic-select-champion/releases).

Compatible con Foundry **14.x** (verificado en **14.371**). No requiere un sistema concreto: usa actores del mundo y sus imágenes.

---

## Uso (GM)

1. En el panel de herramientas aparece, al final, el grupo **Champion Select** con dos botones:
   - **Start selection** → abre el overlay zen.
   - **Configure selection** → abre la configuración.
2. En **Configure selection**:
   - Escribe o busca (`Browse images`) la imagen de fondo del modo zen.
   - Añade los actores que serán campeones.
   - Asigna a cada uno el rol: `Tank`, `Melee DPS`, `Ranged DPS` o `Healer` (también existe `Unassigned`).
   - Opcionalmente sobrescribe el `Artwork path`; si lo dejas vacío se usa `actor.img`.
   - Desmarca **Show** para ocultar un campeón sin borrarlo.
   - Pulsa **Save configuration**.
3. Pulsa **Start selection**. La pantalla se cubre por completo: arriba los filtros por rol, a la izquierda la lista de campeones más la tarjeta **Create your own**, a la derecha el artwork grande. La **X** superior derecha (o `Esc`) cierra el overlay.

Los botones del panel solo son visibles para el GM. La configuración se guarda en un setting de mundo, así que todos los clientes ven la misma lista.

---

## Desarrollo

```bash
npm install
npm run check   # tsc --noEmit
npm test        # Vitest sobre helpers puros
npm run build   # Sass + Vite -> styles/*.css y dist/module.mjs
```

Los artefactos compilados (`dist/module.mjs`, `styles/epic-select-champion.css`) se versionan para que la instalación por manifest funcione directamente desde `main`.

El manual completo de desarrollo, decisiones y verificación está en [`docs/DESARROLLO.md`](docs/DESARROLLO.md). Las convenciones para agentes están en [`AGENT.md`](AGENT.md).

---

## API pública

Tras el hook `ready`:

```js
const api = game.modules.get("epic-select-champion").api;
api.openSelection();
api.closeSelection();
api.openConfig();
```

También se emite `Hooks.on("epic-select-champion.ready", (api) => ...)`.

---

## Licencia

MIT · MMillones9914
