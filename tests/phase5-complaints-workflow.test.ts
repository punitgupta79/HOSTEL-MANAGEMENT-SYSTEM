import { describe, expect, it } from 'vitest';
import { canTransitionComplaintStatus } from '@/services/operationsService';

describe('Phase 5: Complaint Workflow State Machine', () => {
  it('permits valid transitions and blocks invalid regressions', () => {
    expect(canTransitionComplaintStatus('submitted', 'assigned')).toBe(true);
    expect(canTransitionComplaintStatus('assigned', 'in_progress')).toBe(true);
    expect(canTransitionComplaintStatus('in_progress', 'resolved')).toBe(true);
    expect(canTransitionComplaintStatus('resolved', 'closed')).toBe(true);
    expect(canTransitionComplaintStatus('closed', 'in_progress')).toBe(false);
    expect(canTransitionComplaintStatus('closed', 'submitted')).toBe(false);
  });
});
