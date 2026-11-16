import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Check } from 'lucide-react';
import { useState } from 'react';
import type { FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { ApiError } from '@/api/client';
import { endpoints } from '@/api/endpoints';
import { queryKeys } from '@/api/query-keys';
import type { CreateTripInput } from '@/api/types';
import { Button } from '@/components/ui/Button';
import { Field, Input, Textarea } from '@/components/ui/Field';
import { Modal } from '@/components/ui/Modal';
import { cn } from '@/lib/cn';
import { COVER_PRESETS } from '@/lib/constants';

const initialForm = {
  title: '',
  destination: '',
  country: '',
  summary: '',
  startDate: '',
  targetBudget: '1000',
  dayCount: '3',
  tags: '',
  coverImageUrl: COVER_PRESETS[0] as string,
};

/**
 * @description "New trip" dialog. Creates a private trip with N empty days and
 * navigates straight to the itinerary builder.
 */
export function CreateTripModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [form, setForm] = useState(initialForm);

  const mutation = useMutation({
    mutationFn: (input: CreateTripInput) => endpoints.createTrip(input),
    onSuccess: (trip) => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.myTrips });
      setForm(initialForm);
      onClose();
      navigate(`/trips/${trip.id}`);
    },
  });

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    mutation.mutate({
      title: form.title.trim(),
      destination: form.destination.trim(),
      country: form.country.trim(),
      summary: form.summary.trim() || undefined,
      startDate: form.startDate || null,
      targetBudget: Number(form.targetBudget),
      dayCount: Number(form.dayCount),
      visibility: 'PRIVATE',
      coverImageUrl: form.coverImageUrl,
      tags: form.tags
        .split(',')
        .map((tag) => tag.trim())
        .filter(Boolean),
    });
  };

  const set =
    (key: keyof typeof form) =>
    (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setForm({ ...form, [key]: event.target.value });

  const error = mutation.error;
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Plan a new trip"
      description="It starts private — publish it whenever you are ready."
      className="sm:max-w-xl"
    >
      <form onSubmit={onSubmit} className="space-y-4">
        <Field label="Trip name">
          <Input
            required
            minLength={3}
            placeholder="Five days in Lisbon"
            value={form.title}
            onChange={set('title')}
          />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Destination">
            <Input
              required
              placeholder="Lisbon"
              value={form.destination}
              onChange={set('destination')}
            />
          </Field>
          <Field label="Country">
            <Input required placeholder="Portugal" value={form.country} onChange={set('country')} />
          </Field>
        </div>
        <Field label="Summary" hint="Optional">
          <Textarea rows={2} value={form.summary} onChange={set('summary')} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Start date">
            <Input type="date" value={form.startDate} onChange={set('startDate')} />
          </Field>
          <Field label="Days">
            <Input
              type="number"
              min={1}
              max={30}
              required
              value={form.dayCount}
              onChange={set('dayCount')}
            />
          </Field>
          <Field label="Budget (€)">
            <Input
              type="number"
              min={0}
              step={10}
              required
              value={form.targetBudget}
              onChange={set('targetBudget')}
            />
          </Field>
        </div>
        <Field label="Tags" hint="Comma separated, e.g. city, food">
          <Input value={form.tags} onChange={set('tags')} />
        </Field>
        <fieldset>
          <legend className="mb-1.5 text-sm font-semibold text-ink">Cover photo</legend>
          <div className="grid grid-cols-5 gap-2">
            {COVER_PRESETS.map((url) => (
              <button
                type="button"
                key={url}
                onClick={() => setForm({ ...form, coverImageUrl: url })}
                className={cn(
                  'relative aspect-square overflow-hidden rounded-xl ring-2 transition',
                  form.coverImageUrl === url
                    ? 'ring-brand-600'
                    : 'ring-transparent hover:ring-line-strong',
                )}
                aria-pressed={form.coverImageUrl === url}
                aria-label="Use this cover"
              >
                <img
                  src={`${url}?auto=format&fit=crop&w=160&q=60`}
                  alt=""
                  className="h-full w-full object-cover"
                />
                {form.coverImageUrl === url && (
                  <span className="absolute inset-0 flex items-center justify-center bg-brand-900/40 text-white">
                    <Check className="h-5 w-5" />
                  </span>
                )}
              </button>
            ))}
          </div>
        </fieldset>
        {error && (
          <p
            role="alert"
            className="rounded-xl bg-rose-50 dark:bg-rose-500/10 px-3 py-2 text-sm font-medium text-rose-700 dark:text-rose-300"
          >
            {error instanceof ApiError && Array.isArray(error.details)
              ? (error.details as { path: string; message: string }[])
                  .map((d) => `${d.path}: ${d.message}`)
                  .join(' · ')
              : error.message}
          </p>
        )}
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={mutation.isPending}>
            Create trip
          </Button>
        </div>
      </form>
    </Modal>
  );
}
