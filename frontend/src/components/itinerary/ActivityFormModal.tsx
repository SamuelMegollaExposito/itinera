import { Loader2, MapPin, Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { ApiError } from '@/api/client';
import type { Activity, ActivityCategory, ActivityInput } from '@/api/types';
import { Button } from '@/components/ui/Button';
import { Field, Input, Select, Textarea } from '@/components/ui/Field';
import { Modal } from '@/components/ui/Modal';
import { CATEGORIES, CATEGORY_META } from '@/lib/categories';

interface PlaceResult {
  display_name: string;
  name?: string;
  lat: string;
  lon: string;
}

/**
 * @description Looks a place up in OpenStreetMap's Nominatim geocoder.
 * Called only on explicit search (not per keystroke) to respect its 1 req/s policy.
 */
async function searchPlaces(
  query: string,
  near?: { lat: number; lng: number },
): Promise<PlaceResult[]> {
  const params = new URLSearchParams({ q: query, format: 'jsonv2', limit: '5' });
  if (near) {
    // Bias results towards the trip area (≈ ±1° box) without excluding other places.
    params.set('viewbox', `${near.lng - 1},${near.lat + 1},${near.lng + 1},${near.lat - 1}`);
  }
  const response = await fetch(`https://nominatim.openstreetmap.org/search?${params}`, {
    headers: { Accept: 'application/json' },
  });
  if (!response.ok) throw new Error('Place search is unavailable right now');
  return (await response.json()) as PlaceResult[];
}

interface FormState {
  title: string;
  category: ActivityCategory;
  startTime: string;
  endTime: string;
  locationName: string;
  latitude: string;
  longitude: string;
  notes: string;
  estimatedCost: string;
  actualCost: string;
}

function toForm(activity: Activity | null, fallback?: { lat: number; lng: number }): FormState {
  return {
    title: activity?.title ?? '',
    category: activity?.category ?? 'ACTIVITIES',
    startTime: activity?.startTime ?? '',
    endTime: activity?.endTime ?? '',
    locationName: activity?.locationName ?? '',
    latitude: String(activity?.latitude ?? fallback?.lat ?? ''),
    longitude: String(activity?.longitude ?? fallback?.lng ?? ''),
    notes: activity?.notes ?? '',
    estimatedCost: String(activity?.estimatedCost ?? 0),
    actualCost:
      activity?.actualCost === null || activity?.actualCost === undefined
        ? ''
        : String(activity.actualCost),
  };
}

interface ActivityFormModalProps {
  open: boolean;
  /** `null` = create a new activity. */
  activity: Activity | null;
  /** Default coordinates for new activities (e.g. the previous stop). */
  near?: { lat: number; lng: number };
  currency: string;
  onClose: () => void;
  onSubmit: (input: ActivityInput) => Promise<unknown>;
}

/** @description Create/edit activity dialog with place search and cost tracking. */
export function ActivityFormModal({
  open,
  activity,
  near,
  currency,
  onClose,
  onSubmit,
}: ActivityFormModalProps) {
  const [form, setForm] = useState<FormState>(() => toForm(activity, near));
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<PlaceResult[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Reset the form each time the dialog opens for a different activity.
  useEffect(() => {
    if (open) {
      setForm(toForm(activity, near));
      setQuery('');
      setResults(null);
      setError(null);
    }
  }, [open, activity, near]);

  const set =
    (key: keyof FormState) =>
    (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
      setForm((current) => ({ ...current, [key]: event.target.value }));

  const runSearch = async () => {
    if (query.trim().length < 2) return;
    setSearching(true);
    setError(null);
    try {
      setResults(await searchPlaces(query.trim(), near));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSearching(false);
    }
  };

  const pick = (place: PlaceResult) => {
    const shortName = place.name || place.display_name.split(',')[0] || query;
    setForm((current) => ({
      ...current,
      locationName: shortName,
      latitude: Number(place.lat).toFixed(6),
      longitude: Number(place.lon).toFixed(6),
      title: current.title || shortName,
    }));
    setResults(null);
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const latitude = Number(form.latitude);
    const longitude = Number(form.longitude);
    if (
      form.latitude === '' ||
      form.longitude === '' ||
      Number.isNaN(latitude) ||
      Number.isNaN(longitude)
    ) {
      setError('Pick a location: search for a place or enter coordinates.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSubmit({
        title: form.title.trim(),
        category: form.category,
        startTime: form.startTime || null,
        endTime: form.endTime || null,
        locationName: form.locationName.trim() || null,
        latitude,
        longitude,
        notes: form.notes.trim() || null,
        estimatedCost: Number(form.estimatedCost || 0),
        actualCost: form.actualCost === '' ? null : Number(form.actualCost),
      });
      onClose();
    } catch (err) {
      setError(
        err instanceof ApiError && Array.isArray(err.details)
          ? (err.details as { message: string }[]).map((d) => d.message).join(' · ')
          : (err as Error).message,
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={activity ? 'Edit activity' : 'Add activity'}
      description="Search a place to drop its pin on the map."
      className="sm:max-w-xl"
    >
      <form onSubmit={submit} className="space-y-4">
        <div>
          <span className="mb-1.5 block text-sm font-semibold text-ink">Find a place</span>
          <div className="flex gap-2">
            <Input
              value={query}
              placeholder="e.g. Senso-ji Temple"
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  void runSearch();
                }
              }}
              aria-label="Search a place"
            />
            <Button
              type="button"
              variant="secondary"
              onClick={() => void runSearch()}
              disabled={searching}
            >
              {searching ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Search className="h-4 w-4" />
              )}
              Search
            </Button>
          </div>
          {results && (
            <ul className="mt-2 max-h-48 overflow-y-auto rounded-xl ring-1 ring-line">
              {results.length === 0 && (
                <li className="px-3 py-2 text-sm text-ink-muted">No places found.</li>
              )}
              {results.map((place) => (
                <li key={`${place.lat},${place.lon}`}>
                  <button
                    type="button"
                    onClick={() => pick(place)}
                    className="flex w-full items-start gap-2 px-3 py-2 text-left text-sm hover:bg-brand-50"
                  >
                    <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-brand-700 dark:text-brand-400" />
                    <span className="line-clamp-2">{place.display_name}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-1 text-[11px] text-ink-muted">Search by OpenStreetMap Nominatim.</p>
        </div>

        <div className="grid gap-4 sm:grid-cols-[1fr_auto]">
          <Field label="Title">
            <Input required value={form.title} onChange={set('title')} />
          </Field>
          <Field label="Category">
            <Select value={form.category} onChange={set('category')}>
              {CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {CATEGORY_META[category].label}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Place name" className="sm:col-span-3">
            <Input value={form.locationName} onChange={set('locationName')} />
          </Field>
          <Field label="Latitude">
            <Input inputMode="decimal" value={form.latitude} onChange={set('latitude')} />
          </Field>
          <Field label="Longitude">
            <Input inputMode="decimal" value={form.longitude} onChange={set('longitude')} />
          </Field>
          <div className="grid grid-cols-2 gap-2">
            <Field label="From">
              <Input type="time" value={form.startTime} onChange={set('startTime')} />
            </Field>
            <Field label="To">
              <Input type="time" value={form.endTime} onChange={set('endTime')} />
            </Field>
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={`Estimated cost (${currency})`}>
            <Input
              type="number"
              min={0}
              step="0.01"
              required
              value={form.estimatedCost}
              onChange={set('estimatedCost')}
            />
          </Field>
          <Field label={`Actual cost (${currency})`} hint="Fill in once you have paid">
            <Input
              type="number"
              min={0}
              step="0.01"
              value={form.actualCost}
              onChange={set('actualCost')}
            />
          </Field>
        </div>
        <Field label="Notes">
          <Textarea rows={2} value={form.notes} onChange={set('notes')} />
        </Field>
        {error && (
          <p
            role="alert"
            className="rounded-xl bg-rose-50 dark:bg-rose-500/10 px-3 py-2 text-sm font-medium text-rose-700 dark:text-rose-300"
          >
            {error}
          </p>
        )}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={saving}>
            {activity ? 'Save changes' : 'Add to itinerary'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
