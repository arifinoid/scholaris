/**
 * Normalises an id that came from a route.
 *
 * React Navigation only converts a path param to a number when the linking
 * config supplies a `parse` function for it, and this app does not. In-app
 * navigation passes a number, but a deep link such as `scholaris://admin/sources/1`
 * arrives as the string `"1"`, which never satisfies a strict `===` comparison
 * against a numeric model id.
 */
export function routeId(value: number | string | null | undefined): number | undefined {
  if (value === null || value === undefined || value === '') {
    return undefined;
  }

  const parsed = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}
