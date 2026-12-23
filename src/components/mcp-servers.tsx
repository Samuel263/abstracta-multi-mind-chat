import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { createMcpServer, deleteMcpServer, loadMcpServers, toggleMcpServer } from '@/lib/mcp.functions';
import { newServerSchema, type NewServer } from '@/lib/mcp';
import { alerts } from '@/lib/toast';

export function McpServers({ userId }: { userId: string }) {
  const client = useQueryClient();
  const loadFn = useServerFn(loadMcpServers), createFn = useServerFn(createMcpServer), toggleFn = useServerFn(toggleMcpServer), deleteFn = useServerFn(deleteMcpServer);
  const key = ['mcp-servers', userId];
  const list = useQuery({ queryKey: key, queryFn: () => loadFn(), enabled: !!userId, retry: false });
  const refresh = () => client.invalidateQueries({ queryKey: key });
  const fail = (error: Error) => alerts.error(error.message);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: '', url: '', token: '' });
  const add = useMutation({ mutationFn: (data: NewServer) => createFn({ data }), onSuccess: () => { setOpen(false); setForm({ name: '', url: '', token: '' }); void refresh(); }, onError: fail });
  const toggle = useMutation({ mutationFn: (data: { id: string; enabled: boolean }) => toggleFn({ data }), onSuccess: refresh, onError: fail });
  const remove = useMutation({ mutationFn: (id: string) => deleteFn({ data: { id } }), onSuccess: refresh, onError: fail });

  function submit(event: FormEvent) {
    event.preventDefault();
    const parsed = newServerSchema.safeParse({ name: form.name, url: form.url, ...(form.token ? { token: form.token } : {}) });
    if (!parsed.success) { alerts.error(parsed.error.issues[0]!.message); return; }
    add.mutate(parsed.data);
  }
  const field = (name: keyof typeof form, label: string, type = 'text') => (
    <label className="pl-search"><input type={type} aria-label={label} placeholder={label} autoComplete="off" value={form[name]} onChange={event => setForm({ ...form, [name]: event.target.value })} /></label>
  );
  return (
    <>
      <h2>Servidores MCP</h2>
      <p className="pl-problem">Conecta herramientas externas. Cada llamada pide tu confirmación. Añade solo servidores en los que confíes.</p>
      <div className="pl-list">
        {list.data?.servers.map(server => (
          <div className="pl-row" key={server.id}>
            <div className="pl-txt">
              <strong>{server.name}</strong>
              <span>{server.url}</span>
              <span>{server.tools.length ? `${server.tools.length} herramientas: ${server.tools.join(', ')}` : 'Sin herramientas'}</span>
            </div>
            <label className="pl-problem"><input type="checkbox" checked={server.enabled} disabled={toggle.isPending} onChange={event => toggle.mutate({ id: server.id, enabled: event.target.checked })} /> Usar en los chats</label>
            <button type="button" className="pl-connect" disabled={remove.isPending} onClick={() => remove.mutate(server.id)}>Quitar</button>
          </div>
        ))}
      </div>
      {list.error && <p className="pl-problem" role="alert">{list.error.message}</p>}
      {open ? (
        <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 8, maxWidth: 480, marginTop: 12 }}>
          {field('name', 'Nombre')}
          {field('url', 'URL del servidor (https://…)', 'url')}
          {field('token', 'Token de acceso (opcional)', 'password')}
          <div className="cal-actions">
            <button type="submit" className="cal-ok" disabled={add.isPending}>{add.isPending ? 'Conectando…' : 'Conectar'}</button>
            <button type="button" onClick={() => setOpen(false)}>Cancelar</button>
          </div>
        </form>
      ) : <button type="button" className="pl-connect" style={{ marginTop: 12 }} disabled={!list.data?.available} onClick={() => setOpen(true)}>Añadir servidor</button>}
    </>
  );
}
