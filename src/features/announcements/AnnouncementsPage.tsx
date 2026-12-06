import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Modal,
  Select,
  Textarea,
  formatStatusLabel,
  statusToBadgeTone,
  useToast,
} from '@/components/ui';
import { useAuth } from '@/features/authentication/AuthContext';
import { listAnnouncements, publishAnnouncement } from '@/services/operationsService';
import { formatDateTime, sanitizeErrorMessage } from '@/utils/format';

export default function AnnouncementsPage() {
  const { activeHostelId, user } = useAuth();
  const { pushToast } = useToast();
  const queryClient = useQueryClient();

  const [modalOpen, setModalOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [audience, setAudience] = useState<'all' | 'residents' | 'staff'>('all');
  const [priority, setPriority] = useState<'normal' | 'important' | 'emergency'>('normal');

  const query = useQuery({
    queryKey: ['announcements', activeHostelId],
    queryFn: () => listAnnouncements(activeHostelId!),
    enabled: Boolean(activeHostelId),
  });

  return (
    <div className="stack-lg">
      <PageHeader
        title="Announcements & Notices"
        subtitle="Publish hostel circulars, maintenance alerts, and emergency notices."
        actions={
          <Button leftIcon={<Plus size={16} />} disabled={!activeHostelId} onClick={() => setModalOpen(true)}>
            Publish Notice
          </Button>
        }
      />

      {query.data && query.data.length === 0 ? (
        <EmptyState
          title="No announcements published"
          description="Create an announcement to inform residents and staff."
        />
      ) : (
        <div className="stack-md">
          {(query.data ?? []).map((item) => (
            <Card key={item.id}>
              <div className="row-between" style={{ marginBottom: 8 }}>
                <div className="row-wrap">
                  <strong style={{ fontSize: '1rem' }}>{item.title}</strong>
                  <Badge tone={statusToBadgeTone(item.priority)}>{formatStatusLabel(item.priority)}</Badge>
                </div>
                <span className="field-hint">
                  {formatStatusLabel(item.audience)} • {formatDateTime(item.created_at)}
                </span>
              </div>
              <p style={{ color: 'var(--text-secondary)' }}>{item.body}</p>
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Publish Announcement"
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={!title.trim() || !body.trim()}
              onClick={async () => {
                if (!activeHostelId) return;
                try {
                  await publishAnnouncement({
                    hostel_id: activeHostelId,
                    title,
                    body,
                    audience,
                    priority,
                    published_by: user?.id ?? null,
                    expires_at: null,
                    is_active: true,
                  });
                  await queryClient.invalidateQueries({ queryKey: ['announcements', activeHostelId] });
                  setModalOpen(false);
                  setTitle('');
                  setBody('');
                  pushToast({ title: 'Announcement published', tone: 'success' });
                } catch (err) {
                  pushToast({ title: 'Failed to publish', description: sanitizeErrorMessage(err), tone: 'error' });
                }
              }}
            >
              Publish
            </Button>
          </>
        }
      >
        <div className="stack-md">
          <Input label="Title" value={title} onChange={(e) => setTitle(e.target.value)} />
          <div className="grid-2">
            <Select
              label="Audience"
              value={audience}
              onChange={(e) => setAudience(e.target.value as 'all' | 'residents' | 'staff')}
              options={[
                { value: 'all', label: 'All Members' },
                { value: 'residents', label: 'Residents Only' },
                { value: 'staff', label: 'Staff Only' },
              ]}
            />
            <Select
              label="Priority"
              value={priority}
              onChange={(e) => setPriority(e.target.value as 'normal' | 'important' | 'emergency')}
              options={[
                { value: 'normal', label: 'Normal' },
                { value: 'important', label: 'Important' },
                { value: 'emergency', label: 'Emergency' },
              ]}
            />
          </div>
          <Textarea label="Message" value={body} onChange={(e) => setBody(e.target.value)} />
        </div>
      </Modal>
    </div>
  );
}
