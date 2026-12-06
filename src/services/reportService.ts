import writeXlsxFile, { type SheetData } from 'write-excel-file/browser';
import { api } from '@/lib/api';
import { listRoomsWithOccupancy } from './hostelService';
import { listApplications, listResidents } from './residentService';
import { listExpenses, listInvoices, listPayments } from './financeService';
import { listComplaints, listStaff } from './operationsService';
import type { RoomAllocation } from '@/types/domain';

export type ReportType =
  | 'occupancy'
  | 'available_beds'
  | 'residents'
  | 'admissions'
  | 'checkin_checkout'
  | 'revenue'
  | 'payment_collection'
  | 'pending_dues'
  | 'expenses'
  | 'complaints'
  | 'staff';

export interface ReportDataset {
  title: string;
  headers: string[];
  rows: (string | number)[][];
}

export function serializeCsv(headers: string[], rows: (string | number)[][]): string {
  const escapeCell = (val: string | number) => {
    const str = String(val ?? '');
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  return [headers.map(escapeCell).join(','), ...rows.map((r) => r.map(escapeCell).join(','))].join('\n');
}

export function downloadCsvFile(filename: string, headers: string[], rows: (string | number)[][]): void {
  const csv = serializeCsv(headers, rows);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${filename}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export async function downloadExcelFile(
  filename: string,
  headers: string[],
  rows: (string | number)[][]
): Promise<void> {
  const sheetData: SheetData = [
    headers.map((h) => ({ value: h, fontWeight: 'bold' as const })),
    ...rows.map((row) =>
      row.map((cell) => ({
        value: cell,
      }))
    ),
  ];

  await writeXlsxFile(sheetData).toFile(`${filename}.xlsx`);
}

export async function generateReportData(
  hostelId: string,
  reportType: ReportType,
  dateFrom?: string,
  dateTo?: string
): Promise<ReportDataset> {
  switch (reportType) {
    case 'occupancy': {
      const rooms = await listRoomsWithOccupancy(hostelId);
      return {
        title: 'Occupancy Report',
        headers: ['Room', 'Building', 'Type', 'Capacity', 'Occupied', 'Available', 'Status'],
        rows: rooms.map((r) => [
          r.room_number,
          r.building?.name ?? '—',
          r.room_type,
          r.capacity,
          r.occupied_beds ?? 0,
          r.available_beds ?? 0,
          r.derived_status ?? 'available',
        ]),
      };
    }
    case 'available_beds': {
      const rooms = await listRoomsWithOccupancy(hostelId);
      const rows: (string | number)[][] = [];
      for (const room of rooms) {
        for (const bed of room.beds ?? []) {
          if (bed.derived_status === 'available') {
            rows.push([
              room.building?.name ?? '—',
              room.room_number,
              room.room_type,
              bed.bed_code,
              bed.monthly_rent_override ?? room.monthly_rent,
            ]);
          }
        }
      }
      return {
        title: 'Available Beds Report',
        headers: ['Building', 'Room', 'Type', 'Bed Code', 'Monthly Rent'],
        rows,
      };
    }
    case 'residents': {
      const residents = await listResidents(hostelId);
      return {
        title: 'Resident Directory Report',
        headers: ['Code', 'Full Name', 'Email', 'Phone', 'Room', 'Bed', 'Rent', 'Status'],
        rows: residents.map((r) => [
          r.resident_code,
          r.full_name,
          r.email,
          r.phone,
          r.active_allocation?.room?.room_number ?? 'Unassigned',
          r.active_allocation?.bed?.bed_code ?? '—',
          r.monthly_rent,
          r.status,
        ]),
      };
    }
    case 'admissions': {
      const apps = await listApplications(hostelId);
      return {
        title: 'Admissions Report',
        headers: ['Application #', 'Applicant', 'Phone', 'Room Type', 'Expected Move-In', 'Status'],
        rows: apps.map((a) => [
          a.application_number,
          a.applicant_name,
          a.phone,
          a.preferred_room_type ?? '—',
          a.expected_move_in_date,
          a.status,
        ]),
      };
    }
    case 'checkin_checkout': {
      const allocs = await api.get<RoomAllocation[]>(
        `/api/allocations?hostelId=${encodeURIComponent(hostelId)}`
      );
      return {
        title: 'Check-In / Check-Out Report',
        headers: ['Resident', 'Room', 'Bed', 'Check-In', 'Check-Out', 'Status'],
        rows: allocs.map((a) => [
          a.resident?.full_name ?? '—',
          a.room?.room_number ?? '—',
          a.bed?.bed_code ?? '—',
          a.start_date,
          a.end_date ?? 'Active',
          a.status,
        ]),
      };
    }
    case 'revenue':
    case 'payment_collection': {
      const payments = await listPayments(hostelId);
      const filtered = payments.filter((p) => {
        const d = p.paid_at.slice(0, 10);
        if (dateFrom && d < dateFrom) return false;
        if (dateTo && d > dateTo) return false;
        return true;
      });
      return {
        title: reportType === 'revenue' ? 'Revenue Report' : 'Payment Collection Report',
        headers: ['Receipt #', 'Resident', 'Invoice #', 'Method', 'Paid At', 'Amount', 'Status'],
        rows: filtered.map((p) => [
          p.payment_number,
          p.resident?.full_name ?? '—',
          p.invoice?.invoice_number ?? 'Advance',
          p.payment_method,
          p.paid_at.slice(0, 10),
          Number(p.amount),
          p.status,
        ]),
      };
    }
    case 'pending_dues': {
      const invoices = await listInvoices(hostelId);
      const dues = invoices.filter((i) => i.balance_due > 0 && i.status !== 'void');
      return {
        title: 'Pending Dues Report',
        headers: ['Invoice #', 'Resident', 'Due Date', 'Total', 'Paid', 'Balance Due', 'Status'],
        rows: dues.map((i) => [
          i.invoice_number,
          i.resident?.full_name ?? '—',
          i.due_date,
          Number(i.total_amount),
          Number(i.paid_amount),
          Number(i.balance_due),
          i.status,
        ]),
      };
    }
    case 'expenses': {
      const expenses = await listExpenses(hostelId);
      return {
        title: 'Expense Report',
        headers: ['Category', 'Description', 'Vendor', 'Date', 'Method', 'Amount'],
        rows: expenses.map((e) => [
          e.category,
          e.description,
          e.vendor_name ?? '—',
          e.expense_date,
          e.payment_method,
          Number(e.amount),
        ]),
      };
    }
    case 'complaints': {
      const complaints = await listComplaints(hostelId);
      return {
        title: 'Complaints Report',
        headers: ['Ticket #', 'Title', 'Category', 'Priority', 'Resident', 'Assigned Staff', 'Status'],
        rows: complaints.map((c) => [
          c.ticket_number,
          c.title,
          c.category,
          c.priority,
          c.resident?.full_name ?? '—',
          c.assigned_staff?.full_name ?? 'Unassigned',
          c.status,
        ]),
      };
    }
    case 'staff': {
      const staff = await listStaff(hostelId);
      return {
        title: 'Staff Report',
        headers: ['Staff Code', 'Full Name', 'Role', 'Designation', 'Phone', 'Shift', 'Status'],
        rows: staff.map((s) => [
          s.staff_code,
          s.full_name,
          s.role,
          s.designation,
          s.phone,
          s.shift_schedule ?? '—',
          s.is_active ? 'Active' : 'Inactive',
        ]),
      };
    }
  }
}
