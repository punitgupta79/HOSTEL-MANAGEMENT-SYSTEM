import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import {
  Badge,
  Button,
  DataTable,
  Input,
  Modal,
  Select,
  Textarea,
  formatStatusLabel,
  statusToBadgeTone,
  useToast,
} from '@/components/ui';
import { useAuth } from '@/features/authentication/AuthContext';
import { listRoomsWithOccupancy } from '@/services/hostelService';
import {
  createMaintenanceTask,
  listMaintenanceTasks,
  listStaff,
  updateMaintenanceStatus,
} from '@/services/operationsService';
import { formatCurrency, formatDate, sanitizeErrorMessage, toISODate } from '@/utils/format';
import type { ComplaintPriority, MaintenanceStatus, MaintenanceTask } from '@/types/domain';

export default function MaintenancePage() {
  const { activeHostelId, user, can } = useAuth();
  const { pushToast } = useToast();
  const queryClient = useQueryClient();

  const [modalOpen, setModalOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [roomId, setRoomId] = useState('');
  const [staffId, setStaffId] = useState('');
  const [priority, setPriority] = useState<ComplaintPriority>('medium');
  const [scheduledDate, setScheduledDate] = useState(toISODate());
  const [costEstimate, setCostEstimate] = useState(0);

  const canManage = can('maintenance:manage');

  const tasksQuery = useQuery({
    queryKey: ['maintenance', activeHostelId],
    queryFn: () => listMaintenanceTasks(activeHostelId!),
    enabled: Boolean(activeHostelId),
  });

  const roomsQuery = useQuery({
    queryKey: ['rooms', activeHostelId],
    queryFn: () => listRoomsWithOccupancy(activeHostelId!),
    enabled: Boolean(activeHostelId),
  });

  const staffQuery = useQuery({
    queryKey: ['staff', activeHostelId],
    queryFn: () => listStaff(activeHostelId!),
    enabled: Boolean(activeHostelId),
  });

  return (
    <div className="stack-lg">
      <PageHeader
        title="Maintenance Operations"
        subtitle="Schedule repairs, assign technicians, and monitor room readiness."
        actions={
          canManage ? (
            <Button leftIcon={<Plus size={16} />} disabled={!activeHostelId} onClick={() => setModalOpen(true)}>
              New Task
            </Button>
          ) : null
        }
      />

      <DataTable<MaintenanceTask>
        data={tasksQuery.data ?? []}
        rowKey={(t) => t.id}
        isLoading={tasksQuery.isLoading}
        error={tasksQuery.error ? sanitizeErrorMessage(tasksQuery.error) : null}
        emptyTitle="No maintenance tasks"
        columns={[
          {
            key: 'title',
            header: 'Task',
            render: (t) => (
              <div>
                <div style={{ fontWeight: 600 }}>{t.title}</div>
                <div className="field-hint">{t.room ? `Room ${t.room.room_number}` : 'Common Area'}</div>
              </div>
            ),
          },
          {
            key: 'staff',
            header: 'Technician',
            render: (t) => t.assigned_staff?.full_name ?? 'Unassigned',
          },
          {
            key: 'priority',
            header: 'Priority',
            render: (t) => <Badge tone={statusToBadgeTone(t.priority)}>{formatStatusLabel(t.priority)}</Badge>,
          },
          { key: 'scheduled', header: 'Scheduled', render: (t) => formatDate(t.scheduled_date) },
          {
            key: 'cost',
            header: 'Est. Cost',
            render: (t) => <span className="tabular-nums">{formatCurrency(t.cost_estimate)}</span>,
          },
          {
            key: 'status',
            header: 'Status',
            render: (t) => <Badge tone={statusToBadgeTone(t.status)}>{formatStatusLabel(t.status)}</Badge>,
          },
          {
            key: 'actions',
            header: '',
            align: 'right',
            render: (t) =>
              canManage && t.status !== 'completed' ? (
                <Select
                  aria-label="Update status"
                  value={t.status}
                  onChange={async (e) => {
                    await updateMaintenanceStatus(t.id, e.target.value as MaintenanceStatus);
                    await queryClient.invalidateQueries({ queryKey: ['maintenance', activeHostelId] });
                    pushToast({ title: 'Maintenance task updated', tone: 'success' });
                  }}
                  options={[
                    { value: 'open', label: 'Open' },
                    { value: 'assigned', label: 'Assigned' },
                    { value: 'in_progress', label: 'In Progress' },
                    { value: 'completed', label: 'Completed' },
                    { value: 'cancelled', label: 'Cancelled' },
                  ]}
                  style={{ width: 140 }}
                />
              ) : null,
          },
        ]}
      />

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Schedule Maintenance Task"
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={!title.trim()}
              onClick={async () => {
                if (!activeHostelId) return;
                try {
                  await createMaintenanceTask({
                    hostel_id: activeHostelId,
                    room_id: roomId || null,
                    complaint_id: null,
                    assigned_staff_id: staffId || null,
                    title,
                    description,
                    priority,
                    status: staffId ? 'assigned' : 'open',
                    scheduled_date: scheduledDate || null,
                    cost_estimate: costEstimate,
                    actual_cost: 0,
                    created_by: user?.id ?? null,
                  });
                  await queryClient.invalidateQueries({ queryKey: ['maintenance', activeHostelId] });
                  setModalOpen(false);
                  setTitle('');
                  setDescription('');
                  pushToast({ title: 'Maintenance task created', tone: 'success' });
                } catch (err) {
                  pushToast({ title: 'Creation failed', description: sanitizeErrorMessage(err), tone: 'error' });
                }
              }}
            >
              Create Task
            </Button>
          </>
        }
      >
        <div className="stack-md">
          <Input label="Task Title" value={title} onChange={(e) => setTitle(e.target.value)} />
          <Textarea label="Details" value={description} onChange={(e) => setDescription(e.target.value)} />
          <div className="grid-2">
            <Select
              label="Room (optional)"
              value={roomId}
              onChange={(e) => setRoomId(e.target.value)}
              options={[
                { value: '', label: 'Common Area' },
                ...(roomsQuery.data ?? []).map((r) => ({ value: r.id, label: `Room ${r.room_number}` })),
              ]}
            />
            <Select
              label="Assign Staff"
              value={staffId}
              onChange={(e) => setStaffId(e.target.value)}
              options={[
                { value: '', label: 'Unassigned' },
                ...(staffQuery.data ?? []).map((s) => ({ value: s.id, label: s.full_name })),
              ]}
            />
          </div>
          <div className="grid-3">
            <Select
              label="Priority"
              value={priority}
              onChange={(e) => setPriority(e.target.value as ComplaintPriority)}
              options={[
                { value: 'low', label: 'Low' },
                { value: 'medium', label: 'Medium' },
                { value: 'high', label: 'High' },
                { value: 'urgent', label: 'Urgent' },
              ]}
            />
            <Input label="Scheduled Date" type="date" value={scheduledDate} onChange={(e) => setScheduledDate(e.target.value)} />
            <Input label="Cost Estimate" type="number" value={costEstimate} onChange={(e) => setCostEstimate(Number(e.target.value))} />
          </div>
        </div>
      </Modal>
    </div>
  );
}
