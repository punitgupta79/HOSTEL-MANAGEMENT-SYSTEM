import { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { MessageSquare, Plus } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import {
  Badge,
  Button,
  Card,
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
import {
  addComplaintComment,
  createComplaint,
  listComplaintComments,
  listComplaints,
  listStaff,
  updateComplaintWorkflow,
} from '@/services/operationsService';
import { getPrivateSignedUrl, listResidents } from '@/services/residentService';
import { formatDateTime, sanitizeErrorMessage } from '@/utils/format';
import type { Complaint, ComplaintCategory, ComplaintPriority, ComplaintStatus } from '@/types/domain';

export default function ComplaintsPage() {
  const { activeHostelId, user, profile, roles, can } = useAuth();
  const { pushToast } = useToast();
  const queryClient = useQueryClient();

  const [statusFilter, setStatusFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [createOpen, setCreateOpen] = useState(false);
  const [selectedComplaint, setSelectedComplaint] = useState<Complaint | null>(null);

  // Create form state
  const [residentId, setResidentId] = useState('');
  const [category, setCategory] = useState<ComplaintCategory>('electricity');
  const [priority, setPriority] = useState<ComplaintPriority>('medium');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [files, setFiles] = useState<File[]>([]);

  // Manage complaint state
  const [nextStatus, setNextStatus] = useState<ComplaintStatus>('assigned');
  const [assignedStaffId, setAssignedStaffId] = useState('');
  const [resolutionNotes, setResolutionNotes] = useState('');
  const [commentBody, setCommentBody] = useState('');
  const [isInternalComment, setIsInternalComment] = useState(false);

  const canResolve = can('complaints:resolve');

  const complaintsQuery = useQuery({
    queryKey: ['complaints', activeHostelId],
    queryFn: () => listComplaints(activeHostelId!),
    enabled: Boolean(activeHostelId),
  });

  const residentsQuery = useQuery({
    queryKey: ['residents', activeHostelId],
    queryFn: () => listResidents(activeHostelId!),
    enabled: Boolean(activeHostelId),
  });

  const staffQuery = useQuery({
    queryKey: ['staff', activeHostelId],
    queryFn: () => listStaff(activeHostelId!),
    enabled: Boolean(activeHostelId),
  });

  const commentsQuery = useQuery({
    queryKey: ['complaint-comments', selectedComplaint?.id],
    queryFn: () => listComplaintComments(selectedComplaint!.id),
    enabled: Boolean(selectedComplaint),
  });

  const filtered = useMemo(() => {
    return (complaintsQuery.data ?? []).filter((c) => {
      if (statusFilter !== 'all' && c.status !== statusFilter) return false;
      if (categoryFilter !== 'all' && c.category !== categoryFilter) return false;
      return true;
    });
  }, [complaintsQuery.data, statusFilter, categoryFilter]);

  const openManage = (complaint: Complaint) => {
    setSelectedComplaint(complaint);
    setNextStatus(complaint.status);
    setAssignedStaffId(complaint.assigned_staff_id ?? '');
    setResolutionNotes(complaint.resolution_notes ?? '');
    setCommentBody('');
  };

  return (
    <div className="stack-lg">
      <PageHeader
        title="Complaints & Tickets"
        subtitle="Track resident complaints from submission through assignment, progress, resolution, and closure."
        actions={
          <Button
            leftIcon={<Plus size={16} />}
            disabled={!activeHostelId}
            onClick={() => {
              setResidentId(residentsQuery.data?.[0]?.id ?? '');
              setCreateOpen(true);
            }}
          >
            Log Complaint
          </Button>
        }
      />

      <div className="toolbar">
        <div className="toolbar-group">
          <Select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            options={[
              { value: 'all', label: 'All Statuses' },
              { value: 'submitted', label: 'Submitted' },
              { value: 'assigned', label: 'Assigned' },
              { value: 'in_progress', label: 'In Progress' },
              { value: 'resolved', label: 'Resolved' },
              { value: 'closed', label: 'Closed' },
            ]}
            style={{ width: 170 }}
          />
          <Select
            aria-label="Filter by category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            options={[
              { value: 'all', label: 'All Categories' },
              { value: 'electricity', label: 'Electricity' },
              { value: 'plumbing', label: 'Plumbing' },
              { value: 'cleaning', label: 'Cleaning' },
              { value: 'internet', label: 'Internet' },
              { value: 'furniture', label: 'Furniture' },
              { value: 'security', label: 'Security' },
              { value: 'other', label: 'Other' },
            ]}
            style={{ width: 170 }}
          />
        </div>
      </div>

      <DataTable<Complaint>
        data={filtered}
        rowKey={(c) => c.id}
        isLoading={complaintsQuery.isLoading}
        error={complaintsQuery.error ? sanitizeErrorMessage(complaintsQuery.error) : null}
        emptyTitle="No complaints found"
        columns={[
          {
            key: 'ticket',
            header: 'Ticket',
            render: (c) => (
              <div>
                <div style={{ fontWeight: 700 }}>{c.title}</div>
                <div className="field-hint">
                  {c.ticket_number} • {c.resident?.full_name ?? 'Resident'}
                  {c.room?.room_number ? ` • Room ${c.room.room_number}` : ''}
                </div>
              </div>
            ),
          },
          { key: 'cat', header: 'Category', render: (c) => formatStatusLabel(c.category) },
          {
            key: 'priority',
            header: 'Priority',
            render: (c) => (
              <Badge tone={statusToBadgeTone(c.priority)}>{formatStatusLabel(c.priority)}</Badge>
            ),
          },
          {
            key: 'assigned',
            header: 'Assigned Staff',
            render: (c) => c.assigned_staff?.full_name ?? 'Unassigned',
          },
          {
            key: 'status',
            header: 'Status',
            render: (c) => (
              <Badge tone={statusToBadgeTone(c.status)}>{formatStatusLabel(c.status)}</Badge>
            ),
          },
          {
            key: 'actions',
            header: '',
            align: 'right',
            render: (c) => (
              <Button size="sm" variant="secondary" leftIcon={<MessageSquare size={14} />} onClick={() => openManage(c)}>
                Manage
              </Button>
            ),
          },
        ]}
      />

      {/* Create Complaint Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Log Resident Complaint"
        footer={
          <>
            <Button variant="secondary" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={!residentId || !title.trim()}
              onClick={async () => {
                if (!activeHostelId) return;
                const res = (residentsQuery.data ?? []).find((r) => r.id === residentId);
                try {
                  await createComplaint({
                    hostel_id: activeHostelId,
                    resident_id: residentId,
                    room_id: res?.active_allocation?.room_id ?? null,
                    category,
                    priority,
                    title,
                    description,
                    files,
                  });
                  await queryClient.invalidateQueries({ queryKey: ['complaints', activeHostelId] });
                  setCreateOpen(false);
                  setTitle('');
                  setDescription('');
                  setFiles([]);
                  pushToast({ title: 'Complaint ticket created', tone: 'success' });
                } catch (err) {
                  pushToast({ title: 'Failed to create ticket', description: sanitizeErrorMessage(err), tone: 'error' });
                }
              }}
            >
              Submit Ticket
            </Button>
          </>
        }
      >
        <div className="stack-md">
          <Select
            label="Resident"
            value={residentId}
            onChange={(e) => setResidentId(e.target.value)}
            options={(residentsQuery.data ?? []).map((r) => ({
              value: r.id,
              label: `${r.full_name} (${r.resident_code})`,
            }))}
          />
          <div className="grid-2">
            <Select
              label="Category"
              value={category}
              onChange={(e) => setCategory(e.target.value as ComplaintCategory)}
              options={[
                { value: 'electricity', label: 'Electricity' },
                { value: 'plumbing', label: 'Plumbing' },
                { value: 'cleaning', label: 'Cleaning' },
                { value: 'internet', label: 'Internet' },
                { value: 'furniture', label: 'Furniture' },
                { value: 'security', label: 'Security' },
                { value: 'other', label: 'Other' },
              ]}
            />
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
          </div>
          <Input label="Issue Summary" value={title} onChange={(e) => setTitle(e.target.value)} />
          <Textarea label="Description" value={description} onChange={(e) => setDescription(e.target.value)} />
          <div className="field">
            <label className="field-label" htmlFor="cmp-files">
              Attach Photos (converted to WebP)
            </label>
            <input
              id="cmp-files"
              type="file"
              accept="image/*"
              multiple
              onChange={(e) => setFiles(Array.from(e.target.files ?? []))}
            />
          </div>
        </div>
      </Modal>

      {/* Manage Ticket Modal */}
      <Modal
        open={Boolean(selectedComplaint)}
        onClose={() => setSelectedComplaint(null)}
        title={selectedComplaint ? `${selectedComplaint.ticket_number} — ${selectedComplaint.title}` : 'Ticket'}
        size="lg"
      >
        {selectedComplaint ? (
          <div className="stack-md">
            <Card compact>
              <p>{selectedComplaint.description}</p>
              {selectedComplaint.image_paths.length > 0 ? (
                <div className="row-wrap" style={{ marginTop: 10 }}>
                  {selectedComplaint.image_paths.map((path, idx) => (
                    <Button
                      key={path}
                      size="sm"
                      variant="secondary"
                      onClick={async () => {
                        const url = await getPrivateSignedUrl('complaint-attachments', path);
                        window.open(url, '_blank', 'noopener,noreferrer');
                      }}
                    >
                      Attachment #{idx + 1}
                    </Button>
                  ))}
                </div>
              ) : null}
            </Card>

            {canResolve ? (
              <Card compact title="Workflow & Assignment">
                <div className="stack-md">
                  <div className="grid-2">
                    <Select
                      label="Status"
                      value={nextStatus}
                      onChange={(e) => setNextStatus(e.target.value as ComplaintStatus)}
                      options={[
                        { value: 'submitted', label: 'Submitted' },
                        { value: 'assigned', label: 'Assigned' },
                        { value: 'in_progress', label: 'In Progress' },
                        { value: 'resolved', label: 'Resolved' },
                        { value: 'closed', label: 'Closed' },
                      ]}
                    />
                    <Select
                      label="Assign Staff"
                      value={assignedStaffId}
                      onChange={(e) => setAssignedStaffId(e.target.value)}
                      options={[
                        { value: '', label: 'Unassigned' },
                        ...(staffQuery.data ?? []).map((s) => ({
                          value: s.id,
                          label: `${s.full_name} (${s.designation})`,
                        })),
                      ]}
                    />
                  </div>
                  <Textarea
                    label="Resolution Notes"
                    value={resolutionNotes}
                    onChange={(e) => setResolutionNotes(e.target.value)}
                  />
                  <div>
                    <Button
                      onClick={async () => {
                        try {
                          await updateComplaintWorkflow({
                            complaint: selectedComplaint,
                            nextStatus,
                            assignedStaffId: assignedStaffId || null,
                            resolutionNotes,
                          });
                          await queryClient.invalidateQueries({ queryKey: ['complaints', activeHostelId] });
                          setSelectedComplaint(null);
                          pushToast({ title: 'Complaint status updated', tone: 'success' });
                        } catch (err) {
                          pushToast({ title: 'Update failed', description: sanitizeErrorMessage(err), tone: 'error' });
                        }
                      }}
                    >
                      Update Ticket
                    </Button>
                  </div>
                </div>
              </Card>
            ) : null}

            <Card compact title="Comments & Activity">
              <div className="stack-sm">
                {(commentsQuery.data ?? []).map((cm) => (
                  <div key={cm.id} className="card-inner-box">
                    <div className="row-between">
                      <strong>
                        {cm.author_name} {cm.is_internal ? '(Internal)' : ''}
                      </strong>
                      <span className="field-hint">{formatDateTime(cm.created_at)}</span>
                    </div>
                    <p style={{ marginTop: 4 }}>{cm.body}</p>
                  </div>
                ))}

                <div className="row-wrap" style={{ marginTop: 8 }}>
                  <div style={{ flex: 1, minWidth: 220 }}>
                    <Input
                      placeholder="Add update comment..."
                      value={commentBody}
                      onChange={(e) => setCommentBody(e.target.value)}
                    />
                  </div>
                  <label className="row-wrap" style={{ fontSize: '0.8125rem' }}>
                    <input
                      type="checkbox"
                      checked={isInternalComment}
                      onChange={(e) => setIsInternalComment(e.target.checked)}
                    />
                    Internal note
                  </label>
                  <Button
                    disabled={!commentBody.trim()}
                    onClick={async () => {
                      if (!user) return;
                      try {
                        await addComplaintComment({
                          complaint_id: selectedComplaint.id,
                          author_id: user.id,
                          author_name: profile?.full_name ?? 'Staff',
                          author_role: roles[0] ?? 'warden',
                          body: commentBody,
                          is_internal: isInternalComment,
                        });
                        setCommentBody('');
                        await queryClient.invalidateQueries({
                          queryKey: ['complaint-comments', selectedComplaint.id],
                        });
                      } catch (err) {
                        pushToast({ title: 'Comment failed', description: sanitizeErrorMessage(err), tone: 'error' });
                      }
                    }}
                  >
                    Post
                  </Button>
                </div>
              </div>
            </Card>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
