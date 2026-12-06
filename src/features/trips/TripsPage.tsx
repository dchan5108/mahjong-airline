import { type FormEvent, useState } from 'react';
import { useFormGuard } from '../../components/useFormGuard';
import { MAX_DESTINATION_NAME_LENGTH, MAX_TRIP_DAYS } from '../../config/app';
import { t } from '../../content/zh-HK';
import { useDestinations, useRecords } from '../../data/hooks';
import { type DestinationInput, repo } from '../../data/repo';
import { isValidAirportCode } from '../../domain/backup';
import { convertToTrips, sortByBudget, summarize } from '../../domain/calc';
import { centsToInput, formatHKD, parseAmountToCents } from '../../domain/money';
import type { Destination } from '../../domain/types';

const TRIPS_DECIMALS = 2;

interface FormState {
  name: string;
  airportCode: string;
  days: string;
  budget: string;
}

function validate(s: FormState): { input: DestinationInput } | { error: string } {
  const e = t.trips.form.errors;
  const name = s.name.trim();
  if (!name || name.length > MAX_DESTINATION_NAME_LENGTH) return { error: e.name };
  const airportCode = s.airportCode.trim().toUpperCase();
  if (airportCode && !isValidAirportCode(airportCode)) return { error: e.airportCode };
  const days = Number(s.days);
  if (!Number.isInteger(days) || days < 1 || days > MAX_TRIP_DAYS) return { error: e.days };
  const budgetCents = parseAmountToCents(s.budget);
  if (!budgetCents) return { error: e.budget };
  return { input: { name, days, budgetCents, ...(airportCode ? { airportCode } : {}) } };
}

function DestinationForm({ editing, onDone }: { editing?: Destination; onDone: () => void }) {
  const [initial] = useState<FormState>(() => ({
    name: editing?.name ?? '',
    airportCode: editing?.airportCode ?? '',
    days: editing ? String(editing.days) : '',
    budget: editing ? centsToInput(editing.budgetCents) : '',
  }));
  const [state, setState] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  useFormGuard('destination-form', JSON.stringify(state) !== JSON.stringify(initial));
  const f = t.trips.form;

  const field = (key: keyof FormState, label: string, inputMode?: 'decimal' | 'numeric') => (
    <label className="field">
      {label}
      <input
        name={key}
        inputMode={inputMode}
        autoComplete="off"
        value={state[key]}
        onChange={(e) => {
          setState((s) => ({ ...s, [key]: e.target.value }));
          setError(null);
        }}
      />
    </label>
  );

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const result = validate(state);
    if ('error' in result) return setError(result.error);
    await repo.saveDestination(result.input, editing?.id);
    onDone();
  };

  return (
    <form className="card form" onSubmit={onSubmit} noValidate>
      {field('name', f.name)}
      {field('airportCode', f.airportCode)}
      {field('days', f.days, 'numeric')}
      {field('budget', f.budget, 'decimal')}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <div className="actions">
        <button type="submit" className="btn primary">
          {f.save}
        </button>
        <button type="button" className="btn" onClick={onDone}>
          {f.cancel}
        </button>
      </div>
    </form>
  );
}

function DestinationCard({
  destination,
  netLossCents,
  onEdit,
}: {
  destination: Destination;
  netLossCents: number;
  onEdit: () => void;
}) {
  const c = convertToTrips(netLossCents, destination.budgetCents);
  const onDelete = () => {
    if (window.confirm(t.trips.deleteConfirm(destination.name)))
      void repo.deleteDestination(destination.id);
  };
  return (
    <article className="card form">
      <div className="page-header">
        <div>
          <h2 className="section-title" style={{ margin: 0 }}>
            {destination.name} <span className="muted">{destination.airportCode}</span>
          </h2>
          <div className="muted">
            {t.trips.duration(destination.days)} · {t.trips.budget}{' '}
            {formatHKD(destination.budgetCents)}
          </div>
        </div>
        <div className="stat-value loss">
          {c ? t.trips.tripsCount(c.trips.toFixed(TRIPS_DECIMALS)) : '—'}
        </div>
      </div>
      {c && (
        <>
          <div className="progress" aria-hidden="true">
            <span style={{ width: `${c.progress * 100}%` }} />
          </div>
          <div className="muted">
            {t.trips.gap} {formatHKD(c.gapCents)}
          </div>
        </>
      )}
      <div className="actions">
        <button type="button" className="btn" onClick={onEdit}>
          {t.trips.edit}
        </button>
        <button type="button" className="btn danger" onClick={onDelete}>
          {t.trips.delete}
        </button>
      </div>
    </article>
  );
}

export function TripsPage() {
  const records = useRecords();
  const destinations = useDestinations();
  const [editingId, setEditingId] = useState<string | 'new' | null>(null);
  if (!records || !destinations) return <p className="page muted">{t.loading}</p>;

  const { netLossCents } = summarize(records);
  const close = () => setEditingId(null);

  return (
    <main className="page">
      <h1 className="page-title">{t.trips.title}</h1>
      <p className="muted" style={{ margin: 0 }}>
        {t.trips.intro(formatHKD(netLossCents))}
      </p>
      <p className="notice">{t.trips.demoNotice}</p>
      {editingId === 'new' ? (
        <DestinationForm onDone={close} />
      ) : (
        <button type="button" className="btn primary" onClick={() => setEditingId('new')}>
          {t.trips.add}
        </button>
      )}
      {destinations.length === 0 && <p className="muted">{t.trips.empty}</p>}
      {sortByBudget(destinations).map((d) =>
        editingId === d.id ? (
          <DestinationForm key={d.id} editing={d} onDone={close} />
        ) : (
          <DestinationCard
            key={d.id}
            destination={d}
            netLossCents={netLossCents}
            onEdit={() => setEditingId(d.id)}
          />
        ),
      )}
    </main>
  );
}
