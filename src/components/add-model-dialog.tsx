import { t } from '@/lib/i18n';
import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { EyeIcon } from './eye-icon';
import { apiKeySchema, type ModelOption, type ProviderId } from '@/lib/model-providers';
import { ProviderLogo } from './provider-logo';
import { GalaxyHero } from './galaxy-hero';
import { ModelPicker } from './model-picker';
import { modelNameSchema, modelStore } from '@/lib/model-store';

export interface DetectResult { provider: ProviderId; providerLabel: string; models: ModelOption[] }
interface Props { detect?: ((apiKey: string) => Promise<DetectResult>) | undefined }
type Status = 'idle' | 'detecting' | 'ready' | 'error';
type Step = 'key' | 'connecting' | 'models';

const DETECT_DELAY_MS = 450;

export function AddModelDialog({ detect }: Props) {
  const { addOpen, pending, loading } = useSyncExternalStore(modelStore.subscribe, modelStore.getSnapshot, modelStore.getSnapshot);
  const [apiKey, setApiKey] = useState('');
  const [reveal, setReveal] = useState(false);
  const [status, setStatus] = useState<Status>('idle');
  const [detected, setDetected] = useState<DetectResult | null>(null);
  const [problem, setProblem] = useState('');
  const [chosen, setChosen] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [nameTouched, setNameTouched] = useState(false);
  const [formError, setFormError] = useState('');
  const [step, setStep] = useState<Step>('key');
  const attempt = useRef(0);

  // Cada apertura empieza limpia; la clave no se conserva entre aperturas.
  useEffect(() => {
    if (addOpen) return;
    attempt.current += 1;
    setApiKey(''); setReveal(false); setStatus('idle'); setDetected(null); setProblem(''); setChosen(null); setName(''); setNameTouched(false); setFormError(''); setStep('key');
  }, [addOpen]);

  // Detección automática al pegar o escribir la clave (con una pequeña espera para no consultar tecla a tecla).
  useEffect(() => {
    attempt.current += 1;
    const current = attempt.current;
    setDetected(null); setChosen(null); setProblem(''); setFormError(''); setStep('key');
    if (!nameTouched) setName('');
    const key = apiKey.trim();
    if (!key) { setStatus('idle'); return; }
    const valid = apiKeySchema.safeParse(key);
    if (!valid.success) { setStatus('idle'); return; }
    if (!detect) { setStatus('error'); setProblem(t('La detección de proveedores no está disponible en este momento.')); return; }
    setStatus('detecting');
    const timer = window.setTimeout(() => {
      detect(valid.data).then(result => {
        if (attempt.current !== current) return;
        setDetected(result); setStatus('ready'); setStep(current => (current === 'key' ? 'connecting' : current));
      }).catch((error: unknown) => {
        if (attempt.current !== current) return;
        setStatus('error'); setProblem(error instanceof Error ? error.message : t('No se pudo detectar el proveedor.'));
      });
    }, DETECT_DELAY_MS);
    return () => window.clearTimeout(timer);
    // `detect` y `nameTouched` no deben relanzar la detección.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [apiKey]);

  function choose(model: ModelOption) {
    setChosen(model.id);
    if (!nameTouched) setName(model.label.slice(0, 40));
    setFormError('');
  }
  const nameCheck = modelNameSchema.safeParse(name);
  const duplicate = nameCheck.success && modelStore.nameTaken(nameCheck.data);
  const canSave = !pending && !loading && status === 'ready' && !!detected && !!chosen && nameCheck.success && !duplicate;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSave || !detected || !chosen || !nameCheck.success) return;
    try {
      await modelStore.add({ name: nameCheck.data, provider: detected.provider, modelId: chosen, apiKey: apiKey.trim() });
      modelStore.closeAdd();
    } catch (error) { setFormError(error instanceof Error ? error.message : t('No se pudo guardar el modelo.')); }
  }

  const heroMode = step === 'models' ? 'linked' : step === 'connecting' ? 'connect' : status === 'detecting' ? 'detecting' : 'idle';
  const showModels = step === 'models' && status === 'ready' && !!detected;

  return (
    <Dialog.Root open={addOpen} onOpenChange={open => { if (!open && !pending) modelStore.closeAdd(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="amd-overlay" />
        <Dialog.Content className="amd amd-wide" onCloseAutoFocus={event => { event.preventDefault(); document.querySelector<HTMLElement>('.model')?.focus(); }}>
          <form onSubmit={submit} noValidate aria-busy={pending}>
            <Dialog.Title className="amd-title">{showModels ? t('Elige un modelo') : t('Agregar modelo propio')}</Dialog.Title>
            <Dialog.Description className="amd-desc">
              {showModels && detected
                ? <>{t("Proveedor detectado:")} <b>{detected.providerLabel}</b> · {detected.models.length} {detected.models.length === 1 ? t('modelo disponible') : t('modelos disponibles')}</>
                : t('Conecta tu proveedor: pega tu API key y detectamos el proveedor por ti.')}
            </Dialog.Description>

            <GalaxyHero
              variant={showModels ? 'compact' : 'full'}
              mode={heroMode}
              provider={detected?.provider}
              enter={showModels}
              closing={!addOpen}
              onConnected={() => setStep('models')}
            />

            {!showModels && (
              <>
                <div className="amd-field">
                  <label className="amd-label" htmlFor="amd-api-key">API key</label>
                  <span className="amd-keybox">
                    <input className="amd-input" id="amd-api-key" name="apiKey" type={reveal ? 'text' : 'password'} value={apiKey} disabled={pending} readOnly={step === 'connecting'} onChange={event => setApiKey(event.target.value)} placeholder={t('Pega aquí tu API key')} autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} aria-describedby="amd-key-status" autoFocus />
                    <button type="button" className="amd-eye" onClick={() => setReveal(value => !value)} aria-label={reveal ? t('Ocultar API key') : t('Mostrar API key')} aria-pressed={reveal}><EyeIcon off={reveal} /></button>
                  </span>
                </div>
                <div className="amd-status" id="amd-key-status" role="status" aria-live="polite">
                  {status === 'detecting' && <span className="amd-info"><i className="amd-spin" aria-hidden="true" />{t("Detectando proveedor…")}</span>}
                  {status === 'ready' && detected && <span className="amd-ok"><ProviderLogo provider={detected.provider} />{step === 'connecting' ? <>{t("Conectando con")} <b>{detected.providerLabel}</b>…</> : <>{t("Proveedor detectado:")} <b>{detected.providerLabel}</b> · {detected.models.length} {detected.models.length === 1 ? t('modelo disponible') : t('modelos disponibles')}</>}</span>}
                  {status === 'error' && <span className="amd-bad" role="alert">{t(problem)}</span>}
                  {status === 'idle' && <span className="amd-hint">{t("Tu API key se almacena cifrada y solo tú puedes usarla.")}</span>}
                </div>
              </>
            )}

            {showModels && detected && (
              <div className="amd-step">
                <button type="button" className="amd-back" onClick={() => setStep('key')}>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6" /></svg>{t("Cambiar API key")}
                </button>
                <span className="amd-label" id="amd-models-label">{t("Modelo")}</span>
                <ModelPicker provider={detected.provider} models={detected.models} value={chosen} onChange={choose} labelledBy="amd-models-label" disabled={pending} />
              </div>
            )}

            {showModels && chosen && (
              <div className="amd-field amd-step">
                <label className="amd-label" htmlFor="amd-model-name">{t("Nombre del modelo")}</label>
                <input className="amd-input" id="amd-model-name" name="modelName" value={name} maxLength={40} onChange={event => { setName(event.target.value); setNameTouched(true); setFormError(''); }} placeholder={t('Ej. Mi GPT')} autoComplete="off" aria-invalid={duplicate || (!nameCheck.success && name.length > 0)} aria-describedby="amd-name-hint" />
                <span className="amd-hint" id="amd-name-hint">{t("Así aparecerá en el selector de modelos.")}</span>
                {duplicate && <span className="amd-bad" role="alert">{t("Ya tienes un modelo con ese nombre.")}</span>}
              </div>
            )}
            {formError && <p className="amd-bad" role="alert">{t(formError)}</p>}

            <div className="amd-actions">
              <button type="button" className="amd-ghost" disabled={pending} onClick={() => modelStore.closeAdd()}>{t("Cancelar")}</button>
              {status === 'ready' && step === 'key'
                ? <button type="button" className="amd-primary" onClick={() => setStep('models')}>{t("Continuar")}</button>
                : <button type="submit" className="amd-primary" disabled={!canSave}>{pending ? t('Guardando en Cloud…') : t('Guardar y usar')}</button>}
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
