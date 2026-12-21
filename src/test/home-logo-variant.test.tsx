import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ChatInterface } from '@/components/chat-interface';
import { pickHomeLogoVariant } from '@/components/bite-mark';

beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

function mockWebGL2Context() {
  const noop = () => undefined;
  const fakeGl = {
    VERTEX_SHADER: 35633,
    FRAGMENT_SHADER: 35632,
    COMPILE_STATUS: 35713,
    LINK_STATUS: 35714,
    ARRAY_BUFFER: 34962,
    STATIC_DRAW: 35044,
    FLOAT: 5126,
    TEXTURE0: 33984,
    TEXTURE_2D: 3553,
    TEXTURE_MIN_FILTER: 10241,
    TEXTURE_MAG_FILTER: 10240,
    TEXTURE_WRAP_S: 10242,
    TEXTURE_WRAP_T: 10243,
    LINEAR: 9729,
    CLAMP_TO_EDGE: 33071,
    RG16F: 33327,
    RG: 33319,
    COLOR_BUFFER_BIT: 16384,
    TRIANGLES: 4,
    createShader: () => ({}),
    shaderSource: noop,
    compileShader: noop,
    getShaderParameter: () => true,
    deleteShader: noop,
    createProgram: () => ({}),
    attachShader: noop,
    linkProgram: noop,
    getProgramParameter: () => true,
    useProgram: noop,
    deleteProgram: noop,
    createBuffer: () => ({}),
    bindBuffer: noop,
    bufferData: noop,
    deleteBuffer: noop,
    getAttribLocation: () => 0,
    enableVertexAttribArray: noop,
    vertexAttribPointer: noop,
    getUniformLocation: () => ({}),
    createTexture: () => ({}),
    activeTexture: noop,
    bindTexture: noop,
    texParameteri: noop,
    texImage2D: noop,
    texSubImage2D: noop,
    deleteTexture: noop,
    uniform1i: noop,
    uniform1f: noop,
    uniform2f: noop,
    uniform3f: noop,
    uniform4fv: noop,
    viewport: noop,
    clearColor: noop,
    clear: noop,
    drawArrays: noop,
  };
  const fake2d = {
    clearRect: noop,
    fillRect: noop,
    fillStyle: '#fff',
    getImageData: () => ({ data: new Uint8ClampedArray([255, 255, 255, 255]) }),
  };
  return vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(((id: string) => {
    if (id === 'webgl2') return fakeGl as unknown as WebGL2RenderingContext;
    if (id === '2d') return fake2d as unknown as CanvasRenderingContext2D;
    return null;
  }) as typeof HTMLCanvasElement.prototype.getContext);
}

describe('variante de logo iridiscente en new chat', () => {
  it('elige con probabilidad del 50%', () => {
    expect(pickHomeLogoVariant(() => 0)).toBe('iridescence');
    expect(pickHomeLogoVariant(() => 0.499)).toBe('iridescence');
    expect(pickHomeLogoVariant(() => 0.5)).toBe('metal');
    expect(pickHomeLogoVariant(() => 0.99)).toBe('metal');
  });

  it('vuelve a sortear el logo cada vez que se reinicia la vista de inicio', () => {
    mockWebGL2Context();
    const originalRO = globalThis.ResizeObserver;
    const originalIO = globalThis.IntersectionObserver;
    globalThis.ResizeObserver = class {
      observe() {}
      unobserve() {}
      disconnect() {}
    } as unknown as typeof ResizeObserver;
    globalThis.IntersectionObserver = class {
      observe() {}
      unobserve() {}
      disconnect() {}
    } as unknown as typeof IntersectionObserver;

    try {
      const rand = vi.spyOn(Math, 'random');
      // 1ª entrada (inicio): iridescence
      rand.mockReturnValue(0.1);
      const view = render(<ChatInterface />);
      act(() => {
        vi.advanceTimersByTime(3500);
      });
      expect(document.querySelector('.home')).toHaveClass('logo-iridescence');
      expect(document.querySelector('.home-logo-iridescence')).toBeInTheDocument();

      // Abrir chat y volver a inicio: metal
      view.rerender(<ChatInterface activeId="chat-1" chats={[{ id: 'chat-1', title: 'Chat' }]} />);
      expect(document.querySelector('.home-logo-iridescence')).toBeNull();
      rand.mockReturnValue(0.9);
      view.rerender(<ChatInterface activeId={null} chats={[{ id: 'chat-1', title: 'Chat' }]} />);
      expect(document.querySelector('.home')).not.toHaveClass('logo-iridescence');
      expect(document.querySelector('.home-logo-iridescence')).toBeNull();

      // Reiniciar con "New Conversation" estando ya en inicio: iridescence otra vez
      rand.mockReturnValue(0.2);
      fireEvent.click(screen.getByRole('button', { name: 'New Conversation' }));
      expect(document.querySelector('.home')).toHaveClass('logo-iridescence');
      expect(document.querySelector('.home-logo-iridescence')).toBeInTheDocument();
    } finally {
      globalThis.ResizeObserver = originalRO;
      globalThis.IntersectionObserver = originalIO;
    }
  });

  it('vuelve al logo clásico si WebGL2 no está disponible', () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    vi.spyOn(Math, 'random').mockReturnValue(0.1);
    render(<ChatInterface />);
    act(() => {
      vi.advanceTimersByTime(3500);
    });
    expect(document.querySelector('.home')).not.toHaveClass('logo-iridescence');
    expect(document.querySelector('.home-logo-iridescence')).toBeNull();
  });
});
