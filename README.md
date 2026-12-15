<div align="center">

<!-- BRAND:LOGO -->
<img src="./assets/images/logo-placeholder.svg" alt="CalcVol 3D Logo" width="76" height="76" />

<!-- BRAND:TITLE -->
# CalcVol 3D

**Motor interactivo 100% offline para estudiar Cálculo Vectorial: sólidos en 3D, volúmenes, integrales dobles, triples e integrales de línea.**

[![Expo SDK 58](https://img.shields.io/badge/Expo-SDK%2058-000020?style=for-the-badge&logo=expo&logoColor=white)](https://expo.dev)
[![React Native 0.88](https://img.shields.io/badge/React%20Native-0.88-61DAFB?style=for-the-badge&logo=react&logoColor=080D1A)](https://reactnative.dev)
[![TypeScript 6.0](https://img.shields.io/badge/TypeScript-6.0-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![WebGL Offline](https://img.shields.io/badge/WebGL-100%25%20Offline-0369A1?style=for-the-badge)](./docs/ARCHITECTURE.md)
[![Vitest 33/33](https://img.shields.io/badge/Tests-33%20Passing-6E9F18?style=for-the-badge&logo=vitest&logoColor=white)](./tests)
[![Multiplatform](https://img.shields.io/badge/Platforms-iOS%20%C2%B7%20Android%20%C2%B7%20Tablet%20%C2%B7%20Web-A78BFA?style=for-the-badge)](#-diseño-adaptativo-y-controles-3d)

[Por qué CalcVol 3D](#-por-qué-calcvol-3d) · [Módulos](#-módulos-principales) · [Arquitectura](#-arquitectura-e-ingeniería) · [Sintaxis](#-sintaxis-matemática-soportada) · [Inicio rápido](#-inicio-rápido) · [Marca y Logo](#-personalización-de-marca-nombre-y-logo) · [Pruebas](#-calidad-y-suite-de-pruebas) · [Roadmap](#-roadmap)

<!-- BRAND:BANNER -->
<img src="./assets/images/readme-banner.svg" alt="CalcVol 3D — NebulaX Studio" width="100%" />

</div>

---

## 🎯 Por qué CalcVol 3D

Estudiar **Cálculo Vectorial** suele fallar en la conexión entre la ecuación algebraica, la geometría 3D de la región y los límites de integración. **CalcVol 3D** cierra esa brecha directamente en el teléfono, tablet o navegador sin depender de servidores externos.

| Reto tradicional en Cálculo Vectorial | Solución en CalcVol 3D |
| :--- | :--- |
| **Visualizar intersecciones 3D** entre paraboloides, conos, cilindros y planos | Motor CSG con **recorte exacto de superficies** (`surfaceClipper.ts`), aristas de intersección nítidas y cero dientes de sierra. |
| **Entender cómo se plantean los límites** de integrales dobles y triples | **Guía interactiva paso a paso** sincronizada con el visor 3D, proyecciones `XY`/`XZ`/`YZ` y cortes transversales $A(c)$. |
| **Verificar si una integral está bien planteada** sin esperar al profesor | **Evaluador Gauss-Legendre** offline, detección de formas cerradas ($\pi$, $\sqrt{2}$, fracciones) y **verificador diagnóstico** en modo Práctica. |
| **Estudiar curvas paramétricas y campos vectoriales** en $\mathbb{R}^3$ | Módulo dedicado de **Integrales de Línea** ($\int_C f\,ds$ y $\int_C \vec{F}\cdot d\vec{r}$) con flechas de orientación, trabajo positivo/negativo y cortina escalar. |
| **Usar herramientas pesadas en el aula sin internet** | Arquitectura **100% offline** con teclado matemático estilo GeoGebra acoplado y renderizado WebGL nativo. |

---

## 🧩 Módulos principales

| Pestaña | Propósito | Capacidades destacadas |
| :--- | :--- | :--- |
| **Sólido** | Constructor 3D y Volúmenes | Entrada estilo GeoGebra (desigualdades encadenadas `0 <= z <= 4 - x^2 - y^2`), modo `1er Octante`, sombras `XY`/`XZ`/`YZ`, cortes `A(c)` con recorte en vivo, Undo/Redo y **guía de 5 pasos** del volumen. |
| **Integrales** | Dobles y Triples | Cartesianas (6 órdenes), Polares, Cilíndricas y Esféricas. Cuadratura Gauss-Legendre, Jacobiano automático, vista previa 3D generada **desde tus límites** y **5 pasos guiados**. |
| **Línea** | Escalares y Vectoriales | Curvas $\vec{r}(t) = (x(t), y(t), z(t))$, flechas tangentes $\vec{r}'(t)$, campo vectorial coloreado por signo de $\vec{F}\cdot\hat{T}$, cortina escalar, longitud de arco $L$, lazos cerrados y 6 presets. |
| **Biblioteca** | 12 Sólidos Clásicos | Catálogo buscable y filtrable (paraboloide truncado, tetraedro, cuña cilíndrica, cono y esfera, Steinmetz, etc.) con apertura directa en **3D**, **Integrales** o **Práctica**. |
| **Práctica** | Entrenamiento Diagnóstico | Pistas progresivas, sombra `XY` de apoyo y diagnóstico inteligente de errores (límites invertidos, mitades/cuartos de dominio o falta de Jacobiano) con progreso guardado en `AsyncStorage`. |

<details>
<summary><strong>Ver ejemplos listos para probar en cada módulo</strong></summary>

- **Sólido 3D — Paraboloide truncado (`V = 8π`)**:
  - Ecuación 1: `z <= 4 - x^2 - y^2`
  - Ecuación 2: `z >= 0`
- **Integral Triple Esférica — Cono y Esfera (`V = 8π(2 − √2)/3`)**:
  - `0 <= theta <= 2*pi`, `0 <= phi <= pi/4`, `0 <= rho <= 2`, integrando `1`
- **Integral de Línea Vectorial — Trabajo en campo rotacional (`25.1327 ≈ 8π`)**:
  - Curva: `x(t) = 2*cos(t)`, `y(t) = 2*sin(t)`, `z(t) = 0`, `t ∈ [0, 2*pi]`
  - Campo: `F = (-y, x, 0)`

</details>

---

## 🏗 Arquitectura e ingeniería

El proyecto sigue **Screaming Architecture + Clean Architecture** (estándar **NebulaX Studio**): toda la lógica matemática y geométrica reside en dominios puros bajo `src/domains/` sin ninguna dependencia de React Native, Expo ni WebGL.

```mermaid
flowchart TB
    UI["app/(tabs)/\n5 Pantallas Expo Router"] --> State["src/state/WorkspaceContext.tsx\nEstado global · Undo/Redo · AsyncStorage"]
    UI --> Components["src/components/\nSolidViewport3D · GeoGebraMathKeyboard · StepByStepGuide"]
    Components --> Rendering["src/rendering/\nWebGLSolidRenderer · WebView HTML5 · meshCodec Base64"]

    State --> Parser["src/domains/MathParser/\nLexer · Parser AST · Compiler"]
    State --> Solid["src/domains/SolidGeometry/\nMarching Cubes · SurfaceClipper · VolumeSteps"]
    State --> Calculus["src/domains/IntegralCalculus/\nGauss-Legendre 8 nodos · SymbolicFormat"]
    UI --> Line["src/domains/LineIntegrals/\nEvaluador · GeometryBuilder · Presets"]
    UI --> Study["src/domains/StudyExercises/\n12 Sólidos Clásicos · Verificador Diagnóstico"]
```

### Pipeline de cálculo y renderizado 100% offline

```mermaid
sequenceDiagram
    participant U as Usuario (GeoGebra Input)
    participant P as MathParser (AST sin eval)
    participant D as Dominio (SolidGeometry / LineIntegrals)
    participant C as meshCodec (Base64 Float32Array)
    participant G as WebGL (Canvas / WebView MSAA)

    U->>P: "0 <= z <= 4 - x^2 - y^2" o "r(t)"
    P->>D: Cierres compilados de alto rendimiento
    D->>C: Malla recortada + aristas + sombras + pasos
    C->>G: Transferencia binaria sin overhead JSON
    G-->>U: Render 3D suave con órbita, zoom y paneo libre
```

### Decisiones Arquitectónicas (ADRs)

| Decisión | Contexto y beneficio | Referencia |
| :--- | :--- | :--- |
| **WebGL vía `react-native-webview` + `<canvas>` Web** | Reemplazó `expo-gl` porque desactivaba MSAA en Android y fallaba en Expo Go (`GLUtils.js`). Garantiza antialiasing real y compatibilidad inmediata. | [`webviewSceneHtml.ts`](./src/rendering/webviewSceneHtml.ts) |
| **Recorte exacto por superficie (`surfaceClipper`)** | Sustituye el CSG genérico en caras de intersección usando bisección + proyección Newton y extracción de `creaseEdges`, eliminando los dientes de sierra. | [`surfaceClipper.ts`](./src/domains/SolidGeometry/surfaceClipper.ts) |
| **Parser AST compilado sin `eval()`** | Evalúa expresiones matemáticas con multiplicación implícita y variables cartesianas, cilíndricas, esféricas y paramétricas de forma segura. | [`parser.ts`](./src/domains/MathParser/parser.ts) |
| **Perfil responsivo puro** | Desacopla el cálculo de breakpoints de React Native para poder probarlo unitariamente en Vitest y compartirlo entre móvil, tablet y web. | [`layoutProfile.ts`](./src/theme/layoutProfile.ts) |

> Consulta [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md) para la documentación técnica completa.

---

## 📐 Sintaxis matemática soportada

| Categoría | Elementos aceptados |
| :--- | :--- |
| **Cartesianas** | `x`, `y`, `z` |
| **Polares / Cilíndricas** | `r`, `theta` (`θ`) |
| **Esféricas** | `rho` (`ρ`), `phi` (`φ`), `theta` (`θ`) |
| **Paramétricas (Línea / Superficies)** | `t`, `u`, `v` |
| **Relaciones y GeoGebra** | `<=` (`≤`), `>=` (`≥`), `<`, `>`, `=`, encadenadas (`0 <= z <= 4 - x^2 - y^2`) |
| **Constantes y operadores** | `pi` (`π`), `e`, `+`, `-`, `*`, `/`, `^`, multiplicación implícita (`2x`, `r cos(theta)`, `2t`) |
| **Funciones** | `sqrt`, `abs`, `sin`, `cos`, `tan`, `asin`, `acos`, `atan`, `atan2`, `ln`, `log`, `exp`, `floor`, `ceil`, `min`, `max` |

---

## 📱 Diseño adaptativo y controles 3D

La aplicación soporta **rotación libre** (`orientation: "default"`), **tablets** y **web/escritorio**:

| Perfil de pantalla | Disposición | Biblioteca | Teclado matemático |
| :--- | :--- | :--- | :--- |
| **Celular vertical** (`< 620px`) | Apilada (Visor 3D fijo arriba, controles y pasos abajo) | 1 columna | Ancho completo acoplado |
| **Celular horizontal** (`ancho ≥ 620px`, `alto < 480px`) | **Vista dividida lado a lado** + tab bar compacta | 2 columnas | Teclas compactas (`34px`) en panel derecho |
| **Tablet** (`≥ 720px`) | **Vista dividida lado a lado** con visor amplio | 2 o 3 columnas | Centrado (`maxWidth: 620px`) |

### Controles del visor 3D
- **1 dedo / Arrastrar**: rotar cámara (o **paneo libre** al activar el botón de mano).
- **2 dedos**: mover libremente por el plano y hacer pinch-zoom simultáneamente.
- **Rueda / Shift + Arrastrar (Web)**: zoom y desplazamiento libre.
- **Dock inferior**: presets `Iso`, `XY`, `XZ`, `YZ`, `+` / `−` y centrar cámara.

---

## ⚡ Inicio rápido

### Requisitos
- **Node.js 18+**
- **Expo Go** en Android/iOS (opcional, para ejecutar en dispositivo físico)

> **Nota para Windows PowerShell**: si la política de ejecución restringe scripts `.ps1`, utiliza `npm.cmd` y `npx.cmd`.

```powershell
# 1. Clonar e instalar dependencias
npm.cmd install

# 2. Iniciar servidor de desarrollo (Expo Go en Android/iOS o Web)
npx.cmd expo start

# 3. Ejecutar directamente en Web
npx.cmd expo start --web
```

---

## 🎨 Personalización de marca (Nombre y Logo)

El proyecto está estructurado para asignar el **nombre definitivo** y el **logo final** en menos de un minuto sin buscar cadenas dispersas en el código:

| Paso | Archivo | Qué actualizar |
| :---: | :--- | :--- |
| **1** | [`src/config/brand.ts`](./src/config/brand.ts) | Cambiar `name`, `shortName`, `tagline`, `slug`, `scheme` y poner `useCustomLogo: true`. |
| **2** | [`assets/images/`](./assets/images) | Reemplazar `icon.png`, `splash-icon.png`, `favicon.png` y los iconos adaptativos `android-icon-*.png`. |
| **3** | [`app.json`](./app.json) | Actualizar `"name"`, `"slug"` y `"scheme"` para los binarios nativos y Expo Router. |
| **4** | [`README.md`](./README.md) / [`assets/images/readme-banner.svg`](./assets/images/readme-banner.svg) | Reemplazar `./assets/images/logo-placeholder.svg` y los marcadores `<!-- BRAND:* -->` con el nombre y banner definitivos. |

---

## 📂 Estructura del repositorio

```text
mobil/
├── app/
│   ├── _layout.tsx                  # Root layout + WorkspaceProvider + AppErrorBoundary
│   └── (tabs)/
│       ├── _layout.tsx              # Barra de 5 pestañas adaptativa + BrandMark
│       ├── index.tsx                # Sólido 3D, cortes, sombras y pasos de volumen
│       ├── integrals.tsx            # Integrales dobles y triples + vista 3D + pasos
│       ├── line.tsx                 # Integrales de línea escalares y vectoriales
│       ├── library.tsx              # Biblioteca de 12 sólidos (grilla 1/2/3 cols)
│       └── practice.tsx             # Modo práctica con verificador diagnóstico
├── assets/images/                   # Iconos de app + logo-placeholder.svg + readme-banner.svg
├── docs/
│   └── ARCHITECTURE.md              # Referencia técnica detallada
├── src/
│   ├── config/brand.ts              # Configuración centralizada de nombre y logo
│   ├── domains/
│   │   ├── MathParser/              # Lexer, parser AST, compilador, pretty-format
│   │   ├── SolidGeometry/           # Marching Cubes, surfaceClipper, volumeSteps
│   │   ├── IntegralCalculus/        # Gauss-Legendre, pistas simbólicas, pasos
│   │   ├── LineIntegrals/           # Evaluador de línea, geometría 3D, 6 presets
│   │   └── StudyExercises/          # Catálogo de 12 sólidos y verificador diagnóstico
│   ├── rendering/                   # WebGLSolidRenderer, escena WebView, codec Base64
│   ├── components/                  # SolidViewport3D (.tsx/.web.tsx), BrandMark, Teclado, Pasos
│   ├── state/                       # WorkspaceContext (Undo/Redo + persistencia)
│   └── theme/                       # Tokens WCAG AA y layoutProfile responsivo
└── tests/                           # 7 suites Vitest (33 pruebas automatizadas)
```

---

## 🧪 Calidad y suite de pruebas

| Suite | Cobertura |
| :--- | :--- |
| [`tests/mathParser.test.ts`](./tests/mathParser.test.ts) | Tokenización, multiplicación implícita, desigualdades encadenadas, compilación AST y pretty-format. |
| [`tests/solidGeometry.test.ts`](./tests/solidGeometry.test.ts) | Marching Cubes, `surfaceClipper`, `creaseEdges`, proyecciones 2D, cortes y 5 pasos de volumen. |
| [`tests/integralCalculus.test.ts`](./tests/integralCalculus.test.ts) | Integrales dobles/triples (Cartesianas, Cilíndricas, Esféricas), formas cerradas y pasos guiados. |
| [`tests/lineIntegrals.test.ts`](./tests/lineIntegrals.test.ts) | Variable `t`, 6 presets exactos, longitud de arco, lazos cerrados, flechas 3D y cortinas escalares. |
| [`tests/studyExercises.test.ts`](./tests/studyExercises.test.ts) | Validación integral de los 12 sólidos clásicos y diagnóstico de errores estudiantiles. |
| [`tests/rendering.test.ts`](./tests/rendering.test.ts) | Round-trip Base64 `Float32Array` y validación sintáctica del motor WebGL offline. |
| [`tests/responsive.test.ts`](./tests/responsive.test.ts) | Breakpoints para móvil vertical, móvil horizontal, tablet vertical y tablet horizontal. |

```powershell
# Ejecutar pruebas unitarias
npx.cmd vitest run

# Verificar tipos TypeScript
npx.cmd tsc --noEmit

# Compilar export estático Web
npx.cmd expo export --platform web
```

---

## 🗺 Roadmap

- [x] **v1.0** — Sólidos 3D con recorte exacto, integrales dobles/triples, integrales de línea, guías paso a paso, modo Práctica, soporte tablet/rotación y preparación de marca.
- [ ] **v1.1** — Integrales de superficie paramétricas $\vec{r}(u, v)$ y cálculo de flujo $\iint_S \vec{F}\cdot d\vec{S}$.
- [ ] **v1.2** — Visualización interactiva de los teoremas de Green, Stokes y Divergencia (Gauss) + exportación de procedimientos en LaTeX/PDF.
- [ ] **v1.3** — Builds nativos firmados para Android/iOS mediante EAS Build.

---

## 🤝 Contribución y estándares (NebulaX Studio)

1. Crea una rama desde `main` (`feature/<nombre>` o `bugfix/<nombre>`). Nunca trabajes directamente sobre `main`.
2. Mantén la lógica de negocio 100% pura dentro de `src/domains/` sin importar componentes de UI.
3. Usa **Conventional Commits en español** (`feat(line-integrals): ...`, `fix(parser): ...`, `docs: ...`).
4. Asegúrate de que `npx.cmd vitest run` y `npx.cmd tsc --noEmit` pasen sin errores antes de abrir un Pull Request.

---

<div align="center">

Desarrollado bajo los estándares de ingeniería de **NebulaX Studio** · Documentación técnica en [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md)

</div>
