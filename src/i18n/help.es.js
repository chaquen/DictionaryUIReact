/**
 * Spanish help catalog (FR-017). The UI stays in English and each key adds a
 * help line in Spanish. To add a language, copy this file (e.g. `help.pt.js`),
 * translate the values and register it in `languages.js`.
 *
 * Values are strings or functions of the variables passed by the screen
 * (`{ n }`, `{ pct }`…), so each language can handle its own plurals.
 * Comments give translators the English text or the context.
 */
const plural = (n, one, many) => (n === 1 ? one : many);

export default {
  // Navigation bar
  'nav.brand': 'Diccionario',
  'nav.home': 'Inicio',
  'nav.learn': 'Aprender',
  'nav.review': 'Repasar',
  'nav.practice': 'Practicar',
  'nav.escape': 'Sala de escape',
  'nav.daily': 'Palabra del día',
  'nav.words': 'Mis palabras',
  'nav.search': 'Buscar',
  'nav.lab': 'Laboratorio',

  // Home: vocabulary path card
  'home.path.start': 'Descubre tu nivel y recibe primero las palabras más útiles.',
  'home.path.remaining': ({ n }) => plural(n, 'Hoy te espera 1 palabra nueva.', `Hoy te esperan ${n} palabras nuevas.`),
  'home.path.done': 'Ya cumpliste tu meta de palabras nuevas de hoy.',
  'home.path.startButton': 'Empezar a aprender', // "Start learning"
  'home.path.learnButton': 'Aprender palabras nuevas', // "Learn new words"
  // Home: collection and review
  'home.empty': 'Guarda palabras mientras buscas y aparecerán aquí para repasarlas.',
  'home.searchFirst': 'Busca tu primera palabra', // button "Search your first word"
  'home.review.due': ({ n }) => plural(n, 'Tienes 1 palabra para repasar hoy.', `Tienes ${n} palabras para repasar hoy.`),
  'home.review.none': 'Estás al día. No hay palabras para repasar ahora.',
  'home.review.start': 'Empezar repaso', // button "Start review"
  // Home: daily word (#3)
  'home.daily.play': 'Adivina la palabra secreta de hoy en 4 intentos.',
  'home.daily.solved': 'Adivinaste la palabra de hoy. Vuelve mañana.',
  'home.daily.played': 'Ya jugaste la palabra de hoy. Vuelve mañana.',
  'home.daily.start': 'Jugar', // button "Play"
  'home.daily.see': 'Ver resultado', // button "See result"
  // Home: game progress
  'home.streakLost': 'Tu racha terminó. ¡Estudia hoy para empezar una nueva!',
  'home.streak': 'Racha (días seguidos estudiando)',
  'home.streak.keep': 'Estudia hoy para mantener tu racha.',
  'home.level': ({ level }) => `Nivel ${level} (XP = puntos de experiencia)`,
  'home.achievements': 'Logros',

  // Achievements (keys come from `ACHIEVEMENTS` in domain/gamification.js)
  'achievement.first-word': 'Primera palabra: guarda tu primera palabra',
  'achievement.ten-words': 'Coleccionista: guarda 10 palabras',
  'achievement.first-review': 'Primer repaso: completa tu primer repaso',
  'achievement.fifty-reviews': 'Constancia: completa 50 repasos',
  'achievement.perfect-ten': 'Buena memoria: recuerda 10 palabras seguidas',
  'achievement.streak-3': 'En racha: 3 días seguidos',
  'achievement.streak-7': 'Hábito: 7 días seguidos',

  // Learn (/learn)
  'learn.title': 'Aprende palabras nuevas',
  'learn.today': ({ n, quota }) =>
    `Hoy: ${n} ${plural(n, 'palabra nueva', 'palabras nuevas')} (meta diaria: ${quota}). Las palabras que aprendes pasan a tus repasos.`,
  'learn.rank': ({ rank }) => `la n.º ${rank} más usada`, // badge "#701 most common"
  'learn.noDefinition': 'No hay una definición sencilla para esta palabra.',
  'learn.moreMeanings': 'Más significados y ejemplos',
  'learn.example': 'Ejemplo de uso',
  'learn.learnIt': 'La aprendo', // button "Learn it": save it and review it later
  'learn.knowIt': 'Ya la sé', // button "I know it": skip it
  'learn.doneToday': '¡Listo por hoy! Vuelve mañana por más palabras o sigue ahora.',
  'learn.moreButton': 'Aprender 5 más',
  'learn.listDone': 'Recorriste toda la lista. ¡Impresionante!',
  'learn.loadError': 'No se pudo cargar la lista de palabras.',
  'learn.goal': ({ pct, goal }) => `Meta de lectura: ${pct} / ${goal} palabras`,
  'learn.coverage': ({ pct, goal }) =>
    `Conoces ${pct} de cada 100 palabras de un texto común en inglés. Con ${goal} puedes leer con comodidad.`,
  'learn.sentence': 'En una frase común entenderías:',
  'learn.coverage.why': 'Palabras cortas como "the" e "is" se repiten mucho, por eso al principio el número sube rápido.',
  // Placement test
  'placement.title': '¿Cuáles de estas palabras conoces?',
  'placement.instructions': ({ step, total }) =>
    `Toca las palabras cuyo significado conoces. Así sabremos dónde empieza tu ruta (${step} de ${total}).`,
  'placement.next': 'Siguiente',
  'placement.skip': 'Saltar: empezar con las palabras más comunes',

  // Review (/review)
  'review.noWords': 'Aún no tienes palabras guardadas. Busca y guarda algunas para empezar a repasar.',
  'review.allDone': '¡Estás al día!',
  'review.summary': ({ n, correct }) => `Repasaste ${n} ${plural(n, 'palabra', 'palabras')} y recordaste ${correct}.`,
  'review.next': ({ date }) => `Próximo repaso: ${date}`,
  'review.noneScheduled': 'No hay repasos programados.',
  'review.left': ({ n, done }) => `Quedan ${n}${done ? ` · ${done} hechas` : ''}`,
  'review.question': '¿Recuerdas qué significa? Califícate, o mira primero la respuesta.',
  'review.showAnswer': 'Ver respuesta',
  'review.sayFirst': 'Primero di la palabra en voz alta para calificarte.',
  'review.allMeanings': 'Todos los significados',
  'review.noDefinition': 'No hay definiciones disponibles.',
  // Grades (keys come from `GRADES` in domain/scheduling/grades.js)
  'grade.1': 'Otra vez (la olvidé)',
  'grade.2': 'Difícil',
  'grade.3': 'Bien',
  'grade.4': 'Fácil',

  // My words (/words)
  'words.empty': 'Aún no has guardado ninguna palabra.',
  'words.details': 'Detalles',
  'words.more': ({ n }) => `+${n} ${plural(n, 'definición', 'definiciones')} más`,

  // Search (/search)
  'search.hint': 'Escribe una palabra en inglés y pulsa Search.',
  'search.button': 'Buscar',
  'search.empty': 'Escribe una palabra para buscar.',
  'search.notFound': 'No encontramos esa palabra en el diccionario. Revisa cómo se escribe.',
  'search.error': 'Hubo un problema con el diccionario. Inténtalo de nuevo en un momento.',
  'search.saveError': 'No se pudieron guardar o cargar tus palabras.',

  // Word details
  'word.save': 'Guardar palabra',
  'word.saved': 'Guardada (pulsa para quitarla)',
  'word.synonyms': 'Sinónimos (significan lo mismo)',
  'word.antonyms': 'Antónimos (significan lo contrario)',
  'word.close': 'Cerrar',
  // Parts of speech (optional: shown when the dictionary uses one of these)
  'pos.noun': 'sustantivo',
  'pos.verb': 'verbo',
  'pos.adjective': 'adjetivo',
  'pos.adverb': 'adverbio',
  'pos.pronoun': 'pronombre',
  'pos.preposition': 'preposición',
  'pos.conjunction': 'conjunción',
  'pos.interjection': 'interjección',
  'pos.determiner': 'determinante',
  'pos.article': 'artículo',
  'pos.numeral': 'numeral',

  // Word image (Wikimedia)
  'image.another': 'Otra imagen',

  // Pronunciation practice (#2)
  'say.button': 'Dilo en voz alta',
  'say.again': 'Intentar de nuevo',
  'say.listening': ({ term }) => `Escuchando… di "${term}"`,
  'say.installing': 'Descargando el modelo de voz…',
  'say.correct': '¡Bien dicho! Se entendió la palabra.',
  'say.wrong': 'No se entendió la palabra. Escúchala y vuelve a intentarlo.',
  'say.cloud': 'En este navegador tu voz se envía a Google para reconocerla.',
  'say.error.mic': 'Permite el uso del micrófono para practicar.',
  'say.error.noMic': 'No se encontró un micrófono.',
  'say.error.silence': 'No se oyó nada. Inténtalo de nuevo.',
  'say.error.network': 'En este navegador el reconocimiento de voz necesita conexión.',
  'say.error.install': 'El reconocimiento en el equipo no está disponible aquí. Pulsa de nuevo para usar el servicio de Google.',
  'say.error.generic': 'Algo salió mal. Inténtalo de nuevo.',

  // Pronunciation aids (phonetics)
  'phonetic.sayLike': ({ text }) => `Se pronuncia más o menos: ${text}`,
  'phonetic.slow': 'Escuchar lento',
  'say.diff.change': ({ target, heard, where }) => `Di /${target}/ en lugar de /${heard}/ ${where}.`,
  'say.diff.missing': ({ target, where }) => `Te faltó el sonido /${target}/ ${where}.`,
  'say.diff.extra': ({ heard, where }) => `Sobra el sonido /${heard}/ ${where}.`,
  'say.compare': 'Compara tu voz con la grabación:',
  'say.yourVoice': 'Tu voz',
  'say.native': 'Nativo',

  // Daily word (#3)
  'daily.title': 'Palabra del día',
  'daily.intro': ({ max }) => `Adivina la palabra secreta de hoy. Tienes ${max} intentos; cada fallo te da una pista.`,
  'daily.letters': ({ n }) => `${n} letras`,
  'daily.hint.audio': 'Pista 1: escucha la palabra',
  'daily.hint.firstLetter': ({ letter }) => `Pista 2: empieza por "${letter}"`,
  'daily.hint.picture': 'Pista 3: una imagen o un ejemplo',
  'daily.guess': 'Adivinar', // button "Guess"
  'daily.attemptsLeft': ({ n }) => plural(n, 'Te queda 1 intento', `Te quedan ${n} intentos`),
  'daily.listening': 'Escuchando… di tu respuesta',
  'daily.solved': ({ n, max }) => `¡La adivinaste en ${n} de ${max} intentos!`,
  'daily.failed': 'Esta vez no. Esta es la palabra de hoy:',
  'daily.inCollection': 'Ya está en tus palabras',
  'daily.share': 'Compartir resultado', // button "Share result"
  'daily.copied': '¡Copiado!',
  'daily.copyFailed': 'No se pudo copiar el resultado.',
  'daily.tomorrow': 'Vuelve mañana por una palabra nueva.',
  'daily.noWord': 'Ya conoces todas las palabras de la lista. ¡Impresionante!',

  // Practice with the on-device AI (#7)
  'practice.title': 'Practicar',
  'practice.unavailable': 'Practicar necesita la IA integrada en Chrome (Gemini Nano), que no está disponible en este navegador. El resto de la app funciona igual.',
  'practice.download.info': 'Practicar usa un modelo de IA que funciona en tu equipo: nada de lo que escribes sale de tu computador. Chrome lo descarga una sola vez.',
  'practice.download': 'Descargar el modelo de IA', // button "Download the AI model"
  'practice.needWords': ({ n }) => `Guarda al menos ${n} palabras para practicar con ellas.`,
  'practice.tab.fillIn': 'Completa la frase',
  'practice.tab.sentence': 'Escribe una frase',
  'practice.tab.story': 'Mini historia',
  'practice.tab.companion': 'Explícale a Zib',
  'practice.error.timeout': 'La IA tardó demasiado en responder. Inténtalo de nuevo.',
  'practice.error.unavailable': 'La IA de tu equipo no está disponible en este momento.',
  'practice.error.generic': 'Esta vez la IA no pudo responder. Inténtalo de nuevo.',
  'practice.retry': 'Intentar de nuevo',
  'practice.fillIn.instructions': 'Elige la palabra que completa la frase.',
  'practice.right': '¡Correcto!',
  'practice.fillIn.wrong': ({ term }) => `La palabra era "${term}".`,
  'practice.next': 'Siguiente',
  'practice.sentence.instructions': ({ term }) => `Escribe tu propia frase con "${term}".`,
  'practice.sentence.missing': ({ term }) => `Usa la palabra "${term}" en tu frase.`,
  'practice.sentence.better': 'Mejor:',
  'practice.check': 'Comprobar',
  'practice.verdict.correct': 'Correcta',
  'practice.verdict.almost': 'Casi',
  'practice.verdict.incorrect': 'Todavía no',
  'practice.nextWord': 'Siguiente palabra',
  'practice.story.instructions': 'Lee la historia y elige las palabras que faltan.',
  'practice.story.result': ({ right, total }) => `${right} de ${total} correctas.`,
  'practice.story.new': 'Otra historia',
  'practice.story.fillAll': 'Primero completa todos los espacios.',

  // Companion (#9)
  'companion.ask': ({ term }) => `Zib, un alien curioso, te pregunta qué significa "${term}". Explícaselo en inglés sencillo.`,
  'companion.askAgain': ({ term }) => `Zib te vuelve a preguntar por "${term}". Explícaselo otra vez.`,
  'companion.noQuestions': ({ date }) => (date ? `Zib no tiene preguntas por ahora. Vuelve ${date}.` : 'Zib no tiene preguntas por ahora.'),
  'companion.explain': 'Explicar', // button "Explain"
  'companion.reminder': '¿Necesitas un recordatorio?',
  'companion.short': ({ n }) => `Cuéntale un poco más: usa al menos ${n} palabras.`,
  'companion.score.great': 'Muy buena explicación',
  'companion.score.good': 'Buena explicación',
  'companion.score.weak': 'Hay que mejorarla',
  'companion.tip': 'Consejo:',
  'companion.again': ({ date }) => `Zib te volverá a preguntar esta palabra ${date}.`,
  // Sound tips (keys come from SOUND_TIPS in domain/phonetics.js)
  'sound.ae': 'Abre la boca como para decir "a", pero di "e". Está entre las dos.',
  'sound.uh': 'Una "a" corta y relajada, con la boca medio abierta.',
  'sound.schwa': 'Una vocal débil y muy corta, como una "e" perezosa. Nunca lleva acento.',
  'sound.ih': 'Una "i" corta y relajada, entre "i" y "e".',
  'sound.ee': 'Una "i" larga: sonríe y sostenla.',
  'sound.oo': 'Una "u" corta y relajada, con los labios apenas redondeados.',
  'sound.ooo': 'Una "u" larga: redondea los labios y sostenla.',
  'sound.er': 'Como una "e" con la lengua hacia atrás, casi "er", sin hacer vibrar la r.',
  'sound.th': 'Lengua entre los dientes y sopla, como la "z" de España.',
  'sound.dh': 'Lengua entre los dientes con voz, como una "d" suave ("nada").',
  'sound.sh': 'Como cuando pides silencio: "shh".',
  'sound.zh': 'Como "sh" pero con voz, como en "measure".',
  'sound.h': 'Un soplo suave, mucho más suave que la "j" española.',
  'sound.v': 'Dientes de arriba sobre el labio de abajo, con voz. No suena como "b".',
  'sound.z': 'Una "s" con zumbido, con voz, como una abeja.',
  'sound.r': 'La lengua no toca el paladar. Nunca vibra.',
  'sound.ng': 'Como la "n" de "tengo", desde atrás. La "g" no se oye.',
  'sound.j': 'Como una "y" fuerte con una "d" antes: "dy".',
  'sound.w': 'Redondea los labios como para "u" y ábrelos rápido.',

  // Translation help
  'translate.show': ({ language }) => `Ver en ${language}`, // "Show in Spanish"
  'translate.downloading': ({ pct }) => `Descargando el traductor ${pct} %…`,
  'translate.working': 'Traduciendo…',
  'translate.unavailable': 'Este navegador no puede traducir. Prueba con Chrome de escritorio.',
  'translate.failed': 'No se pudo traducir ahora. Inténtalo de nuevo.',

  // Ideas switched off
  'idea.disabled': ({ title }) => `"${title}" está desactivada. Puedes activarla de nuevo en el Laboratorio.`,
  // Ideas (keys come from `IDEAS` in domain/ideas.js)
  'idea.learn': 'Ruta de vocabulario esencial: palabras nuevas cada día, las más útiles primero',
  'idea.review': 'Repaso espaciado: repasa tus palabras justo antes de olvidarlas',
  'idea.gamification': 'Mecánicas de juego: rachas, puntos de experiencia, niveles y logros',
  'idea.pronunciation': 'Pronunciación: di la palabra en voz alta y descubre si se entendió',
  'idea.daily': 'Palabra del día: adivina una palabra secreta cada día con pistas y comparte el resultado sin revelarla',
  'idea.exercises': 'Ejercicios con IA: completa oraciones, escribe las tuyas y lee una mini historia con tus palabras (IA en tu equipo)',
  'idea.companion': 'Compañero: Zib, un alien curioso, te pide que le expliques tus palabras (IA en tu equipo)',
  'idea.escape': 'Sala de escape: ayuda a Zib a reparar su nave y volver a casa escribiendo en inglés qué hacer',
  'idea.images': 'Imágenes: un pictograma que muestra el significado de sustantivos y verbos',
  'idea.translation': 'Ayuda de traducción: traducción opcional de palabras y definiciones en tu equipo',

  // Escape room (/escape)
  'escape.title': 'La nave de Zib',
  'escape.subtitle': 'Una sala de escape: escribe en inglés lo que quieres hacer.',
  'escape.goalTitle': 'Tu misión',
  'escape.goal': 'Repara la nave para que Zib pueda volver a casa. Hay 6 cosas por hacer, una después de otra.',
  'escape.howToTitle': 'Cómo se juega',
  'escape.howTo.click': 'Haz clic en una cosa de la nave (o en su nombre) para mirarla.',
  'escape.howTo.write': 'Escribe en inglés qué hacer con ella: un verbo y la cosa, por ejemplo "turn on the flashlight" (enciende la linterna).',
  'escape.howTo.progress': 'Cada acción correcta repara una parte de la nave y te deja ver la siguiente.',
  'escape.howTo.hint': 'Si no sabes qué hacer, pídele una pista a Zib.',
  'escape.progress': ({ done, total }) => `Nave reparada: ${done} de ${total}`,
  'escape.tip': 'Escribe un verbo y una cosa: "open the drawer" (abre el cajón), "look at the map" (mira el mapa).',
  'escape.unknown': 'Zib no entiende. Prueba una frase corta con un verbo, como "open the drawer" (abre el cajón).',
  'escape.noVerb': ({ name }) => `¿Qué quieres hacer con "${name}"? Escribe también un verbo, como "look at the ${name}" (mira…).`,
  'escape.already': 'Ya hiciste eso.',
  'escape.start': 'Empezar',
  'escape.things': 'Cosas en la nave:',
  'escape.dark': 'Está oscuro: solo ves lo que tienes al lado.',
  'escape.do': 'Hacerlo',
  'escape.hint': 'Pedir una pista a Zib',
  'escape.stuck': '¿Atascado? Zib te puede ayudar.',
  'escape.understoodByAi': 'entendido por la IA',
  'escape.ai.on': 'La IA de tu equipo ayuda a Zib a entenderte y a hablar con tus palabras.',
  'escape.ai.offer': 'Opcional: descarga la IA integrada en Chrome para que Zib entienda más formas de decir las cosas.',
  'escape.escaped': ({ moves, hints }) => `¡Escapaste en ${moves} movimientos con ${hints} pistas!`,
  'escape.words.title': 'Palabras de la nave',
  'escape.words.allSaved': 'Todas las palabras de la sala ya están en tu colección.',
  'escape.again': 'Jugar otra vez',

  // Texts of the room "Zib's ship" (src/data/escapeRoom/zibShip.json): room.<id>.<path>
  'room.zib-ship.intro': 'La nave espacial de Zib se estrelló en la Tierra. Dentro está oscuro, el motor no funciona y la puerta está cerrada con llave. ¡Ayuda a Zib a volver a casa!',
  'room.zib-ship.end': 'La puerta se cierra, el motor ruge y la nave sube al cielo. Zib vuelve a casa. ¡Lo lograste!',
  'room.zib-ship.dark': 'Está demasiado oscuro. No puedes ver nada.',
  'room.zib-ship.name.flashlight': 'linterna',
  'room.zib-ship.name.drawer': 'cajón',
  'room.zib-ship.name.box': 'caja',
  'room.zib-ship.name.engine': 'motor',
  'room.zib-ship.name.map': 'mapa',
  'room.zib-ship.name.button': 'botón rojo',
  'room.zib-ship.name.zib': 'Zib',
  'room.zib-ship.object.flashlight': 'Hay una linterna pequeña en el suelo, a tu lado.',
  'room.zib-ship.object.flashlight.after.light': 'La linterna está encendida. Ilumina toda la nave.',
  'room.zib-ship.object.drawer': 'Hay un cajón debajo del panel de control. Está cerrado.',
  'room.zib-ship.object.drawer.after.drawer': 'El cajón está abierto y vacío.',
  'room.zib-ship.object.box': 'Una caja de metal con cerradura. Hay algo dentro.',
  'room.zib-ship.object.box.after.unlock': 'La caja está abierta y vacía.',
  'room.zib-ship.object.engine': 'El motor está en silencio. Tiene un hueco vacío para una batería.',
  'room.zib-ship.object.engine.after.battery': 'El motor funciona. Hace un sonido alegre.',
  'room.zib-ship.object.map': 'Una pantalla grande en la pared. Está negra.',
  'room.zib-ship.object.map.after.battery': 'La pantalla muestra un mapa de las estrellas.',
  'room.zib-ship.object.button': 'Un botón rojo grande en el panel de control.',
  'room.zib-ship.object.zib': 'Zib, un pequeño extraterrestre verde, te mira con tres ojos grandes.',
  'room.zib-ship.step.light.done': 'Enciendes la linterna. Ahora puedes ver la nave: un cajón, una caja de metal, el motor, una pantalla grande y un botón rojo.',
  'room.zib-ship.step.light.zib': '¡Gracias, amigo de la Tierra! No me gusta la oscuridad.',
  'room.zib-ship.step.light.hint': 'Está muy oscuro. ¿Puedes encender la linterna?',
  'room.zib-ship.step.drawer.done': 'Abres el cajón. Dentro hay una llave pequeña. Tomas la llave.',
  'room.zib-ship.step.drawer.zib': '¡Una llave! En tu planeta las llaves abren cosas, ¿verdad?',
  'room.zib-ship.step.drawer.hint': 'Las cosas suelen esconderse en un cajón. Intenta abrirlo.',
  'room.zib-ship.step.unlock.locked': 'La caja está cerrada con llave. Necesitas una llave.',
  'room.zib-ship.step.unlock.done': 'Abres la caja con la llave. ¡Dentro hay una batería! Tomas la batería.',
  'room.zib-ship.step.unlock.zib': '¡Una batería! Mi nave come baterías. Bueno, en realidad no come…',
  'room.zib-ship.step.unlock.hint': 'Tienes una llave. ¿Qué puedes abrir con ella?',
  'room.zib-ship.step.battery.locked': 'El motor necesita una batería, pero no tienes ninguna.',
  'room.zib-ship.step.battery.done': 'Pones la batería en el motor. El motor hace un sonido alegre y la pantalla grande se enciende. Muestra un mapa.',
  'room.zib-ship.step.battery.zib': '¡Escucha! El motor está cantando. Ahora necesitamos saber adónde ir.',
  'room.zib-ship.step.battery.hint': 'El motor tiene un hueco vacío. Pon la batería ahí.',
  'room.zib-ship.step.map.locked': 'La pantalla está negra. La nave no tiene energía.',
  'room.zib-ship.step.map.done': 'Lees el mapa. Muestra el camino al planeta de Zib: la tercera estrella a la izquierda. La nave está lista.',
  'room.zib-ship.step.map.zib': '¡Esa es mi casa! La tercera estrella a la izquierda. Ahora… ¡el botón!',
  'room.zib-ship.step.map.hint': 'Ahora la pantalla muestra un mapa. Lee el mapa para encontrar el camino a casa.',
  'room.zib-ship.step.push.locked': 'No pasa nada. La nave todavía no sabe adónde ir.',
  'room.zib-ship.step.push.done': 'Pulsas el botón rojo.',
  'room.zib-ship.step.push.zib': '¡Adiós, amigo de la Tierra! Nunca te olvidaré.',
  'room.zib-ship.step.push.hint': 'Todo está listo. ¡Pulsa el botón rojo!',

  // Lab (/lab)
  'lab.title': 'Laboratorio',
  'lab.intro': 'Activa o desactiva ideas y compara cuánto te ayudan a aprender. Tus datos se quedan en este navegador.',
  'lab.ideas': 'Ideas',
  'lab.algorithm': 'Algoritmo de repaso',
  'lab.algorithm.note': 'Se aplica a las palabras que guardes desde ahora. Las existentes conservan su algoritmo.',
  'lab.newWords': 'Palabras nuevas por día',
  'lab.helpLanguage': 'Idioma de ayuda',
  'lab.helpLanguage.note': 'Las instrucciones siguen en inglés; aquí eliges el idioma de la línea de ayuda.',
  'lab.device': 'Este equipo',
  'lab.device.speech': 'Reconocimiento de voz',
  'lab.device.mic': 'Micrófono',
  'lab.device.ai': 'IA en el equipo',
  'lab.usage': 'Uso por idea',
  'lab.noActivity': 'Aún no hay actividad.',
  'lab.quality': 'Calidad del repaso',
  'lab.export': 'Exportar datos (JSON)',
  'lab.exported': ({ n }) => `Se exportaron ${n} eventos.`,
  'lab.exportFailed': 'Este navegador no puede descargar archivos.',
  // Algorithms (keys come from `STRATEGIES` in domain/scheduling)
  'strategy.fsrs6': 'Modelo de memoria adaptativo; el más preciso en el benchmark abierto de repaso espaciado.',
  'strategy.leitner': '5 cajas que se repasan cada 1, 2, 4, 8 y 16 días. Simple y predecible.',
};
