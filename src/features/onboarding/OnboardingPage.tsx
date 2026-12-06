import { type FormEvent, useState } from 'react';
import { MAX_NICKNAME_LENGTH } from '../../config/app';
import { PRESET_DESTINATIONS } from '../../config/destinations';
import { t } from '../../content/zh-HK';
import { repo } from '../../data/repo';
import {
  type DestinationFormState,
  EMPTY_DESTINATION_FORM,
  formFromDestination,
  validateDestinationForm,
} from '../trips/destinationForm';

const CUSTOM = '__custom__';

/** 首次使用登記。可跳過；不會加入任何麻雀紀錄。 */
export function OnboardingPage() {
  const o = t.onboarding;
  const [nickname, setNickname] = useState('');
  const [choice, setChoice] = useState<string | null>(null);
  const [dest, setDest] = useState<DestinationFormState>(EMPTY_DESTINATION_FORM);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const pick = (name: string) => {
    setChoice(name);
    setError(null);
    const preset = PRESET_DESTINATIONS.find((p) => p.name === name);
    setDest(preset ? formFromDestination(preset) : EMPTY_DESTINATION_FORM);
  };

  const update = (patch: Partial<DestinationFormState>) => {
    setDest((d) => ({ ...d, ...patch }));
    setError(null);
  };

  const finish = async (withDestination: boolean) => {
    const name = nickname.trim();
    const base = { onboardedAt: Date.now(), ...(name ? { nickname: name } : {}) };
    if (!withDestination) return repo.updateSettings(base);
    if (!choice) return setError(o.errors.destination);
    const result = validateDestinationForm(dest);
    if ('error' in result) return setError(result.error);
    setSaving(true);
    const id = await repo.saveDestination(result.input);
    await repo.updateSettings({ ...base, referenceDestinationId: id });
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    void finish(true);
  };

  return (
    <main className="page">
      <form className="pass" onSubmit={onSubmit} noValidate>
        <div className="pass-head">
          <span>{t.appNameEn}</span>
          <span className="pass-status">{o.badge}</span>
        </div>
        <div className="pass-body">
          <h1 className="page-title onboarding-title">{o.title}</h1>
          <p className="muted" style={{ margin: 0 }}>
            {o.intro}
          </p>
          <label className="field">
            {o.nickname}
            <input
              name="nickname"
              maxLength={MAX_NICKNAME_LENGTH}
              autoComplete="nickname"
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
            />
          </label>
          <div className="field">
            {o.destination}
            <div className="chips">
              {PRESET_DESTINATIONS.map((p) => (
                <button
                  key={p.name}
                  type="button"
                  className="chip"
                  aria-pressed={choice === p.name}
                  onClick={() => pick(p.name)}
                >
                  {p.name}
                </button>
              ))}
              <button
                type="button"
                className="chip"
                aria-pressed={choice === CUSTOM}
                onClick={() => pick(CUSTOM)}
              >
                {o.custom}
              </button>
            </div>
          </div>
          {choice === CUSTOM && (
            <label className="field">
              {o.customName}
              <input
                name="name"
                value={dest.name}
                onChange={(e) => update({ name: e.target.value })}
              />
            </label>
          )}
          {choice && (
            <>
              <label className="field">
                {o.budget}
                <input
                  name="budget"
                  inputMode="decimal"
                  value={dest.budget}
                  onChange={(e) => update({ budget: e.target.value })}
                />
              </label>
              <label className="field">
                {o.days}
                <input
                  name="days"
                  inputMode="numeric"
                  value={dest.days}
                  onChange={(e) => update({ days: e.target.value })}
                />
              </label>
            </>
          )}
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
        </div>
        <div className="pass-tear" />
        <div className="pass-foot">
          <button type="submit" className="btn primary" disabled={saving}>
            {o.submit}
          </button>
          <button type="button" className="link" onClick={() => void finish(false)}>
            {o.skip}
          </button>
          <span className="muted">{o.footnote}</span>
        </div>
      </form>
    </main>
  );
}
