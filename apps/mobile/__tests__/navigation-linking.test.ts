import { getStateFromPath } from '@react-navigation/native';

import { linking } from '../src/navigation/AppNavigator';

const config = linking.config;

function focusedRoute(state: ReturnType<typeof getStateFromPath>) {
  if (!state) return undefined;
  const index = typeof state.index === 'number' ? state.index : state.routes.length - 1;
  return state.routes[index];
}

describe('navigation linking', () => {
  it('registers the scholaris:// scheme for native deep links', () => {
    expect(linking.prefixes).toContain('scholaris://');
  });

  it('opens Detail from the web path /scholarships/:slug', () => {
    const state = getStateFromPath('/scholarships/gks-undergraduate', config);
    const route = focusedRoute(state);

    expect(route?.name).toBe('Detail');
    expect(route?.params).toEqual({ slug: 'gks-undergraduate' });
  });

  it('opens Detail from the native path once the scheme is stripped', () => {
    const state = getStateFromPath('scholarships/gks-undergraduate', config);
    const route = focusedRoute(state);

    expect(route?.name).toBe('Detail');
    expect(route?.params).toEqual({ slug: 'gks-undergraduate' });
  });

  it('puts Main underneath a deep-linked Detail so back navigation works', () => {
    const state = getStateFromPath('/scholarships/gks-undergraduate', config);

    expect(state?.routes.map((route) => route.name)).toEqual(['Main', 'Detail']);
  });

  it('delivers an admin path param as a string, so screens must normalise it', () => {
    const route = focusedRoute(getStateFromPath('/admin/sources/1', config));

    expect(route?.name).toBe('AdminSourceEdit');
    // React Navigation only coerces params when the linking config parses them.
    expect(route?.params).toEqual({ id: '1' });
  });

  it('maps the Google OAuth callback path to AuthCallback', () => {
    const route = focusedRoute(getStateFromPath('/auth/callback', config));

    expect(route?.name).toBe('AuthCallback');
  });

  it('maps the root path to Main', () => {
    const route = focusedRoute(getStateFromPath('/', config));

    expect(route?.name).toBe('Main');
  });

  it('maps a tab path to that tab under Main', () => {
    const state = getStateFromPath('/tracker', config);
    const main = focusedRoute(state);
    const childState = main?.state;
    const childIndex =
      typeof childState?.index === 'number'
        ? childState.index
        : (childState?.routes.length ?? 1) - 1;

    expect(main?.name).toBe('Main');
    expect(childState?.routes[childIndex]?.name).toBe('Tracker');
  });
});
