# Tech Stack

## Runtime / Lenguaje

- Lenguaje: JavaScript (ES2022, ES modules) + JSX
- Versión: Node.js 20.19+ o 22.12+ (requisito de Vite 8); desarrollo local con Node 24
- Package manager: pnpm (lockfile `pnpm-lock.yaml`)

## Frameworks y librerías core

| Librería | Versión | Propósito |
|----------|---------|-----------|
| react / react-dom | 19.3.1 | UI (ADR 2026-11-19: React 19 para usar three.js con `@react-three/fiber`) |
| three · @react-three/fiber · @react-three/drei | 0.187.0 · 9.8.2 · 10.7.9 | Escena 3D del escape room (#16) |
| react-router-dom | 7.18.5 | Rutas de la SPA (una por idea) |
| ts-fsrs | 5.4.2 | Algoritmo FSRS-6 del repaso espaciado (#1) |
| react-bootstrap | 2.10.10 | Componentes de UI |
| bootstrap | 5.3.9 | Estilos |
| react-bootstrap-icons | 1.11.6 | Iconos |
| vite | 8.3.8 | Dev server y build (dev) |
| @vitejs/plugin-react | 6.3.0 | Soporte React en Vite (dev) |
| vitest | 5.1.0 | Runner de tests (dev) |
| jsdom | 31.0.1 | DOM para tests (dev) |
| @testing-library/react · jest-dom · user-event | 16.3.3 · 7.0.1 · 14.6.12 | Tests de componentes (dev) |

## Infraestructura

- Base de datos: ninguna; colección, repaso, eventos de aprendizaje, ruta y preferencias en `localStorage`
- APIs externas: Free Dictionary API (definiciones), Wikimedia Commons API (grabaciones de pronunciación), ARASAAC
  (pictogramas)
- APIs del navegador (en el dispositivo, sin clave): Prompt API de Chrome con Gemini Nano (ejercicios, compañero y escape
  room), Translator API de Chrome (ayuda en español), Web Speech API (reconocimiento y síntesis de voz) y WebGL (escena
  3D)
- Deploy: Vercel (integración GitHub): producción en https://dictionary-ui-react.vercel.app desde `master`, y una vista previa por PR
- CI/CD: GitHub Actions, `.github/workflows/ci.yml`, job `validate`, con Node según `.nvmrc` (22) y pnpm según `packageManager` (11.1.2)
- Repositorio: GitHub `chaquen/DictionaryUIReact`, rama principal `master`

## Herramientas de desarrollo

- Editor / IDE: no especificado
- Agente de IA: Claude Code
- Linter / Formatter: ninguno configurado

## Dependencias críticas (no cambiar sin ADR)

- React 19 (`@react-three/fiber` 9 exige `>=19 <19.4`; react-bootstrap 2 y react-router-dom 7 lo soportan)
- Free Dictionary API — fuente de definiciones
- Wikimedia Commons — fuente de audio humano
- Prompt API de Chrome (Gemini Nano) — IA local de las ideas #7, #9 y #16
