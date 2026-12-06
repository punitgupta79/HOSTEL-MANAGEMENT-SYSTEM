import React from 'react';
import { AlertCircle, Inbox } from 'lucide-react';

export function SkeletonBlock({ height = 20, width = '100%' }: { height?: number; width?: string | number }) {
  return <div className="skeleton" style={{ height, width }} aria-hidden="true" />;
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="card">
      <div className="empty-state">
        <Inbox size={28} color="var(--text-muted)" />
        <div>
          <strong>{title}</strong>
          {description ? <p className="field-hint">{description}</p> : null}
        </div>
        {action}
      </div>
    </div>
  );
}

export function ErrorAlert({ message }: { message: string }) {
  return (
    <div className="alert alert-danger" role="alert">
      <AlertCircle size={18} style={{ flexShrink: 0, marginTop: 1 }} />
      <span>{message}</span>
    </div>
  );
}
