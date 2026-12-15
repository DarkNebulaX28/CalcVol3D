# CalcVol 3D — Estudio de Sólidos con Integrales Dobles y Triples

Aplicación móvil offline construida con **React Native + Expo (Expo Router + TypeScript)** y motor **WebGL (`expo-gl`)** para visualizar sólidos en 3D a partir de ecuaciones/desigualdades y practicar el planteamiento de integrales dobles y triples.

## Funcionalidades principales

- **Constructor de Sólidos 3D (`Sólido 3D`)**:
  - Grafica sólidos en tiempo real mediante *Marching Cubes* CSG combinando múltiples desigualdades (`z <= 4 - x^2 - y^2`, `x^2 + y^2 <= 4`, `rho <= 2`, `phi <= pi/4`, etc.).
  - Colorea automáticamente cada cara según la ecuación que la genera para distinguir techo, piso y paredes.
  - **Proyecciones 2D (`XY`, `XZ`, `YZ`)**: muestra la sombra sobre los planos coordenados en 3D y en una tarjeta 2D graduada con área proyectada.
  - **Cortes transversales (`Slice`)**: permite desplazar un plano de corte en `X`, `Y` o `Z`, calcular el área de la sección transversal `A(c)` y recortar el sólido.
  - **Modo 1er Octante** y **Superficies de referencia**.
- **Constructor y Calculador de Integrales (`Integrales`)**:
  - Soporta **integrales dobles** (Cartesianas, Polares) y **integrales triples** (Cartesianas en sus 6 órdenes, Cilíndricas y Esféricas).
  - Calcula el valor numérico offline mediante cuadratura compuesta de Gauss-Legendre, sugiere formas exactas con `π` y `√2` (ej. `≈ 8π`, `≈ 32π/3`) y genera una **guía paso a paso** con el Jacobiano resaltado.
  - Permite generar el sólido 3D **directamente desde los límites** de la integral.
- **Integrales de Línea (`Línea`)**:
  - Soporta **integrales de línea escalares** ($\int_C f\,ds$) y **vectoriales** ($\int_C \vec{F}\cdot d\vec{r}$) sobre curvas paramétricas 2D/3D $\vec{r}(t) = (x(t), y(t), z(t)),\; t \in [a, b]$.
  - Visualiza en 3D la curva orientada con flechas tangentes, el campo vectorial coloreado según el signo del trabajo ($\vec{F}\cdot\hat{T}$), o la cortina escalar bajo $f(\vec{r}(t))$.
  - Calcula longitud de arco, detecta curvas cerradas/circulación nula e incluye 6 ejemplos clásicos.
- **Biblioteca de 12 Sólidos Clásicos (`Biblioteca`)**:
  - Paraboloide truncado, tetraedro, cuña cilíndrica, cono y esfera ("helado"), entre dos paraboloides, cilindro parabólico, cascarón semiesférico, casquete esférico, cilindro con plano inclinado, sólido de Steinmetz, prisma triangular y cono truncado.
- **Modo Práctica (`Práctica`)**:
  - Verifica tus propios límites de integración con retroalimentación diagnóstica (detecta signos invertidos, mitades/cuartos de dominio o falta de Jacobiano) y guarda tu progreso localmente en `AsyncStorage`.

## Arquitectura

El proyecto sigue **Screaming Architecture + Clean Architecture**:

- `src/domains/MathParser/`: parser recursivo descendente seguro (sin `eval`), multiplicación implícita, transformaciones automáticas entre `(x, y, z)`, `(r, θ, z)` y `(ρ, φ, θ)`.
- `src/domains/SolidGeometry/`: Marching Cubes, construcción CSG desde restricciones, construcción paramétrica desde `IntegralSpec`, proyecciones y cortes transversales.
- `src/domains/IntegralCalculus/`: integración numérica Gauss-Legendre, reconocimiento de formas cerradas y generación de pasos guiados.
- `src/domains/LineIntegrals/`: evaluación numérica de integrales de línea escalares y vectoriales, generación de curvas 3D, flechas de campo vectorial, cortinas escalares y presets clásicos.
- `src/domains/StudyExercises/`: catálogo de 12 ejercicios clásicos y verificador diagnóstico.
- `src/rendering/`: motor 3D WebGL nativo para `expo-gl` (`WebGLSolidRenderer`, álgebra 3D con eje Z arriba).
- `src/state/` y `src/components/`: estado compartido y componentes visuales.
- `app/`: pantallas con Expo Router.

## Sintaxis soportada

- Variables cartesianas: `x`, `y`, `z`
- Variables cilíndricas/polares: `r`, `theta` (o `θ`)
- Variables esféricas: `rho` (o `ρ`), `phi` (o `φ`), `theta` (o `θ`)
- Variables paramétricas (curvas y superficies): `t`, `u`, `v`
- Operadores y constantes: `+`, `-`, `*`, `/`, `^`, `<=`, `>=`, `=`, `pi` (`π`), `e`
- Funciones: `sqrt`, `abs`, `sin`, `cos`, `tan`, `asin`, `acos`, `atan`, `atan2`, `ln`, `log`, `exp`, `min`, `max`

## Ejecución y pruebas

> En Windows PowerShell con política de scripts restringida, usa `npm.cmd` y `npx.cmd`.

```powershell
# Instalar dependencias
npm.cmd install

# Iniciar servidor de desarrollo (Expo Go en Android/iOS o Web)
npx.cmd expo start

# Ejecutar pruebas unitarias (Vitest)
npm.cmd test

# Verificar tipos TypeScript
npm.cmd run typecheck
```
