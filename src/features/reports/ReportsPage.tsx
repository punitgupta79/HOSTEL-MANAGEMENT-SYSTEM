import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Download, FileSpreadsheet } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button, Card, DataTable, Input, Select, useToast } from '@/components/ui';
import { useAuth } from '@/features/authentication/AuthContext';
import {
  downloadCsvFile,
  downloadExcelFile,
  generateReportData,
  type ReportType,
} from '@/services/reportService';
import { sanitizeErrorMessage, toISODate } from '@/utils/format';

const REPORT_OPTIONS: { value: ReportType; label: string }[] = [
  { value: 'occupancy', label: 'Occupancy Report' },
  { value: 'available_beds', label: 'Available Bed Report' },
  { value: 'residents', label: 'Resident Report' },
  { value: 'admissions', label: 'Admission Report' },
  { value: 'checkin_checkout', label: 'Check-In / Check-Out Report' },
  { value: 'revenue', label: 'Revenue Report' },
  { value: 'payment_collection', label: 'Payment Collection Report' },
  { value: 'pending_dues', label: 'Pending Dues Report' },
  { value: 'expenses', label: 'Expense Report' },
  { value: 'complaints', label: 'Complaint Report' },
  { value: 'staff', label: 'Staff Report' },
];

export default function ReportsPage() {
  const { activeHostelId } = useAuth();
  const { pushToast } = useToast();

  const [reportType, setReportType] = useState<ReportType>('occupancy');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState(toISODate());

  const query = useQuery({
    queryKey: ['report', activeHostelId, reportType, dateFrom, dateTo],
    queryFn: () => generateReportData(activeHostelId!, reportType, dateFrom || undefined, dateTo || undefined),
    enabled: Boolean(activeHostelId),
  });

  const dataset = query.data;

  return (
    <div className="stack-lg">
      <PageHeader
        title="Reports & Data Export"
        subtitle="Generate operational and financial reports directly from verified database records and export to CSV or Excel."
        actions={
          dataset ? (
            <>
              <Button
                variant="secondary"
                leftIcon={<Download size={16} />}
                onClick={() => downloadCsvFile(`hostelos-${reportType}-${toISODate()}`, dataset.headers, dataset.rows)}
              >
                Export CSV
              </Button>
              <Button
                leftIcon={<FileSpreadsheet size={16} />}
                onClick={async () => {
                  try {
                    await downloadExcelFile(`hostelos-${reportType}-${toISODate()}`, dataset.headers, dataset.rows);
                    pushToast({ title: 'Excel report exported', tone: 'success' });
                  } catch (err) {
                    pushToast({ title: 'Export failed', description: sanitizeErrorMessage(err), tone: 'error' });
                  }
                }}
              >
                Export Excel (.xlsx)
              </Button>
            </>
          ) : null
        }
      />

      <Card>
        <div className="row-wrap">
          <Select
            label="Report Type"
            value={reportType}
            onChange={(e) => setReportType(e.target.value as ReportType)}
            options={REPORT_OPTIONS}
            style={{ width: 260 }}
          />
          <Input
            label="From Date (optional)"
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            style={{ width: 170 }}
          />
          <Input
            label="To Date"
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            style={{ width: 170 }}
          />
        </div>
      </Card>

      <DataTable
        isLoading={query.isLoading}
        error={query.error ? sanitizeErrorMessage(query.error) : null}
        data={dataset?.rows ?? []}
        rowKey={(row, idx) => `${idx}-${String(row[0] ?? '')}`}
        emptyTitle="No rows in this report"
        columns={(dataset?.headers ?? []).map((header, idx) => ({
          key: `col-${idx}`,
          header,
          render: (row: (string | number)[]) => String(row[idx] ?? '—'),
        }))}
      />
    </div>
  );
}
