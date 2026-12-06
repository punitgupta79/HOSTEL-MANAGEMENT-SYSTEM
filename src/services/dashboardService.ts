import { api } from '@/lib/api';
import type { DashboardMetrics, Payment, RoomAllocation } from '@/types/domain';

export interface DashboardBundle {
  metrics: DashboardMetrics;
  recentPayments: Payment[];
  upcomingCheckouts: RoomAllocation[];
  revenueSeries: { month: string; revenue: number; expenses: number }[];
  occupancySeries: { name: string; count: number }[];
}

export async function getDashboardBundle(
  hostelId: string,
  dateFrom: string,
  dateTo: string
): Promise<DashboardBundle> {
  return api.get<DashboardBundle>(
    `/api/dashboard?hostelId=${encodeURIComponent(hostelId)}&dateFrom=${encodeURIComponent(
      dateFrom
    )}&dateTo=${encodeURIComponent(dateTo)}`
  );
}
