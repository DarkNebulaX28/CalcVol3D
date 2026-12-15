# Arquitectura Técnica de CalcVol 3D

Este documento describe la arquitectura interna, las decisiones técnicas y los contratos de **CalcVol 3D**.

---

## 1. Principios de diseño

- **Screaming Architecture + Clean Architecture**: cada dominio en `src/domains/` modela un concepto del negocio matemático (`MathParser`, `SolidGeometry`, `IntegralCalculus`, `LineIntegrals`, `StudyExercises`) sin importar React Native, Expo ni WebGL.
- **100% Offline**: toda la evaluación simbólica/numérica, la generación de mallas y el renderizado WebGL se ejecutan localmente en el dispositivo sin conexión ni dependencias externas de red.
- **Seguridad sin `eval()`**: el parser compila expresiones a cierres JavaScript tipados sobre un AST validado.

---

## 2. Dominios (`src/domains/`)

| Dominio | Responsabilidad principal | Archivos clave |
| :--- | :--- | :--- |
| `MathParser` | Tokenización, normalización Unicode (`≤`, `≥`, `π`, `θ`, `ρ`, `φ`), multiplicación implícita, soporte de variables `x, y, z, r, theta, rho, phi, t, u, v` y compilación a funciones rápidas. | `tokenizer.ts`, `parser.ts`, `evaluator.ts`, `constraints.ts`, `prettyFormat.ts` |
| `SolidGeometry` | Construcción CSG desde restricciones, recorte exacto por superficie (`surfaceClipper.ts`) para eliminar dientes de sierra en intersecciones, Marching Cubes refinado con bisección + gradientes suaves, proyecciones 2D, cortes `A(c)` y pasos pedagógicos de volumen (`volumeSteps.ts`). | `solidBuilder.ts`, `surfaceClipper.ts`, `marchingCubes.ts`, `projectionsAndSlices.ts`, `volumeSteps.ts` |
| `IntegralCalculus` | Cuadratura compuesta de Gauss-Legendre de 8 nodos por subintervalo, soporte para dobles y triples en Cartesianas, Polares/Cilíndricas y Esféricas, detección de formas cerradas y generación de pasos guiados con evaluación de sección media. | `gaussLegendre.ts`, `integrator.ts`, `symbolicFormat.ts` |
| `LineIntegrals` | Evaluación de $\int_C f\,ds$ y $\int_C \vec{F}\cdot d\vec{r}$ sobre curvas $\vec{r}(t)$, cálculo de longitud de arco, detección de curvas cerradas, generación de polilíneas 3D, flechas de orientación, campo vectorial coloreado por trabajo y cortina escalar. | `evaluator.ts`, `geometryBuilder.ts`, `presets.ts` |
| `StudyExercises` | Catálogo de 12 sólidos clásicos de Cálculo Vectorial y verificador diagnóstico de límites estudiantiles. | `catalog.ts`, `verifier.ts` |

---

## 3. Pipeline de renderizado 3D (`src/rendering/` y `src/components/`)

- **En móvil nativo (iOS/Android)**: `SolidViewport3D.tsx` embebe un `react-native-webview` local con HTML5 WebGL (`webviewSceneHtml.ts`) con `antialias: true` y escalado nativo DPR. Las mallas (`Float32Array`) se serializan mediante un codec Base64 binario (`meshCodec.ts`) sin overhead JSON por vértice.
- **En Web**: `SolidViewport3D.web.tsx` usa directamente un `<canvas>` HTML5 compartido con `WebGLSolidRenderer.ts`.
- **Por qué no `expo-gl`**: `expo-gl` desactiva MSAA en Android y presentó fallos de inicialización en Expo Go (`GLUtils.js` / `GLView.js`). El motor WebView/Canvas garantiza antialiasing real y compatibilidad inmediata con Expo Go.
- **Overlays de Líneas de Línea**: `WebGLSolidRenderer` y `webviewSceneHtml` aceptan un `lineOverlay` opcional con cortina translúcida (`curtainBuf`), trayectoria cyan (`curveBuf`), flechas tangentes ámbar (`arrowBuf`) y vectores del campo coloreados por vértice (`vectorFieldBuf`).

---

## 4. Sistema Adaptativo (`src/theme/layoutProfile.ts` y `useResponsiveLayout.ts`)

`computeLayoutProfile(width, height)` determina el perfil de diseño de forma pura y testeable:

- **`isSplitView`**: `true` cuando `width >= 720` o cuando el dispositivo está en horizontal con `width >= 620`. Activa la vista lado a lado (visor 3D a la izquierda con `fillContainer={true}` y panel de controles/pasos/teclado a la derecha).
- **`isCompactLandscape`**: `true` cuando `width > height` y `height < 480` (teléfonos en horizontal). Reduce la altura de la barra de pestañas, alinea sus etiquetas junto al icono y compacta las teclas de `GeoGebraMathKeyboard`.
- **`gridColumns`**: `3` columnas (`width >= 1100`), `2` (`width >= 680`), `1` (`< 680`) para la Biblioteca de Sólidos.
