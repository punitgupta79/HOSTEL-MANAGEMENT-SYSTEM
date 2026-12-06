import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCheck } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge, Button, Card, EmptyState, formatStatusLabel, statusToBadgeTone } from '@/components/ui';
import { useAuth } from '@/features/authentication/AuthContext';
import {
  listMyNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '@/services/operationsService';
import { formatDateTime } from '@/utils/format';

export default function NotificationsPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ['notifications', user?.id],
    queryFn: () => listMyNotifications(user!.id),
    enabled: Boolean(user),
    refetchInterval: 20_000,
  });

  const notifications = query.data ?? [];

  return (
    <div className="stack-lg">
      <PageHeader
        title="Notification Center"
        subtitle="Local in-app rent reminders, payment confirmations, complaint updates, and hostel alerts."
        actions={
          user && notifications.some((n) => !n.is_read) ? (
            <Button
              variant="secondary"
              leftIcon={<CheckCheck size={16} />}
              onClick={async () => {
                await markAllNotificationsRead(user.id);
                await queryClient.invalidateQueries({ queryKey: ['notifications', user.id] });
              }}
            >
              Mark all read
            </Button>
          ) : null
        }
      />

      {notifications.length === 0 ? (
        <EmptyState title="All caught up" description="You have no notifications right now." />
      ) : (
        <div className="stack-sm">
          {notifications.map((n) => (
            <Card key={n.id} compact>
              <div className="row-between">
                <div className="stack-sm" style={{ gap: 4 }}>
                  <div className="row-wrap">
                    <strong>{n.title}</strong>
                    <Badge tone={n.is_read ? 'neutral' : statusToBadgeTone(n.category)}>
                      {n.is_read ? 'Read' : formatStatusLabel(n.category)}
                    </Badge>
                  </div>
                  <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem' }}>{n.message}</p>
                  <span className="field-hint">{formatDateTime(n.created_at)}</span>
                </div>
                {!n.is_read ? (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={async () => {
                      await markNotificationRead(n.id);
                      await queryClient.invalidateQueries({ queryKey: ['notifications', user?.id] });
                    }}
                  >
                    Mark read
                  </Button>
                ) : null}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
