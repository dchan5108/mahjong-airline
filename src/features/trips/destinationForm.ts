import { MAX_DESTINATION_NAME_LENGTH } from '../../config/app';
import type { PresetDestination } from '../../config/destinations';
import { t } from '../../content/zh-HK';
import type { DestinationInput } from '../../data/repo';
import { isValidAirportCode, isValidTripDays } from '../../domain/backup';
import { centsToInput, parseAmountToCents } from '../../domain/money';

/** 旅行頁及首次登記共用的目的地表單狀態及驗證。 */
export interface DestinationFormState {
  name: string;
  airportCode: string;
  days: string;
  budget: string;
}

export const EMPTY_DESTINATION_FORM: DestinationFormState = {
  name: '',
  airportCode: '',
  days: '',
  budget: '',
};

export function formFromDestination(d: PresetDestination): DestinationFormState {
  return {
    name: d.name,
    airportCode: d.airportCode ?? '',
    days: d.days ? String(d.days) : '',
    budget: centsToInput(d.budgetCents),
  };
}

export function validateDestinationForm(
  s: DestinationFormState,
): { input: DestinationInput } | { error: string } {
  const e = t.trips.form.errors;
  const name = s.name.trim();
  if (!name || name.length > MAX_DESTINATION_NAME_LENGTH) return { error: e.name };
  const airportCode = s.airportCode.trim().toUpperCase();
  if (airportCode && !isValidAirportCode(airportCode)) return { error: e.airportCode };
  const daysText = s.days.trim();
  const days = daysText ? Number(daysText) : undefined;
  if (days !== undefined && !isValidTripDays(days)) return { error: e.days };
  const budgetCents = parseAmountToCents(s.budget);
  if (!budgetCents) return { error: e.budget };
  return {
    input: {
      name,
      budgetCents,
      ...(airportCode ? { airportCode } : {}),
      ...(days ? { days } : {}),
    },
  };
}
