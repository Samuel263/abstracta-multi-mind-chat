import { describe, expect, it } from 'vitest';
import { composeContent, limitImages, parseContent, plainText } from '@/lib/attachments';
import { wireTurns } from '@/lib/model-gateway';

const image = 'data:image/jpeg;base64,AAAA';

describe('imágenes adjuntas', () => {
  it('separa texto e imágenes', () => {
    expect(parseContent(composeContent('mira', [image]))).toEqual({ text: 'mira', images: [image] });
    expect(plainText(composeContent('', [image]))).toBe('Imagen');
    expect(parseContent('<<img:https://x.test/a.png>>').images).toEqual([]);
  });
  it('envía el formato de cada proveedor', () => {
    const turns = [{ role: 'user' as const, content: composeContent('mira', [image]) }];
    expect(wireTurns(turns, false)[0]?.content).toEqual([{ type: 'text', text: 'mira' }, { type: 'image_url', image_url: { url: image } }]);
    expect(wireTurns(turns, true)[0]?.content).toEqual([{ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: 'AAAA' } }, { type: 'text', text: 'mira' }]);
  });
  it('descarta las imágenes antiguas que no caben', () => {
    const turns = [{ content: composeContent('a', [image]) }, { content: composeContent('b', [image]) }];
    expect(limitImages(turns, 1).map(turn => parseContent(turn.content).images.length)).toEqual([0, 1]);
  });
});
