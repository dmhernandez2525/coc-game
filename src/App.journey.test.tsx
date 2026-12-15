import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';
import { loadAutoSave } from './hooks/useAutoSave';

beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
  // jsdom has no drawing surface. Keep all screens, input handlers, clocks,
  // persistence and game rules real.
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

function press(text: string) {
  fireEvent.click(screen.getByText(text, { exact: true }));
}

function trainTen() {
  press('Army');
  const train = screen.getByLabelText('Train Barbarian');
  for (let count = 0; count < 10; count++) fireEvent.click(train);
  fireEvent.click(screen.getByLabelText('Close panel'));
}

describe('village journeys', () => {
  it('keeps an earned star before leaving campaign, unlocks the next level and pays only once', () => {
    const first = render(<App />);
    press('Play');
    trainTen();
    press('Campaign');
    expect(screen.getByText('2. Goblin Forest').closest('button')?.disabled).toBe(true);
    press('1. Payback');
    expect(screen.getByText(/68% destruction and earned 1 star/)).toBeTruthy();
    const earned = loadAutoSave();
    expect(earned?.campaignProgress.totalStars).toBe(1);
    expect(earned?.resources.gold).toBe(1000);
    first.unmount();

    render(<App />);
    press('Campaign');
    expect(screen.getByText('2. Goblin Forest').closest('button')?.disabled).toBe(false);
    press('1. Payback');
    expect(screen.getByText(/already collected/)).toBeTruthy();
    expect(loadAutoSave()?.resources).toEqual(earned?.resources);
    press('Back to Village');
    press('Attack');
    press('Surrender');
    expect(screen.getByText('Return Home')).toBeTruthy();
    expect(loadAutoSave()?.statistics?.totalAttacks).toBe(1);
    press('Return Home');
    act(() => window.dispatchEvent(new Event('pagehide')));
    expect(loadAutoSave()?.statistics?.totalAttacks).toBe(1);
  });

  it('allows selecting a producing mine, gates upgrades and preserves the building on cancel', () => {
    render(<App />);
    press('Play');
    act(() => vi.advanceTimersByTime(2_000));
    const select = screen.getByLabelText('Select building');
    fireEvent.change(select, { target: { value: 'bld_2' } });
    expect(screen.getByText('Gold Mine')).toBeTruthy();
    press('Move');
    press('Cancel');
    fireEvent.change(select, { target: { value: 'bld_6' } });
    expect(screen.getByText('Requires Town Hall 2')).toBeTruthy();
    expect(screen.getByText('Upgrade').closest('button')?.disabled).toBe(true);
    act(() => window.dispatchEvent(new Event('pagehide')));
    expect(loadAutoSave()?.buildings.find(b => b.instanceId === 'bld_2')?.gridX).toBe(16);
  });
});
