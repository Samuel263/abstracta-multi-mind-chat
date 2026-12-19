import { createFileRoute } from "@tanstack/react-router";
import { AuthScreen } from "@/components/auth-screen";

export const Route = createFileRoute("/")({
  head: () => ({ meta: [
    { title: "Abstract · Acceso" },
    { name: "description", content: "Interfaz de chat de novalabs’ Abstract con selector de modelos y temas claro y oscuro." },
    { property: "og:title", content: "Abstract · Chat" },
    { property: "og:description", content: "Tu espacio de conversación en Abstract." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: AuthScreen,
});
