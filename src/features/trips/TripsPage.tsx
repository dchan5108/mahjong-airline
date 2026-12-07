import { type FormEvent, useState } from 'react';
import { useFormGuard } from '../../components/useFormGuard';
import { PRESET_DESTINATIONS } from '../../config/destinations';
import { t } from '../../content/zh-HK';
import { useDestinations, useRecords, useSettings } from '../../data/hooks';
import { repo } from '../../data/repo';
import {
  resolveReferenceDestination,
  sortByBudget,
  summarize,
  ticketEquivalentText,
} from '../../domain/calc';
import { formatHKD } from '../../domain/money';
import type { Destination } from '../../domain/types';
import {
  type DestinationFormState,
  EMPTY_DESTINATION_FORM,
  formFromDestination,
  validateDestinationForm,
} from './destinationForm';
import { Forecast } from './Forecast';

function DestinationForm({ editing, onDone }: { editing?: Destination; onDone: () => void }) {
  const [initial] = useState(() =>
    editing ? formFromDestination(editing) : EMPTY_DESTINATION_FORM,
  );
  const [state, setState] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  useFormGuard('destination-form', JSON.stringify(state) !== JSON.stringify(initial));
  const f = t.trips.form;

  const field = (
    key: keyof DestinationFormState,
    label: string,
    inputMode?: 'decimal' | 'numeric',
  ) => (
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
    const result = validateDestinationForm(state);
    if ('error' in result) return setError(result.error);
    await repo.saveDestination(result.input, editing?.id);
    onDone();
  };

  return (
    <form className="card form" onSubmit={onSubmit} noValidate>
      {!editing && (
        <div className="field">
          {f.presets}
          <div className="chips">
            {PRESET_DESTINATIONS.map((p) => (
              <button
                key={p.name}
                type="button"
                className="chip"
                aria-pressed={state.name === p.name}
                onClick={() => setState(formFromDestination(p))}
              >
                {p.name}
              </button>
            ))}
          </div>
        </div>
      )}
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
  isMain,
  onEdit,
}: {
  destination: Destination;
  netLossCents: number;
  isMain: boolean;
  onEdit: () => void;
}) {
  const tickets = ticketEquivalentText(netLossCents, destination.budgetCents);
  const onDelete = () => {
    if (window.confirm(t.trips.deleteConfirm(destination.name)))
      void repo.deleteDestination(destination.id);
  };
  return (
    <article className="card form" aria-label={destination.name}>
      <div className="page-header">
        <div>
          <h3 className="section-title" style={{ margin: 0 }}>
            {destination.name} <span className="muted">{destination.airportCode}</span>
            {isMain && <span className="main-badge">{t.trips.mainBadge}</span>}
          </h3>
          <div className="muted">
            {destination.days ? `${t.trips.duration(destination.days)} · ` : ''}
            {t.trips.budget(formatHKD(destination.budgetCents))}
          </div>
        </div>
        <div className="ticket-equivalent">
          <div className="stat-label">{t.trips.ticketEquivalent}</div>
          <div className="stat-value loss nowrap" data-testid="ticket-equivalent">
            {tickets === null ? '—' : t.trips.tickets(tickets)}
          </div>
        </div>
      </div>
      <div className="actions">
        {!isMain && (
          <button
            type="button"
            className="btn"
            onClick={() => void repo.updateSettings({ referenceDestinationId: destination.id })}
          >
            {t.trips.setMain}
          </button>
        )}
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
  const settings = useSettings();
  const [editingId, setEditingId] = useState<string | 'new' | null>(null);
  if (!records || !destinations || !settings) return <p className="page muted">{t.loading}</p>;

  const { netLossCents } = summarize(records);
  const main = resolveReferenceDestination(destinations, settings);
  const close = () => setEditingId(null);
  const tr = t.trips;

  return (
    <main className="page">
      <h1 className="page-title">{tr.title}</h1>

      <section className="trips-section" aria-labelledby="trips-destinations">
        <div>
          <h2 id="trips-destinations" className="section-title" style={{ margin: 0 }}>
            {tr.mine}
          </h2>
          <p className="muted" style={{ margin: 0 }}>
            {tr.independent}
          </p>
        </div>
        {destinations.length === 0 && editingId !== 'new' && <p className="notice">{tr.empty}</p>}
        {sortByBudget(destinations).map((d) =>
          editingId === d.id ? (
            <DestinationForm key={d.id} editing={d} onDone={close} />
          ) : (
            <DestinationCard
              key={d.id}
              destination={d}
              netLossCents={netLossCents}
              isMain={main?.id === d.id}
              onEdit={() => setEditingId(d.id)}
            />
          ),
        )}
        {editingId === 'new' ? (
          <DestinationForm onDone={close} />
        ) : (
          <button type="button" className="btn primary" onClick={() => setEditingId('new')}>
            {tr.add}
          </button>
        )}
        <p className="muted" style={{ margin: 0 }}>
          {tr.demoNotice}
        </p>
      </section>

      <section className="trips-section trips-future">
        <Forecast records={records} destination={main} />
      </section>
    </main>
  );
}
