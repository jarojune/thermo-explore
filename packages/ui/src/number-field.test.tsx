import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { NumberField } from './NumberField';

afterEach(cleanup);

function Harness({ onChange }: { onChange: (v: number) => void }) {
  const [v, setV] = useState(300);
  return (
    <NumberField
      label="Temperature in K"
      unit="K"
      min={30}
      max={1200}
      value={v}
      onChange={(x) => {
        onChange(x);
        setV(x);
      }}
    />
  );
}

describe('NumberField', () => {
  it('lets the whole value be deleted and retyped, applying it once it is in range', () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    const box = screen.getByRole('spinbutton', { name: 'Temperature in K' }) as HTMLInputElement;
    fireEvent.focus(box);
    fireEvent.change(box, { target: { value: '' } });
    expect(box.value).toBe('');
    fireEvent.change(box, { target: { value: '5' } });
    // Below the minimum: kept as typed, flagged, not applied.
    expect(box.value).toBe('5');
    expect(box.getAttribute('aria-invalid')).toBe('true');
    expect(screen.getByRole('status').textContent).toBe('Enter a value from 30 to 1200 K.');
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.change(box, { target: { value: '50' } });
    fireEvent.change(box, { target: { value: '500' } });
    expect(box.value).toBe('500');
    expect(onChange).toHaveBeenLastCalledWith(500);
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('clamps an out-of-range entry on Enter or blur, and drops an empty one', () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    const box = screen.getByRole('spinbutton') as HTMLInputElement;
    fireEvent.focus(box);
    fireEvent.change(box, { target: { value: '5000' } });
    fireEvent.keyDown(box, { key: 'Enter' });
    expect(onChange).toHaveBeenLastCalledWith(1200);
    expect(box.value).toBe('1200');
    fireEvent.change(box, { target: { value: '' } });
    fireEvent.blur(box);
    expect(box.value).toBe('1200');
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it('Escape restores the current value', () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    const box = screen.getByRole('spinbutton') as HTMLInputElement;
    fireEvent.focus(box);
    fireEvent.change(box, { target: { value: '7' } });
    fireEvent.keyDown(box, { key: 'Escape' });
    expect(box.value).toBe('300');
    fireEvent.blur(box);
    expect(onChange).not.toHaveBeenCalled();
  });
});
