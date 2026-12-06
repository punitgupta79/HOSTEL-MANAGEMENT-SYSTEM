import React from 'react';

export interface CardProps {
  title?: string;
  subtitle?: string;
  actions?: React.ReactNode;
  compact?: boolean;
  className?: string;
  children: React.ReactNode;
}

export function Card({ title, subtitle, actions, compact = false, className = '', children }: CardProps) {
  return (
    <section className={`card ${compact ? 'card-compact' : ''} ${className}`.trim()}>
      {title || actions ? (
        <header className="card-header">
          <div>
            {title ? <h2 className="card-title">{title}</h2> : null}
            {subtitle ? <p className="field-hint">{subtitle}</p> : null}
          </div>
          {actions ? <div className="row-wrap">{actions}</div> : null}
        </header>
      ) : null}
      {children}
    </section>
  );
}

export interface KpiCardProps {
  label: string;
  value: string | number;
  meta?: string;
  icon?: React.ReactNode;
}

export function KpiCard({ label, value, meta, icon }: KpiCardProps) {
  return (
    <div className="kpi-card">
      <div className="kpi-label">
        <span>{label}</span>
        {icon ? <span aria-hidden="true">{icon}</span> : null}
      </div>
      <div className="kpi-value">{value}</div>
      {meta ? <div className="kpi-meta">{meta}</div> : null}
    </div>
  );
}
