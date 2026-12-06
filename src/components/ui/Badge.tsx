import React from 'react';

export type BadgeTone = 'success' | 'warning' | 'danger' | 'info' | 'neutral';

export interface BadgeProps {
  tone?: BadgeTone;
  children: React.ReactNode;
  className?: string;
}

export function Badge({ tone = 'neutral', children, className = '' }: BadgeProps) {
  return <span className={`badge badge-${tone} ${className}`.trim()}>{children}</span>;
}

export function statusToBadgeTone(status: string): BadgeTone {
  switch (status) {
    case 'active':
    case 'available':
    case 'verified':
    case 'approved':
    case 'paid':
    case 'resolved':
    case 'closed':
    case 'completed':
    case 'present':
    case 'operational':
    case 'booking_confirmed':
    case 'confirmed':
    case 'checked_in':
      return 'success';
    case 'pending':
    case 'partially_occupied':
    case 'partially_paid':
    case 'in_progress':
    case 'assigned':
    case 'verification':
    case 'waitlisted':
    case 'reserved':
    case 'half_day':
    case 'maintenance':
      return 'warning';
    case 'overdue':
    case 'rejected':
    case 'cancelled':
    case 'failed':
    case 'urgent':
    case 'high':
    case 'absent':
    case 'suspended':
    case 'emergency':
      return 'danger';
    case 'occupied':
    case 'issued':
    case 'submitted':
    case 'important':
    case 'on_leave':
      return 'info';
    default:
      return 'neutral';
  }
}

export function formatStatusLabel(status: string): string {
  return status
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}
