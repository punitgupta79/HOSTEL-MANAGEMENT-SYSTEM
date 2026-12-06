import { describe, expect, it } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { Button } from '@/components/ui/Button';

describe('UI Button Async Spinner & Double-Submit Lock', () => {
  it('shows aria-busy and prevents duplicate clicks while async handler is pending', async () => {
    let calls = 0;
    let resolvePending!: () => void;
    const handler = () =>
      new Promise<void>((resolve) => {
        calls += 1;
        resolvePending = resolve;
      });

    render(<Button onClick={handler}>Save Record</Button>);
    const btn = screen.getByRole('button', { name: /save record/i });

    fireEvent.click(btn);
    expect(btn).toBeDisabled();
    expect(btn).toHaveAttribute('aria-busy', 'true');

    // Second click while locked must not trigger handler
    fireEvent.click(btn);
    expect(calls).toBe(1);

    resolvePending();
    await waitFor(() => {
      expect(btn).not.toBeDisabled();
      expect(btn).not.toHaveAttribute('aria-busy', 'true');
    });
  });
});
