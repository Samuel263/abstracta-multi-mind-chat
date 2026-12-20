import { describe, expect, it } from 'vitest';
import { readChatStream } from '@/lib/chat-stream';

const conversationId = '6d253bb8-292b-4b6f-a706-bb2ea239e20a';
function ndjson(chunks: string[]) {
  const encoder = new TextEncoder();
  return new Response(new ReadableStream<Uint8Array>({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(encoder.encode(chunk));
      controller.close();
    },
  }), { headers: { 'Content-Type': 'application/x-ndjson' } });
}

describe('Lectura del streaming del chat', () => {
  it('interpreta eventos divididos entre paquetes y devuelve el chat confirmado', async () => {
    const deltas: string[] = [];
    const response = ndjson([
      '{"type":"delta","text":"Hola"}\n{"type":"delta",',
      '"text":" mundo"}\n{"type":"done","conversationId":"6d253bb8-292b-4b6f-a706-bb2ea239e20a"}\n',
    ]);
    await expect(readChatStream(response, text => deltas.push(text))).resolves.toBe(conversationId);
    expect(deltas).toEqual(['Hola', ' mundo']);
  });

  it('informa los cambios de modelo y los textos descartados', async () => {
    const deltas: string[] = []; const log: string[] = [];
    const response = ndjson([
      '{"type":"delta","text":"Parcial"}\n{"type":"reset"}\n{"type":"switch","from":"Mi GPT","to":"Mi Gemini","reason":"alcanzó su límite de uso"}\n',
      '{"type":"delta","text":"Completa"}\n{"type":"done","conversationId":"6d253bb8-292b-4b6f-a706-bb2ea239e20a"}\n',
    ]);
    await readChatStream(response, text => deltas.push(text), { onReset: () => log.push('reset'), onSwitch: info => log.push(`${info.from}>${info.to}`) });
    expect(log).toEqual(['reset', 'Mi GPT>Mi Gemini']);
    expect(deltas).toEqual(['Parcial', 'Completa']);
  });

  it('convierte un error posterior a texto parcial en un fallo visible', async () => {
    const response = ndjson(['{"type":"delta","text":"Parcial"}\n{"type":"error","message":"Se interrumpió"}\n']);
    await expect(readChatStream(response, () => undefined)).rejects.toThrow('Se interrumpió');
  });

  it('no acepta un cierre sin confirmar el guardado', async () => {
    const response = ndjson(['{"type":"delta","text":"Parcial"}\n']);
    await expect(readChatStream(response, () => undefined)).rejects.toThrow('antes de confirmar');
  });
});
