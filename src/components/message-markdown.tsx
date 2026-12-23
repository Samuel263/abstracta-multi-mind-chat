import { createContext, useContext } from 'react';
import ReactMarkdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { CalendarActionCard } from './calendar-action-card';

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

const MessageId = createContext<string | undefined>(undefined);
function Card({ source, streaming }: { source: string; streaming: boolean }) {
  return <CalendarActionCard source={source} streaming={streaming} messageId={useContext(MessageId)} />;
}
// Los bloques `calendar-event` se muestran como una tarjeta de confirmación.
const withCalendar = (streaming: boolean): Components => ({
  ...components,
  pre: ({ node, ...props }) => {
    const code = node?.children[0];
    if (code?.type === 'element' && String(code.properties['className'] ?? '').includes('language-calendar-event')) {
      const source = code.children.map(child => child.type === 'text' ? child.value : '').join('');
      return <Card source={source} streaming={streaming} />;
    }
    return <pre {...props} />;
  },
});
const settled = withCalendar(false), live = withCalendar(true);

export function MessageMarkdown({ text, streaming = false, messageId }: { text: string; streaming?: boolean; messageId?: string }) {
  return <MessageId.Provider value={messageId}><div className="md"><ReactMarkdown remarkPlugins={[remarkGfm]} components={streaming ? live : settled}>{text}</ReactMarkdown></div></MessageId.Provider>;
}
