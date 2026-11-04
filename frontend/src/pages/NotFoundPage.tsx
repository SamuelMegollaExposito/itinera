import { MapPinOff } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';

/** @description 404 page (also used for private trips you cannot see). */
export function NotFoundPage({
  title = 'This page took a wrong turn',
  description = 'The page does not exist, or the trip is private.',
}: {
  title?: string;
  description?: string;
}) {
  return (
    <div className="mx-auto max-w-2xl px-4 py-20">
      <EmptyState
        icon={MapPinOff}
        title={title}
        description={description}
        action={
          <Link to="/">
            <Button>Back to Explore</Button>
          </Link>
        }
      />
    </div>
  );
}
