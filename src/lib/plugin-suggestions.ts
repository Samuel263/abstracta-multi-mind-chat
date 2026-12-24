/** Cada prompt nombra su fuente para que el chat sepa qué datos leer. */
const list = (items: [title: string, prompt: string][]) => items.map(([title, prompt]) => ({ title, prompt }));

export const PLUGIN_SUGGESTIONS = {
  'google-calendar': list([
    ['¿Qué tengo hoy?', 'Resume mi agenda de hoy en Google Calendar.'],
    ['Planear mi semana', 'Revisa mi calendario de esta semana y dime cómo organizarla mejor.'],
    ['Buscar un hueco libre', 'Busca en mi calendario un hueco libre de una hora en los próximos días.'],
    ['Agendar un evento', 'Quiero agendar un evento en mi calendario. Pregúntame el título, la fecha y la hora.'],
    ['Detectar choques', '¿Hay eventos que se crucen en mi calendario en los próximos 30 días?'],
    ['Próximos compromisos', '¿Cuáles son mis próximos cinco eventos del calendario?'],
  ]),
  gmail: list([
    ['Resumir mis correos', 'Resume los correos más recientes de mi bandeja.'],
    ['Correos sin leer', '¿Qué correos sin leer tengo y cuáles son urgentes?'],
    ['Responder un correo', 'Ayúdame a responder un correo de mi bandeja. Muéstrame cuáles hay y pregúntame cuál.'],
    ['Redactar un correo', 'Quiero escribir un correo. Pregúntame para quién es y qué quiero decir.'],
    ['Pendientes del correo', 'Saca de mis correos recientes una lista de tareas pendientes.'],
    ['Fechas en mis correos', 'Busca fechas y plazos importantes en mis correos recientes.'],
  ]),
  'google-drive': list([
    ['Archivos recientes', '¿Cuáles son los archivos más recientes de mi Drive?'],
    ['Resumir lo último', 'Resume el archivo que modifiqué más recientemente en Drive.'],
    ['Buscar en Drive', 'Quiero buscar algo en Drive. Pregúntame qué y pídeme que lo escriba entre comillas.'],
    ['Ordenar mi Drive', 'Mira mis archivos recientes de Drive y propón cómo organizarlos.'],
    ['Pendientes en mis archivos', 'Revisa mis archivos recientes de Drive y lista las tareas pendientes.'],
    ['Repasar una presentación', 'Busca una presentación reciente en mi Drive y sugiere mejoras.'],
  ]),
  'google-docs': list([
    ['Crear un documento', 'Quiero crear un documento en Google Docs. Pregúntame sobre qué.'],
    ['Acta de reunión', 'Crea en Google Docs una plantilla de acta de reunión.'],
    ['Plan de proyecto', 'Ayúdame a escribir un plan de proyecto en Google Docs. Pregúntame los detalles.'],
    ['Revisar un documento', 'Quiero que revises un documento. Pídeme el enlace de Google Docs.'],
    ['Resumir un documento', 'Quiero resumir un documento. Pídeme el enlace de Google Docs.'],
    ['Currículum en Docs', 'Ayúdame a crear mi currículum en Google Docs. Pregúntame mi experiencia.'],
  ]),
  'google-sheets': list([
    ['Crear una planilla', 'Quiero crear una planilla en Google Sheets. Pregúntame para qué es.'],
    ['Presupuesto mensual', 'Crea en Google Sheets una planilla de presupuesto mensual.'],
    ['Registro de gastos', 'Crea en Google Sheets un registro de gastos con sus categorías.'],
    ['Analizar una hoja', 'Quiero analizar una hoja de cálculo. Pídeme el enlace de Google Sheets.'],
    ['Agregar filas', 'Quiero agregar filas a una planilla. Pídeme el enlace de Google Sheets y los datos.'],
    ['Calendario de tareas', 'Crea en Google Sheets una planilla de tareas con responsables y fechas.'],
  ]),
  'google-slides': list([
    ['Crear una presentación', 'Quiero crear una presentación en Google Slides. Pregúntame sobre qué.'],
    ['Pitch de proyecto', 'Ayúdame a crear en Google Slides un pitch de mi proyecto. Pregúntame los detalles.'],
    ['Clase en diapositivas', 'Quiero preparar una clase en Google Slides. Pregúntame el tema.'],
    ['Propuesta comercial', 'Crea en Google Slides una plantilla de propuesta comercial.'],
    ['Revisar diapositivas', 'Quiero que revises una presentación. Pídeme el enlace de Google Slides.'],
    ['Ampliar una presentación', 'Quiero agregar diapositivas. Pídeme el enlace de Google Slides y el tema.'],
  ]),
  grokipedia: list([
    ['Agujeros negros', 'Resume qué dice Grokipedia sobre "agujeros negros".'],
    ['Inteligencia artificial', 'Explícame qué dice Grokipedia sobre "artificial intelligence".'],
    ['Exploración de Marte', 'Resume lo que cuenta Grokipedia sobre "Mars exploration".'],
    ['Imperio romano', 'Cuéntame lo principal del "Roman Empire" según Grokipedia.'],
    ['Computación cuántica', 'Explícame la "quantum computing" usando Grokipedia.'],
    ['Buscar un tema', 'Quiero buscar un tema en Grokipedia. Pregúntame cuál.'],
  ]),
  wikipedia: list([
    ['Desierto de Atacama', 'Resume qué dice Wikipedia sobre "desierto de Atacama".'],
    ['Agujeros negros', 'Explícame qué dice Wikipedia sobre "agujeros negros".'],
    ['Imperio romano', 'Cuéntame lo principal del "Imperio romano" según Wikipedia.'],
    ['Inteligencia artificial', 'Resume lo que cuenta Wikipedia sobre "inteligencia artificial".'],
    ['Isla de Pascua', 'Explícame la historia de la "Isla de Pascua" usando Wikipedia.'],
    ['Buscar un tema', 'Quiero buscar un tema en Wikipedia. Pregúntame cuál.'],
  ]),
  arxiv: list([
    ['Modelos de lenguaje', 'Resume los artículos de arXiv sobre "large language models".'],
    ['Computación cuántica', '¿Qué dicen en arXiv sobre "quantum error correction"?'],
    ['Materia oscura', 'Explícame lo que hay en arXiv sobre "dark matter".'],
    ['Robótica', 'Busca en arXiv trabajos sobre "robot learning".'],
    ['Visión por computador', 'Resume lo que hay en arXiv sobre "image segmentation".'],
    ['Buscar un artículo', 'Quiero buscar artículos en arXiv. Pregúntame el tema.'],
  ]),
  pubmed: list([
    ['Sueño y memoria', 'Resume los estudios de PubMed sobre "sleep memory consolidation".'],
    ['Ejercicio y corazón', '¿Qué dice PubMed sobre "exercise cardiovascular health"?'],
    ['Vitamina D', 'Explícame la evidencia en PubMed sobre "vitamin D supplementation".'],
    ['Microbiota', 'Busca en PubMed estudios sobre "gut microbiome".'],
    ['Cafeína', 'Resume lo que hay en PubMed sobre "caffeine performance".'],
    ['Buscar un estudio', 'Quiero buscar estudios en PubMed. Pregúntame el tema.'],
  ]),
  openlibrary: list([
    ['Cien años de soledad', 'Busca en Open Library "Cien años de soledad".'],
    ['Libros de Neruda', '¿Qué libros de "Pablo Neruda" hay en Open Library?'],
    ['Ciencia ficción', 'Recomiéndame libros de "science fiction" usando Open Library.'],
    ['Gabriela Mistral', 'Muéstrame las obras de "Gabriela Mistral" en Open Library.'],
    ['El Quijote', '¿Cuándo se publicó "Don Quijote" según Open Library?'],
    ['Buscar un libro', 'Quiero buscar un libro en Open Library. Pregúntame cuál.'],
  ]),
  doaj: list([
    ['Cambio climático', 'Resume los artículos de DOAJ sobre "climate change adaptation".'],
    ['Educación digital', '¿Qué dice DOAJ sobre "online learning"?'],
    ['Salud mental', 'Explícame lo que hay en DOAJ sobre "adolescent mental health".'],
    ['Energía solar', 'Busca en DOAJ artículos sobre "solar energy".'],
    ['Agricultura', 'Resume lo que hay en DOAJ sobre "sustainable agriculture".'],
    ['Buscar en revistas', 'Quiero buscar artículos en DOAJ. Pregúntame el tema.'],
  ]),
  zenodo: list([
    ['Datos de océanos', 'Busca en Zenodo datos sobre "ocean temperature".'],
    ['Software científico', '¿Qué hay en Zenodo sobre "python simulation"?'],
    ['Biodiversidad', 'Resume lo que hay en Zenodo sobre "biodiversity dataset".'],
    ['Terremotos', 'Busca en Zenodo "earthquake catalog".'],
    ['Astronomía', 'Muéstrame registros de Zenodo sobre "exoplanet data".'],
    ['Buscar datos', 'Quiero buscar datos en Zenodo. Pregúntame el tema.'],
  ]),
  wikidata: list([
    ['Chile', '¿Qué dice Wikidata sobre "Chile"?'],
    ['Marie Curie', 'Busca en Wikidata a "Marie Curie".'],
    ['Cordillera', '¿Qué es "cordillera de los Andes" según Wikidata?'],
    ['Pablo Neruda', 'Busca en Wikidata a "Pablo Neruda".'],
    ['Júpiter', 'Muéstrame qué hay en Wikidata sobre "Júpiter".'],
    ['Buscar una entidad', 'Quiero buscar algo en Wikidata. Pregúntame qué.'],
  ]),
  stackoverflow: list([
    ['Errores de React', 'Busca en Stack Overflow "react hydration mismatch".'],
    ['Python asíncrono', '¿Qué dice Stack Overflow sobre "python asyncio gather"?'],
    ['Deshacer en Git', 'Busca en Stack Overflow "git undo last commit".'],
    ['Consultas SQL', 'Muéstrame respuestas de Stack Overflow sobre "sql left join".'],
    ['Tipos en TypeScript', 'Busca en Stack Overflow "typescript generics".'],
    ['Buscar una solución', 'Quiero buscar en Stack Overflow. Pregúntame el problema.'],
  ]),
  hackernews: list([
    ['Modelos locales', 'Busca en Hacker News "local LLM".'],
    ['Lenguaje Rust', '¿Qué se ha dicho en Hacker News sobre "rust"?'],
    ['Proyectos nuevos', 'Muéstrame en Hacker News "Show HN AI".'],
    ['Bases de datos', 'Busca en Hacker News "postgres".'],
    ['Startups', 'Resume lo que hay en Hacker News sobre "startup advice".'],
    ['Buscar un debate', 'Quiero buscar en Hacker News. Pregúntame el tema.'],
  ]),
  huggingface: list([
    ['Modelos Whisper', 'Busca en Hugging Face "whisper".'],
    ['Modelos Llama', '¿Qué modelos "llama" hay en Hugging Face?'],
    ['Embeddings', 'Muéstrame en Hugging Face modelos "bge".'],
    ['Imágenes', 'Busca en Hugging Face "stable diffusion".'],
    ['Datos en español', 'Busca en Hugging Face "spanish datasets".'],
    ['Buscar un modelo', 'Quiero buscar en Hugging Face. Pregúntame qué.'],
  ]),
};
export type PluginId = keyof typeof PLUGIN_SUGGESTIONS;

/** Con 3 o más plugins activos: tres plugins al azar y una sugerencia de cada uno. Con menos, `null`. */
export function pickPluginSuggestions(active: readonly PluginId[], random: () => number = Math.random) {
  if (active.length < 3) return null;
  const pool = [...active];
  return Array.from({ length: 3 }, () => {
    const plugin = pool.splice(Math.floor(random() * pool.length), 1)[0]!;
    const options = PLUGIN_SUGGESTIONS[plugin];
    return { ...options[Math.floor(random() * options.length)]!, logo: plugin === 'google-slides' ? '/plugins/google-slides-2026.webp' : `/plugins/${plugin === 'google-docs' || plugin === 'google-sheets' ? `${plugin}-2026` : plugin}.svg` };
  });
}
