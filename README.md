<div align="center">

# CalcVol 3D

**Estudio interactivo y 100% offline de Cálculo Vectorial: sólidos, volúmenes, integrales dobles/triples e integrales de línea en 3D.**

[![Expo SDK 58](https://img.shields.io/badge/Expo-SDK%2058-000020?style=for-the-badge&logo=expo&logoColor=white)](https://expo.dev)
[![React Native 0.88](https://img.shields.io/badge/React%20Native-0.88-61DAFB?style=for-the-badge&logo=react&logoColor=080D1A)](https://reactnative.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-6.0-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![WebGL Offline](https://img.shields.io/badge/WebGL-100%25%20Offline-0369A1?style=for-the-badge)](./docs/ARCHITECTURE.md)
[![Vitest](https://img.shields.io/badge/Tests-Vitest-6E9F18?style=for-the-badge&logo=vitest&logoColor=white)](./tests)

</div>

---

## Tabla de contenidos

- [Qué es CalcVol 3D](#qué-es-calcvol-3d)
- [Módulos principales](#módulos-principales)
- [Arquitectura del sistema](#arquitectura-del-sistema)
- [Sintaxis matemática soportada](#sintaxis-matemática-soportada)
- [Diseño adaptativo y controles 3D](#diseño-adaptativo-y-controles-3d)
- [Inicio rápido](#inicio-rápido)
- [Estructura del proyecto](#estructura-del-proyecto)
- [Pruebas y calidad](#pruebas-y-calidad)
- [Documentación técnica](#documentación-técnica)

---

## Qué es CalcVol 3D

**CalcVol 3D** es una aplicación móvil y web diseñada para estudiar **Cálculo Vectorial** de forma visual e intuitiva, sin depender de conexión a internet ni servidores externos. Permite pasar directamente de ecuaciones e inecuaciones tipo GeoGebra a sólidos 3D recortados con precisión, plantear integrales dobles/triples y analizar integrales de línea escalares y vectoriales con **guías paso a paso sincronizadas con el visor 3D**.

---

## Módulos principales

| Pestaña | Capacidades clave |
| :--- | :--- |
| **Sólido** | Entrada estilo GeoGebra (desigualdades encadenadas, ecuaciones implícitas, modo `1er Octante`), recorte exacto entre superficies sin dientes de sierra, proyecciones `XY` / `XZ` / `YZ`, cortes transversales `A(c)` y **guía de 5 pasos** sobre cómo se construye y calcula el volumen. |
| **Integrales** | Integrales **dobles** (Cartesianas, Polares) y **triples** (Cartesianas en 6 órdenes, Cilíndricas y Esféricas). Cuadratura compuesta de Gauss-Legendre, detección de formas cerradas (`π`, `√2`, fracciones), vista previa 3D desde los límites y **procedimiento paso a paso**. |
| **Línea** | Integrales de línea **escalares** ($\int_C f\,ds$) y **vectoriales** ($\int_C \vec{F}\cdot d\vec{r}$) en curvas paramétricas 2D/3D $\vec{r}(t)$, flechas de orientación tangente, campo vectorial coloreado por signo de trabajo, cortina escalar, longitud de arco, detección de curvas cerradas y 6 presets clásicos. |
| **Biblioteca** | Catálogo de **12 sólidos clásicos** (paraboloide truncado, tetraedro, cuña cilíndrica, cono y esfera, Steinmetz, casquete esférico, etc.) con búsqueda, filtros por sistema de coordenadas y apertura directa en 3D, Integrales o Práctica. |
| **Práctica** | Modo de entrenamiento con verificador diagnóstico de límites (detecta límites invertidos, mitades/cuartos de dominio o Jacobiano faltante), pistas progresivas, sombra `XY` de apoyo y progreso persistente en `AsyncStorage`. |

---

## Arquitectura del sistema

El proyecto sigue **Screaming Architecture + Clean Architecture**: toda la lógica matemática y geométrica reside en dominios puros bajo `src/domains/` sin ninguna dependencia de React Native, Expo ni WebGL.

```mermaid
flowchart LR
    UI["app/(tabs)/\n5 Pantallas Expo Router"] --> State["src/state/WorkspaceContext.tsx\nEstado + Undo/Redo"]
    UI --> Components["src/components/\nVisor 3D, Teclado GeoGebra, Pasos"]
    Components --> Rendering["src/rendering/\nWebGLSolidRenderer + WebView HTML5"]
    State --> Parser["src/domains/MathParser/\nLexer + AST + Compiler"]
    State --> Solid["src/domains/SolidGeometry/\nMarching Cubes + SurfaceClipper"]
    State --> Calculus["src/domains/IntegralCalculus/\nGauss-Legendre + Pasos"]
    UI --> Line["src/domains/LineIntegrals/\nCurvas + Campos + Cortinas"]
    UI --> Study["src/domains/StudyExercises/\n12 Sólidos + Verificador"]
```

---

## Sintaxis matemática soportada

| Categoría | Elementos aceptados |
| :--- | :--- |
| **Variables cartesianas** | `x`, `y`, `z` |
| **Polares / Cilíndricas** | `r`, `theta` (`θ`) |
| **Esféricas** | `rho` (`ρ`), `phi` (`φ`), `theta` (`θ`) |
| **Paramétricas (Línea / Superficies)** | `t`, `u`, `v` |
| **Relaciones y GeoGebra** | `<=` (`≤`), `>=` (`≥`), `<`, `>`, `=`, desigualdades encadenadas (`0 <= z <= 4 - x^2 - y^2`) |
| **Constantes y operadores** | `pi` (`π`), `e`, `+`, `-`, `*`, `/`, `^`, multiplicación implícita (`2x`, `r cos(theta)`, `2t`) |
| **Funciones** | `sqrt`, `abs`, `sin`, `cos`, `tan`, `asin`, `acos`, `atan`, `atan2`, `ln`, `log`, `exp`, `floor`, `ceil`, `min`, `max` |

---

## Diseño adaptativo y controles 3D

La aplicación soporta **rotación libre** (`orientation: "default"`), **tablets** y **escritorio/web** mediante [`computeLayoutProfile`](file:///C:/Users/GAMING/Desktop/mobil/src/theme/layoutProfile.ts):

| Dispositivo / Orientación | Disposición de pantalla | Biblioteca | Teclado matemático |
| :--- | :--- | :--- | :--- |
| **Celular vertical** (`< 620px`) | Apilada (Visor 3D arriba, controles/pasos abajo) | 1 columna | Ancho completo acoplado |
| **Celular horizontal** (`ancho ≥ 620px`, `alto < 480px`) | **Vista dividida lado a lado** + barra de pestañas compacta | 2 columnas | Teclas compactas (`34px`) en panel derecho |
| **Tablet vertical / horizontal** (`≥ 720px`) | **Vista dividida lado a lado** con visor amplio | 2 o 3 columnas | Centrado (`maxWidth: 620px`) |

### Controles del visor 3D
- **1 dedo / Arrastrar**: rotar cámara alrededor del sólido o curva (cambia a **paneo libre** al activar el botón de mano).
- **2 dedos**: mover libremente por el plano (pan) y hacer pinch-zoom simultáneamente.
- **Rueda / Shift + Arrastrar (Web)**: zoom y desplazamiento libre.
- **Dock inferior**: vistas rápidas `Iso`, `XY`, `XZ`, `YZ`, `+` / `−` y botón de centrar cámara.

---

## Inicio rápido

### Requisitos
- **Node.js 18+**
- **Expo Go** en Android/iOS (opcional, para probar directo en dispositivo físico)

> **Nota para Windows PowerShell**: si la política de ejecución bloquea scripts `.ps1`, utiliza `npm.cmd` y `npx.cmd`.

```powershell
# 1. Instalar dependencias
npm.cmd install

# 2. Iniciar servidor de desarrollo (Expo Go / Web)
npx.cmd expo start

# 3. Abrir directamente en navegador web
npx.cmd expo start --web
```

---

## Estructura del proyecto

```text
mobil/
├── app/
│   ├── _layout.tsx                  # Root layout + WorkspaceProvider + AppErrorBoundary
│   └── (tabs)/
│       ├── _layout.tsx              # Barra de 5 pestañas adaptativa
│       ├── index.tsx                # Sólido 3D, cortes, sombras y pasos de volumen
│       ├── integrals.tsx            # Integrales dobles y triples + vista 3D + pasos
│       ├── line.tsx                 # Integrales de línea escalares y vectoriales
│       ├── library.tsx              # Biblioteca de 12 sólidos (grilla 1/2/3 cols)
│       └── practice.tsx             # Modo práctica con verificador diagnóstico
├── src/
│   ├── domains/
│   │   ├── MathParser/              # Tokenizer, parser recursivo, AST, pretty-format
│   │   ├── SolidGeometry/           # Marching Cubes, recorte exacto, proyecciones, pasos
│   │   ├── IntegralCalculus/        # Gauss-Legendre 8 nodos, pistas simbólicas, pasos
│   │   ├── LineIntegrals/           # Evaluador de línea, geometría 3D, 6 presets
│   │   └── StudyExercises/          # Catálogo de 12 ejercicios y verificador
│   ├── rendering/                   # WebGLSolidRenderer, escena WebView offline, codec Base64
│   ├── components/                  # SolidViewport3D (.tsx/.web.tsx), Teclado, Pasos, etc.
│   ├── state/                       # WorkspaceContext (Undo/Redo + persistencia)
│   └── theme/                       # Tokens WCAG AA y breakpoints responsivos
├── tests/                           # Suite Vitest (parser, cálculo, 3D, línea, responsive)
└── docs/
    └── ARCHITECTURE.md              # Referencia técnica detallada
```

---

## Pruebas y calidad

```powershell
# Ejecutar toda la suite de pruebas unitarias (Vitest)
npx.cmd vitest run

# Verificar tipos TypeScript en todo el proyecto
npx.cmd tsc --noEmit

# Compilar export estático Web
npx.cmd expo export --platform web
```

---

## Documentación técnica

Consulta [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md) para detalles sobre el motor WebGL sin `expo-gl`, el algoritmo de recorte exacto de superficies, la cuadratura numérica y la matriz de diseño adaptativo.
