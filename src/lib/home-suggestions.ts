import { VegetarianFoodIcon, Airplane01Icon, Dumbbell01Icon, Book02Icon, Idea01Icon, SourceCodeIcon, Mail01Icon, GiftIcon, Plant01Icon, MusicNote01Icon, Coffee02Icon, Film01Icon, LanguageSkillIcon, Money03Icon, Moon02Icon, GameController03Icon } from '@hugeicons/core-free-icons';

/** Sugerencias de la pantalla de inicio: el título se ve y el prompt es lo que se envía. */
export const HOME_SUGGESTIONS = [
  { icon: VegetarianFoodIcon, color: '#16a34a', title: 'Una receta vegetariana', prompt: 'Dame una receta vegetariana fácil y rica para hoy, con ingredientes y pasos.' },
  { icon: Airplane01Icon, color: '#0ea5e9', title: 'Tips para viajar', prompt: 'Dame consejos prácticos para planear un viaje y ahorrar sin perderme lo mejor.' },
  { icon: Dumbbell01Icon, color: '#ef4444', title: 'Rutina de ejercicio en casa', prompt: 'Arma una rutina de ejercicio de 20 minutos que pueda hacer en casa sin equipo.' },
  { icon: Book02Icon, color: '#8b5cf6', title: 'Recomiéndame un libro', prompt: 'Recomiéndame tres libros según mis gustos. Antes pregúntame qué suelo disfrutar.' },
  { icon: Idea01Icon, color: '#eab308', title: 'Ideas para un proyecto', prompt: 'Dame cinco ideas de proyectos creativos que pueda empezar este fin de semana.' },
  { icon: SourceCodeIcon, color: '#3b82f6', title: 'Aprender a programar', prompt: 'Quiero aprender a programar desde cero. Dame un plan sencillo para las primeras semanas.' },
  { icon: Mail01Icon, color: '#f97316', title: 'Redactar un correo', prompt: 'Ayúdame a redactar un correo claro y amable. Pregúntame para quién es y qué quiero decir.' },
  { icon: GiftIcon, color: '#ec4899', title: 'Ideas para un regalo', prompt: 'Ayúdame a elegir un regalo. Pregúntame para quién es y cuál es mi presupuesto.' },
  { icon: Plant01Icon, color: '#22c55e', title: 'Cuidar mis plantas', prompt: 'Dame consejos para cuidar plantas de interior y detectar qué les pasa.' },
  { icon: MusicNote01Icon, color: '#d946ef', title: 'Descubrir música nueva', prompt: 'Recomiéndame música nueva. Antes pregúntame qué artistas me gustan.' },
  { icon: Coffee02Icon, color: '#b45309', title: 'Preparar un buen café', prompt: 'Explícame cómo preparar un buen café en casa según el método que tenga.' },
  { icon: Film01Icon, color: '#6366f1', title: 'Una película para hoy', prompt: 'Recomiéndame una película para hoy. Pregúntame primero de qué tengo ganas.' },
  { icon: LanguageSkillIcon, color: '#14b8a6', title: 'Practicar inglés', prompt: 'Practiquemos inglés con una conversación corta y corrige mis errores con amabilidad.' },
  { icon: Money03Icon, color: '#10b981', title: 'Organizar mi presupuesto', prompt: 'Ayúdame a organizar un presupuesto mensual sencillo y realista.' },
  { icon: Moon02Icon, color: '#818cf8', title: 'Dormir mejor', prompt: 'Dame hábitos sencillos para dormir mejor.' },
  { icon: GameController03Icon, color: '#f43f5e', title: 'Juguemos a algo', prompt: 'Propón un juego de palabras o de preguntas y empecemos a jugar.' },
];
export type HomeSuggestion = (typeof HOME_SUGGESTIONS)[number];

export function pickSuggestions(count = 3, random: () => number = Math.random): HomeSuggestion[] {
  const pool = [...HOME_SUGGESTIONS];
  return Array.from({ length: Math.min(count, pool.length) }, () => pool.splice(Math.floor(random() * pool.length), 1)[0]!);
}
