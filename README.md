# Epic Select Champion

Módulo para **Foundry VTT v14** que muestra un selector de campeones a pantalla completa, con modo zen, filtros por rol, arte destacado y un dossier con la ficha del personaje.

> Estado actual: **v0.4.0**. Configuración por arrastrar y soltar, filtros a la izquierda y pestañas de ficha (identidad, estadísticas, rasgos, conjuros e inventario). El rombo de Conjuros solo aparece para clases mágicas. La tarjeta «Crear personaje» abre un diálogo placeholder; la creación real llegará en el hito siguiente.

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
   - **Arrastra actores** desde el panel lateral hasta la zona *Drop actors here*, o usa **Add champion**. Solo se añaden actores del mundo.
   - Asigna a cada uno el rol: `Tank`, `Melee DPS`, `Ranged DPS` o `Healer` (también existe `Unassigned`).
   - Opcionalmente sobrescribe el `Artwork path`; si lo dejas vacío se usa `actor.img`.
   - Desmarca **Show** para ocultar un campeón sin borrarlo.
   - Pulsa **Save configuration**.
3. Pulsa **Start selection**. La pantalla se cubre por completo:
   - **Izquierda:** barra vertical de filtros por rol junto a la lista de campeones y la tarjeta **Create your own**.
   - Tanto en **Identity** como en **Statistics**, la imagen del campeón (opacidad completa, encuadrada en el rostro) y el título localizado (*Identidad / Identity*, *Estadísticas / Statistics*) en fuente de display forman una cabecera anclada arriba dentro del panel con scroll: se desplazan juntos con el contenido, y el arte se desvanece gradualmente **detrás** de los bloques del dossier, que suben a superponerse a la parte inferior del degradado como fondo. El cuadro del dossier es algo más estrecho que la lista de personajes.
   - **Ajuste vertical de la imagen:** al pasar el mouse por encima del arte aparece el botón **«Cuadrar imagen»**; pulsalo para abrir el control vertical *Arriba / Abajo* y el deslizador de **opacidad**, o arrastra directamente la imagen **solo arriba o abajo** para centrar mejor al personaje. El ajuste se guarda **por campeón** en la configuración del mundo y se aplica en ambas pestañas.
   - **Derecha:** dossier con **Identity** (a ancho completo: cabecera con nombre, rol y línea *especie · clase · subclase · trasfondo*, y debajo un bloque **Personaje / Character** con tipo de criatura, velocidad, sentidos, resistencias, vulnerabilidades, competencias con armas y armaduras y lenguajes, antes que **Perfil** y **Historia/descripción**), **Statistics** (atributos sin bordes con puño/pie/corazón/cerebro/ojo/máscaras resaltando los mejores; salvaciones a todo el ancho y habilidades e instrumentos en tablas de 2 o más columnas con bordes uniformes, iconos pequeños en una línea `icono - nombre - modificador` y tooltips explicativos sin clics), **Features & spells** (rasgos, trucos y conjuros) e **Inventory**. Los códigos `@` de Foundry en descripciones se traducen a texto legible.
   - Los cuatro **rombos dorados** están fijos en el borde derecho de la ventana: aparecen al acercar el mouse a ese borde (o al enfocarlos con `Tab`) y se ocultan a los 3 segundos.
   - La **X** superior derecha (o `Esc`) cierra el overlay.

El dossier lee los campos habituales de `actor.system` (biografía, detalles, atributos, movement, senses, traits, skills, tools e ítems), por lo que funciona sin tocar actores ni depender de un sistema concreto; cuando detecta datos de dnd5e aprovecha `CONFIG.DND5E` para localizar los rasgos de Personaje y resuelve UUIDs de raza/clase.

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
