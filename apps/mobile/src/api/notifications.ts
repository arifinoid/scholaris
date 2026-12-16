import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseMutationResult,
  type UseQueryResult,
} from '@tanstack/react-query';

import { apiRequest, unwrapData, type QueryParams } from './client';
import type { AppNotification, NotificationListParams, PaginatedNotifications } from './types';

export const notificationKeys = {
  all: ['notifications'] as const,
  list: (params: NotificationListParams) => ['notifications', 'list', params] as const,
  detail: (id: number) => ['notifications', 'detail', id] as const,
};

/** `GET /me/notifications` — the current user's notifications, newest first. */
export async function fetchNotifications(
  params: NotificationListParams = {},
): Promise<PaginatedNotifications> {
  const query: QueryParams = {
    page: params.page,
    per_page: params.per_page,
    read: params.read,
  };
  return apiRequest<PaginatedNotifications>('/me/notifications', { query });
}

/** `POST /me/notifications/{id}/read` — marks one notification as read. */
export async function markNotificationRead(id: number): Promise<AppNotification> {
  const payload = await apiRequest<AppNotification | { data: AppNotification }>(
    `/me/notifications/${id}/read`,
    { method: 'POST' },
  );
  return unwrapData(payload);
}

/** Paged notification list; changing params refetches from the API. */
export function useNotifications(
  params: NotificationListParams = {},
  options: { enabled?: boolean } = {},
): UseQueryResult<PaginatedNotifications, Error> {
  return useQuery({
    queryKey: notificationKeys.list(params),
    queryFn: () => fetchNotifications(params),
    enabled: options.enabled,
  });
}

/** Marks a notification read and refreshes every notification query. */
export function useMarkNotificationRead(): UseMutationResult<AppNotification, Error, number> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: markNotificationRead,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: notificationKeys.all });
    },
  });
}
