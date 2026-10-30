import { describe, expect, it } from 'vitest';
import { ForbiddenError, NotFoundError } from '../../src/shared/errors/app-error';
import { assertTripPermission, resolveTripAccess } from '../../src/modules/trips/trip-access';

const privateTrip = { ownerId: 'owner', visibility: 'PRIVATE' as const };
const publicTrip = { ownerId: 'owner', visibility: 'PUBLIC' as const };

describe('resolveTripAccess', () => {
  it.each([
    ['owner', null, { role: 'OWNER', canView: true, canEdit: true, canManage: true }],
    ['u1', 'EDITOR', { role: 'EDITOR', canView: true, canEdit: true, canManage: false }],
    ['u2', 'VIEWER', { role: 'VIEWER', canView: true, canEdit: false, canManage: false }],
    ['u3', null, { role: null, canView: false, canEdit: false, canManage: false }],
    [null, null, { role: null, canView: false, canEdit: false, canManage: false }],
  ] as const)('private trip, user %s with role %s', (userId, role, expected) => {
    expect(resolveTripAccess(privateTrip, userId, role)).toEqual(expected);
  });

  it('lets anyone view a public trip but not edit it', () => {
    expect(resolveTripAccess(publicTrip, null, null)).toEqual({
      role: null,
      canView: true,
      canEdit: false,
      canManage: false,
    });
  });
});

describe('assertTripPermission', () => {
  it('hides private trips with 404 instead of 403', () => {
    const access = resolveTripAccess(privateTrip, 'stranger', null);
    expect(() => assertTripPermission(access, 'view')).toThrow(NotFoundError);
  });

  it('returns 403 when the trip is visible but the action is not allowed', () => {
    const viewer = resolveTripAccess(privateTrip, 'u2', 'VIEWER');
    expect(() => assertTripPermission(viewer, 'edit')).toThrow(ForbiddenError);
    const editor = resolveTripAccess(privateTrip, 'u1', 'EDITOR');
    expect(() => assertTripPermission(editor, 'edit')).not.toThrow();
    expect(() => assertTripPermission(editor, 'manage')).toThrow(ForbiddenError);
  });
});
