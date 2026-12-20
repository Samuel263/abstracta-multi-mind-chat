import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AppTooltip } from '@/components/app-tooltip';

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

function setWidths(scroll: number, client: number) {
  vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockReturnValue(scroll);
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(client);
}
function renderChat(onlyWhenTruncated: boolean) {
  render(<AppTooltip content="Título completo del chat" onlyWhenTruncated={onlyWhenTruncated}><button type="button"><span>Título compl…</span></button></AppTooltip>);
  act(() => { fireEvent.focus(screen.getByRole('button')); });
}

describe('AppTooltip', () => {
  it('shows a tooltip normally', () => {
    setWidths(100, 100);
    renderChat(false);
    expect(screen.getAllByText('Título completo del chat').length).toBeGreaterThan(0);
  });
  it('stays hidden when the text fits and onlyWhenTruncated is set', () => {
    setWidths(100, 100);
    renderChat(true);
    expect(screen.queryByText('Título completo del chat')).toBeNull();
  });
  it('shows when the text is cut with an ellipsis and onlyWhenTruncated is set', () => {
    setWidths(180, 100);
    renderChat(true);
    expect(screen.getAllByText('Título completo del chat').length).toBeGreaterThan(0);
  });
});
