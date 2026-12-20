import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type FormEvent } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { EyeIcon } from './eye-icon';
import { apiKeySchema, providerLabel, type ModelOption } from '@/lib/model-providers';
import { ProviderLogo } from './provider-logo';
import { modelNameSchema, modelStore, type CustomModel } from '@/lib/model-store';
import type { DetectResult } from './add-model-dialog';

interface Props {
  detect?: ((apiKey: string) => Promise<DetectResult>) | undefined;
  listOptions?: ((id: string) => Promise<DetectResult>) | undefined;
}
type Status = 'idle' | 'loading' | 'ready' | 'error';

const MAX_VISIBLE = 200;
const DETECT_DELAY_MS = 450;

export function EditModelDialog({ detect, listOptions }: Props) {
  const { editId, models, pending, loading } = useSyncExternalStore(modelStore.subscribe, modelStore.getSnapshot, modelStore.getSnapshot);
  const found = models.find(model => model.id === editId) ?? null;
  // Se conserva el último modelo para que el diálogo no quede vacío mientras se cierra.
  const lastModel = useRef<CustomModel | null>(null);
  if (found) lastModel.current = found;
  const model = found ?? lastModel.current;

  const [name, setName] = useState('');
  const [chosen, setChosen] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [reveal, setReveal] = useState(false);
  const [stored, setStored] = useState<{ status: Status; result: DetectResult | null; problem: string }>({ status: 'idle', result: null, problem: '' });
  const [keyCheck, setKeyCheck] = useState<{ status: Status; result: DetectResult | null; problem: string }>({ status: 'idle', result: null, problem: '' });
  const [formError, setFormError] = useState('');
  const attempt = useRef(0);

  // Cada apertura empieza con los datos actuales del modelo y consulta los modelos con la clave guardada.
  useEffect(() => {
    attempt.current += 1;
    const current = attempt.current;
    setApiKey(''); setReveal(false); setQuery(''); setFormError('');
    setKeyCheck({ status: 'idle', result: null, problem: '' });
    const saved = editId ? modelStore.getSnapshot().models.find(item => item.id === editId) : undefined;
    if (!editId || !saved) { setStored({ status: 'idle', result: null, problem: '' }); return; }
    setName(saved.name); setChosen(saved.modelId);
    if (!listOptions) { setStored({ status: 'error', result: null, problem: 'La lista de modelos no está disponible en este momento.' }); return; }
    setStored({ status: 'loading', result: null, problem: '' });
    listOptions(editId).then(result => {
      if (attempt.current === current) setStored({ status: 'ready', result, problem: '' });
    }).catch((error: unknown) => {
      if (attempt.current === current) setStored({ status: 'error', result: null, problem: error instanceof Error ? error.message : 'No se pudieron consultar los modelos.' });
    });
    // `listOptions` no debe relanzar la consulta.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editId]);

  // Si se pega una API key nueva, se detecta su proveedor y se listan sus modelos.
  useEffect(() => {
    const key = apiKey.trim();
    const current = attempt.current + 1;
    attempt.current = current;
    setFormError('');
    if (!key) { setKeyCheck({ status: 'idle', result: null, problem: '' }); return; }
    const valid = apiKeySchema.safeParse(key);
    if (!valid.success) { setKeyCheck({ status: 'idle', result: null, problem: '' }); return; }
    if (!detect) { setKeyCheck({ status: 'error', result: null, problem: 'La detección de proveedores no está disponible en este momento.' }); return; }
    setKeyCheck({ status: 'loading', result: null, problem: '' });
    const timer = window.setTimeout(() => {
      detect(valid.data).then(result => {
        if (attempt.current !== current) return;
        setKeyCheck({ status: 'ready', result, problem: '' });
        // Conserva el modelo actual si el nuevo proveedor también lo ofrece; si no, hay que elegir otro.
        setChosen(previous => previous && result.models.some(option => option.id === previous) ? previous : null);
      }).catch((error: unknown) => {
        if (attempt.current !== current) return;
        setKeyCheck({ status: 'error', result: null, problem: error instanceof Error ? error.message : 'No se pudo detectar el proveedor.' });
      });
    }, DETECT_DELAY_MS);
    return () => window.clearTimeout(timer);
    // `detect` no debe relanzar la detección.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [apiKey]);

  const replacingKey = apiKey.trim().length > 0;
  const active = replacingKey ? keyCheck : stored;
  const options: ModelOption[] = active.result?.models ?? [];
  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return needle ? options.filter(option => option.id.toLowerCase().includes(needle) || option.label.toLowerCase().includes(needle)) : options;
  }, [options, query]);

  const nameCheck = modelNameSchema.safeParse(name);
  const duplicate = !!model && nameCheck.success && modelStore.nameTaken(nameCheck.data, model.id);
  const changed = !!model && ((nameCheck.success && nameCheck.data !== model.name) || (!!chosen && chosen !== model.modelId) || replacingKey);
  const provider = (replacingKey ? keyCheck.result?.provider : undefined) ?? model?.provider;
  const keyReady = !replacingKey || keyCheck.status === 'ready';
  const canSave = !pending && !loading && !!model && !!editId && nameCheck.success && !duplicate && !!chosen && keyReady && changed;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSave || !model || !chosen || !nameCheck.success) return;
    try {
      await modelStore.update({ id: model.id, name: nameCheck.data, modelId: chosen, ...(replacingKey ? { apiKey: apiKey.trim() } : {}) });
      modelStore.closeEdit();
    } catch (error) { setFormError(error instanceof Error ? error.message : 'No se pudieron guardar los cambios.'); }
  }

  return (
    <Dialog.Root open={editId !== null} onOpenChange={open => { if (!open && !pending) modelStore.closeEdit(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="amd-overlay" />
        <Dialog.Content className="amd" onCloseAutoFocus={event => { event.preventDefault(); document.querySelector<HTMLElement>('.model')?.focus(); }}>
          <form onSubmit={submit} noValidate aria-busy={pending}>
            <Dialog.Title className="amd-title">Editar modelo</Dialog.Title>
            <Dialog.Description className="amd-desc">Cambia el nombre, el modelo o la API key. Si dejas la API key vacía, se conserva la guardada.</Dialog.Description>

            <div className="amd-field">
              <label className="amd-label" htmlFor="emd-model-name">Nombre del modelo</label>
              <input className="amd-input" id="emd-model-name" name="modelName" value={name} maxLength={40} disabled={pending} onChange={event => { setName(event.target.value); setFormError(''); }} autoComplete="off" aria-invalid={duplicate || (!nameCheck.success && name.length > 0)} />
              {duplicate && <span className="amd-bad" role="alert">Ya tienes un modelo con ese nombre.</span>}
            </div>

            <div className="amd-field">
              <label className="amd-label" htmlFor="emd-api-key">Nueva API key (opcional)</label>
              <span className="amd-keybox">
                <input className="amd-input" id="emd-api-key" name="apiKey" type={reveal ? 'text' : 'password'} value={apiKey} disabled={pending} onChange={event => setApiKey(event.target.value)} placeholder="Déjala vacía para conservar la actual" autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} aria-describedby="emd-key-status" />
                <button type="button" className="amd-eye" onClick={() => setReveal(value => !value)} aria-label={reveal ? 'Ocultar API key' : 'Mostrar API key'} aria-pressed={reveal}><EyeIcon off={reveal} /></button>
              </span>
            </div>
            <div className="amd-status" id="emd-key-status" role="status" aria-live="polite">
              {active.status === 'loading' && <span className="amd-info"><i className="amd-spin" aria-hidden="true" />{replacingKey ? 'Detectando proveedor…' : 'Consultando modelos disponibles…'}</span>}
              {active.status === 'ready' && active.result && <span className="amd-ok"><ProviderLogo provider={active.result.provider} />Proveedor: <b>{active.result.providerLabel}</b> · {active.result.models.length} {active.result.models.length === 1 ? 'modelo disponible' : 'modelos disponibles'}</span>}
              {active.status === 'error' && <span className="amd-bad" role="alert">{active.problem}</span>}
              {active.status === 'idle' && provider && <span className="amd-hint">Proveedor actual: {providerLabel(provider)}. Se guarda cifrada en tu cuenta privada de Cloud.</span>}
            </div>

            {active.status === 'ready' && active.result && (
              <div className="amd-step">
                <span className="amd-label" id="emd-models-label">Modelo</span>
                {options.length > 8 && <input className="amd-input amd-search" type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Buscar modelo…" aria-label="Buscar modelo" autoComplete="off" />}
                <div className="amd-list" role="listbox" aria-labelledby="emd-models-label">
                  {filtered.slice(0, MAX_VISIBLE).map(option => (
                    <button key={option.id} type="button" role="option" aria-selected={chosen === option.id} className={`amd-opt${chosen === option.id ? ' sel' : ''}`} onClick={() => { setChosen(option.id); setFormError(''); }}>
                      <ProviderLogo provider={active.result!.provider} size={18} /><span className="amd-opt-t"><span>{option.label}</span>{option.label !== option.id && <small>{option.id}</small>}</span>
                      <svg className="amd-ck" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5" /></svg>
                    </button>
                  ))}
                  {!filtered.length && <p className="amd-empty">Ningún modelo coincide con tu búsqueda.</p>}
                  {filtered.length > MAX_VISIBLE && <p className="amd-empty">Mostrando {MAX_VISIBLE} de {filtered.length}. Sigue escribiendo para afinar.</p>}
                </div>
              </div>
            )}
            {replacingKey && keyCheck.status === 'ready' && !chosen && <p className="amd-hint">Elige un modelo del nuevo proveedor para continuar.</p>}
            {formError && <p className="amd-bad" role="alert">{formError}</p>}

            <div className="amd-actions">
              <button type="button" className="amd-ghost" disabled={pending} onClick={() => modelStore.closeEdit()}>Cancelar</button>
              <button type="submit" className="amd-primary" disabled={!canSave}>{pending ? 'Guardando en Cloud…' : 'Guardar cambios'}</button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
