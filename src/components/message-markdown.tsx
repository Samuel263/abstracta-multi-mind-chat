import ReactMarkdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';

// El texto de los mensajes (del usuario y del modelo) es contenido no confiable:
// react-markdown no interpreta HTML crudo y descarta URLs peligrosas (javascript:, etc.).
const components: Components = {
  // Los enlaces abren en otra pestaña y sin pasar referrer ni opener.
  a: ({ node: _node, ...props }) => <a {...props} target="_blank" rel="noopener noreferrer nofollow" />,
  // No cargamos imágenes remotas escritas por el modelo (rastreo / contenido inesperado): se muestra su texto alternativo.
  img: ({ alt }) => <span className="md-img">{alt ?? ''}</span>,
  // Las tablas anchas se desplazan dentro de su propio contenedor en vez de romper el layout.
  table: ({ node: _node, ...props }) => <div className="md-table"><table {...props} /></div>,
};

export function MessageMarkdown({ text }: { text: string }) {
  return <div className="md"><ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>{text}</ReactMarkdown></div>;
}
