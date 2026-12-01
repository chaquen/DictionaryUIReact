# Project Structure

## Árbol de directorios

```text
DictionaryUIReact/
├── specs/                 ← fuente de verdad (constitution, mission, tech-stack, structure)
├── plans/                 ← current.md (feature activo) y backlog.md
├── .sdd/                  ← prompts y adaptadores del flujo SDD
├── public/                ← favicon, manifest e íconos
├── index.html             ← punto de entrada HTML de Vite
├── vite.config.js         ← configuración de Vite y Vitest
├── vercel.json            ← reescritura de rutas de la SPA
└── src/
    ├── main.jsx           ← arranque: crea repositorios y monta <App/>
    ├── App.jsx            ← rutas: /, /learn, /review, /daily, /practice, /escape, /words, /search, /lab
    ├── domain/            ← modelo y lógica pura: Word, eventos, gamificación, métricas, ruta, reto diario,
    │   │                     pronunciación, práctica, escape room
    │   └── scheduling/    ← contrato SchedulingStrategy, fsrs6 y leitner
    ├── data/              ← datos estáticos: ngsl/ (lista NGSL 1.2) y escapeRoom/ (escenarios)
    ├── repositories/
    │   ├── contracts.js   ← contratos y assertImplements
    │   ├── index.js       ← raíz de composición
    │   ├── freeDictionary/     ← WordLookupRepository + mapper + fixtures
    │   ├── wikimediaCommons/   ← PronunciationRepository + fixtures
    │   ├── images/             ← ImageRepository (ARASAAC; Commons y Openverse sin usar)
    │   ├── aiTutor/            ← AiTutorRepository (Prompt API de Chrome) y adaptador sin IA
    │   ├── ai/                 ← juez de imágenes con IA (sin usar)
    │   ├── translation/        ← TranslationRepository (Translator API de Chrome)
    │   ├── vocabulary/         ← VocabularyListRepository (NGSL)
    │   ├── decorators/         ← withPronunciation, withImageRelevance
    │   ├── shared/             ← jsonStore sobre localStorage
    │   └── savedWords/, review/, learningEvents/, learningPath/, preferences/,
    │       dailyChallenge/, companion/   ← adaptadores localStorage
    ├── context/           ← RepositoryProvider, LearningContext, LearningPathContext, AppProviders
    ├── hooks/             ← búsqueda, colección, voz, reconocimiento de voz, IA, imágenes, reto diario
    ├── components/        ← UI por pantalla: home/, learn/, review/, daily/, practice/, companion/, escape/,
    │                         pronunciation/, lab/, layout/, common/ y los componentes de búsqueda y colección
    ├── i18n/              ← catálogos de ayuda bilingüe por idioma (help.es.js) y <Bi>, <BiLabel>, <HelpLine>
    └── test/              ← setup de Vitest, fakes en memoria y LanguageModel falso
```

## Módulos principales

<!-- Formato: Módulo | Responsabilidad | Dependencias internas -->
- `domain` | Modelo y reglas puras (palabras, eventos, repaso, gamificación, métricas, juegos) | ninguna
- `data` | Listas y escenarios estáticos en JSON | ninguna
- `repositories` | Contratos, adaptadores y composición | `domain`, `data` (NGSL)
- `context` | Inyecta los repositorios, el estado de aprendizaje y el idioma de ayuda en React | `repositories` (solo en `main.jsx`), `domain`, `i18n`
- `hooks` | Estado de búsqueda, colección, voz, IA e imágenes | `context`, `domain`
- `components` | UI | `hooks`, `context`, `domain`, `i18n`, `data` (escenarios del escape room)
- `i18n` | Catálogos de ayuda bilingüe por idioma | ninguna

## Flujo de datos de alto nivel
<!-- Diagrama en texto o descripción del flujo principal del sistema. -->

- Búsqueda: `WordSearch` → `useWordLookup` → `withPronunciation`
  (Free Dictionary + Wikimedia Commons en paralelo) → `Word` de dominio → `WordDetails`.
- Colección: `SaveWordButton` / `SavedWordsGrid` → `useSavedWords` → adaptador `localStorage` (guarda el `Word` de dominio
  y crea su tarjeta de repaso).
- Pronunciación: `PronounceButton` → `useSpeech` → grabación humana o, si no hay, la mejor voz sintética instalada.
- Aprendizaje: cada acción (aprender, repasar, reto, ejercicio, sala…) → `LearningContext.record` → `LearningEvent` en
  `localStorage` → puntos, rachas y logros (`gamification`) y métricas por idea en el Lab (`metrics`).
- IA local: pantalla → `useAiTutor` → `AiTutorRepository` (Prompt API con esquema JSON) → resultado `ok` / `error`; sin
  IA, la idea se oculta o se juega sin ella.

## Puntos de entrada

- Dev: `pnpm dev` (http://localhost:5173)
- Test: `pnpm test:run`
- Prod: `pnpm build` → `dist/` servido como sitio estático en Vercel
- CI: `.github/workflows/ci.yml`
