import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertCircle,
  BedDouble,
  Building2,
  CreditCard,
  MessageSquareWarning,
  Users,
  Wrench,
} from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import {
  Badge,
  Card,
  DataTable,
  ErrorAlert,
  Input,
  KpiCard,
  SkeletonBlock,
  formatStatusLabel,
  statusToBadgeTone,
} from '@/components/ui';
import { useAuth } from '@/features/authentication/AuthContext';
import { getDashboardBundle } from '@/services/dashboardService';
import { formatCurrency, formatDate, formatDateTime, sanitizeErrorMessage, toISODate } from '@/utils/format';

const OCCUPANCY_COLORS = ['#0f5c6e', '#1b6e4a', '#9a6312'];

export default function DashboardPage() {
  const { activeHostelId } = useAuth();
  const now = new Date();
  const defaultStart = new Date(now.getFullYear(), now.getMonth() - 5, 1).toISOString().slice(0, 10);

  const [dateFrom, setDateFrom] = useState(defaultStart);
  const [dateTo, setDateTo] = useState(toISODate());

  const query = useQuery({
    queryKey: ['dashboard', activeHostelId, dateFrom, dateTo],
    queryFn: () => getDashboardBundle(activeHostelId!, dateFrom, dateTo),
    enabled: Boolean(activeHostelId),
  });

  const bundle = query.data;
  const m = bundle?.metrics;

  return (
    <div className="stack-lg">
      <PageHeader
        title="Operational Dashboard"
        subtitle="Live occupancy, revenue collection, overdue balances, and facility health."
        actions={
          <div className="row-wrap">
            <Input
              type="date"
              aria-label="Dashboard from date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              style={{ width: 150 }}
            />
            <Input
              type="date"
              aria-label="Dashboard to date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              style={{ width: 150 }}
            />
          </div>
        }
      />

      {!activeHostelId ? (
        <ErrorAlert message="Select or create a hostel organization in Hostels & Buildings to view live operations." />
      ) : null}

      {query.error ? <ErrorAlert message={sanitizeErrorMessage(query.error)} /> : null}

      {query.isLoading || !bundle || !m ? (
        <div className="kpi-grid">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="kpi-card">
              <SkeletonBlock height={14} width="60%" />
              <SkeletonBlock height={28} width="45%" />
            </div>
          ))}
        </div>
      ) : (
        <>
          <div className="kpi-grid">
            <KpiCard label="Active Residents" value={m.totalResidents} icon={<Users size={16} />} />
            <KpiCard
              label="Occupancy Rate"
              value={`${m.occupancyPercentage}%`}
              meta={`${m.occupiedBeds} occupied / ${m.availableBeds} available`}
              icon={<BedDouble size={16} />}
            />
            <KpiCard
              label="Infrastructure"
              value={`${m.totalRooms} Rooms`}
              meta={`${m.totalBuildings} buildings • ${m.totalBeds} beds`}
              icon={<Building2 size={16} />}
            />
            <KpiCard
              label="Period Revenue"
              value={formatCurrency(m.monthlyRevenue)}
              meta={`${dateFrom} to ${dateTo}`}
              icon={<CreditCard size={16} />}
            />
            <KpiCard
              label="Pending Dues"
              value={formatCurrency(m.pendingPayments)}
              meta={`${m.overdueInvoices} overdue invoices`}
              icon={<AlertCircle size={16} />}
            />
            <KpiCard
              label="Open Complaints"
              value={m.openComplaints}
              icon={<MessageSquareWarning size={16} />}
            />
            <KpiCard
              label="Maintenance Status"
              value={`${m.openMaintenanceTasks} Open`}
              meta={`${m.maintenanceRooms} rooms on hold`}
              icon={<Wrench size={16} />}
            />
          </div>

          <div className="grid-2">
            <Card title="Revenue vs Expenses" subtitle="Derived from verified payments and logged expenses">
              <div style={{ width: '100%', height: 260 }}>
                {bundle.revenueSeries.length === 0 ? (
                  <div className="empty-state">No transactions in selected date range.</div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={bundle.revenueSeries}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(16,32,39,0.08)" />
                      <XAxis dataKey="month" fontSize={12} />
                      <YAxis fontSize={12} />
                      <Tooltip />
                      <Bar dataKey="revenue" name="Revenue" fill="#0f5c6e" radius={[6, 6, 0, 0]} />
                      <Bar dataKey="expenses" name="Expenses" fill="#b5862e" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </Card>

            <Card title="Bed Occupancy Distribution" subtitle="Real-time bed state derived from active allocations">
              <div style={{ width: '100%', height: 260 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={bundle.occupancySeries}
                      dataKey="count"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={56}
                      outerRadius={88}
                      paddingAngle={3}
                    >
                      {bundle.occupancySeries.map((entry, idx) => (
                        <Cell key={entry.name} fill={OCCUPANCY_COLORS[idx % OCCUPANCY_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </Card>
          </div>

          <div className="grid-2">
            <Card title="Recent Transactions">
              <DataTable
                data={bundle.recentPayments}
                rowKey={(p) => p.id}
                emptyTitle="No recent transactions"
                columns={[
                  { key: 'num', header: 'Receipt', render: (p) => <strong>{p.payment_number}</strong> },
                  { key: 'res', header: 'Resident', render: (p) => p.resident?.full_name ?? '—' },
                  { key: 'amt', header: 'Amount', render: (p) => formatCurrency(p.amount) },
                  { key: 'date', header: 'Paid At', render: (p) => formatDateTime(p.paid_at) },
                ]}
              />
            </Card>

            <Card title="Upcoming Checkouts">
              <DataTable
                data={bundle.upcomingCheckouts}
                rowKey={(a) => a.id}
                emptyTitle="No scheduled checkouts"
                columns={[
                  { key: 'res', header: 'Resident', render: (a) => a.resident?.full_name ?? '—' },
                  {
                    key: 'bed',
                    header: 'Room / Bed',
                    render: (a) => `Room ${a.room?.room_number ?? '—'} • ${a.bed?.bed_code ?? '—'}`,
                  },
                  { key: 'date', header: 'Expected Out', render: (a) => formatDate(a.expected_checkout_date) },
                  {
                    key: 'status',
                    header: 'Status',
                    render: (a) => <Badge tone={statusToBadgeTone(a.status)}>{formatStatusLabel(a.status)}</Badge>,
                  },
                ]}
              />
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
