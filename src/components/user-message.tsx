import { t } from '@/lib/i18n';
import { useEffect, useState } from 'react';
import { parseContent } from '@/lib/attachments';
import { attachmentUrl } from '@/lib/attachments-client';

function MessageImage({ source }: { source: string }) {
  const [url, setUrl] = useState(source.startsWith('data:') ? source : null);
  useEffect(() => {
    if (source.startsWith('data:')) { setUrl(source); return; }
    let alive = true;
    void attachmentUrl(source).then(found => { if (alive) setUrl(found); });
    return () => { alive = false; };
  }, [source]);
  return url ? <img className="msg-image" src={url} alt={t("Imagen adjunta")} /> : <span className="msg-image msg-image-empty" />;
}

export function UserMessage({ content }: { content: string }) {
  const { text, images } = parseContent(content);
  return <>
    {images.length > 0 && <div className="msg-images">{images.map((source, index) => <MessageImage key={index} source={source} />)}</div>}
    {text && <div className="plain-text">{text}</div>}
  </>;
}
