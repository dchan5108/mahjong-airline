import { type FormEvent, useState } from 'react';
import { useFormGuard } from '../../components/useFormGuard';
import { MAX_NOTE_LENGTH } from '../../config/app';
import { t } from '../../content/zh-HK';
import { useRecords } from '../../data/hooks';
import { type RecordInput, repo } from '../../data/repo';
import { sortRecordsNewestFirst } from '../../domain/calc';
import { isValidISODate, todayHK } from '../../domain/dates';
import { centsToInput, parseAmountToCents } from '../../domain/money';
import type { MahjongRecord, ResultType } from '../../domain/types';
import { RecordRow } from './RecordRow';

const RESULT_OPTIONS: readonly ResultType[] = ['loss', 'win', 'draw'];

interface FormState {
  date: string;
  result: ResultType;
  amount: string;
  note: string;
}

function initialState(record?: MahjongRecord): FormState {
  return record
    ? {
        date: record.date,
        result: record.result,
        amount: record.result === 'draw' ? '' : centsToInput(record.amountCents),
        note: record.note ?? '',
      }
    : { date: todayHK(), result: 'loss', amount: '', note: '' };
}

function validate(state: FormState): { input: RecordInput } | { error: string } {
  if (!isValidISODate(state.date)) return { error: t.records.errors.date };
  if (state.note.length > MAX_NOTE_LENGTH) return { error: t.records.errors.note };
  const amountCents = state.result === 'draw' ? 0 : parseAmountToCents(state.amount);
  if (amountCents === null || (state.result !== 'draw' && amountCents <= 0))
    return { error: t.records.errors.amount };
  return {
    input: { date: state.date, result: state.result, amountCents, note: state.note },
  };
}

function RecordForm({ editing, onDone }: { editing?: MahjongRecord; onDone: () => void }) {
  const [initial] = useState(() => initialState(editing));
  const [state, setState] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const dirty = JSON.stringify(state) !== JSON.stringify(initial);
  useFormGuard('record-form', dirty);

  const update = (patch: Partial<FormState>) => {
    setState((s) => ({ ...s, ...patch }));
    setError(null);
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const result = validate(state);
    if ('error' in result) return setError(result.error);
    setSaving(true);
    try {
      if (editing) await repo.updateRecord(editing.id, result.input);
      else await repo.addRecord(result.input);
      onDone();
    } catch {
      setError(t.records.errors.save);
      setSaving(false);
    }
  };

  const onDelete = async () => {
    if (!editing || !window.confirm(t.records.deleteConfirm)) return;
    await repo.deleteRecord(editing.id);
    onDone();
  };

  return (
    <form className="card form" onSubmit={onSubmit} noValidate>
      <h2 className="section-title">{editing ? t.records.editTitle : t.records.newTitle}</h2>
      <fieldset className="segmented" aria-label={t.records.result}>
        {RESULT_OPTIONS.map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={state.result === option}
            onClick={() => update({ result: option })}
          >
            {t.result[option]}
          </button>
        ))}
      </fieldset>
      {state.result !== 'draw' && (
        <label className="field">
          {t.records.amount}
          <input
            name="amount"
            inputMode="decimal"
            autoComplete="off"
            value={state.amount}
            onChange={(e) => update({ amount: e.target.value })}
          />
        </label>
      )}
      <label className="field">
        {t.records.date}
        <input
          name="date"
          type="date"
          value={state.date}
          onChange={(e) => update({ date: e.target.value })}
        />
      </label>
      <label className="field">
        {t.records.note}
        <input
          name="note"
          maxLength={MAX_NOTE_LENGTH}
          value={state.note}
          onChange={(e) => update({ note: e.target.value })}
        />
      </label>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <div className="actions">
        <button type="submit" className="btn primary" disabled={saving}>
          {editing ? t.records.update : t.records.save}
        </button>
        {editing && (
          <>
            <button type="button" className="btn" onClick={onDone}>
              {t.records.cancel}
            </button>
            <button type="button" className="btn danger" onClick={onDelete}>
              {t.records.delete}
            </button>
          </>
        )}
      </div>
    </form>
  );
}

export function RecordsPage() {
  const records = useRecords();
  const [editing, setEditing] = useState<MahjongRecord | undefined>();
  const [formKey, setFormKey] = useState(0);

  const resetForm = () => {
    setEditing(undefined);
    setFormKey((k) => k + 1);
  };

  const startEdit = (record: MahjongRecord) => {
    setEditing(record);
    setFormKey((k) => k + 1);
    window.scrollTo({ top: 0 });
  };

  return (
    <main className="page">
      <h1 className="page-title">{t.nav.records}</h1>
      <RecordForm key={formKey} editing={editing} onDone={resetForm} />
      <section className="card">
        <h2 className="section-title">{t.records.history}</h2>
        {!records ? (
          <p className="muted">{t.loading}</p>
        ) : records.length === 0 ? (
          <p className="muted">{t.records.empty}</p>
        ) : (
          <ul className="list" data-testid="record-list">
            {sortRecordsNewestFirst(records).map((r) => (
              <li key={r.id}>
                <RecordRow record={r} onSelect={startEdit} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
