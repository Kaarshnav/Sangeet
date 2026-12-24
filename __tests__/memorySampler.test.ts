import { startMemorySampler } from '../src/spikes/memorySampler';

describe('startMemorySampler', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('tracks the peak across timer samples', async () => {
    const values = [10, 50, 30];
    const read = jest.fn(() => Promise.resolve(values.shift() ?? 0));
    const s = startMemorySampler(read, 5, 100);
    for (let i = 0; i < 3; i += 1) {
      await jest.advanceTimersByTimeAsync(100);
    }
    expect(s.stop()).toBe(50);
    expect(s.failures()).toBe(0);
  });

  it('counts failures and keeps going', async () => {
    const read = jest
      .fn<Promise<number>, []>()
      .mockRejectedValueOnce(new Error('x'))
      .mockResolvedValueOnce(NaN)
      .mockResolvedValue(7);
    const s = startMemorySampler(read, 1, 100);
    await jest.advanceTimersByTimeAsync(300);
    expect(s.stop()).toBe(7);
    expect(s.failures()).toBe(2);
  });

  it('stops sampling after stop()', async () => {
    const read = jest.fn(() => Promise.resolve(1));
    const s = startMemorySampler(read, 0, 100);
    s.stop();
    await jest.advanceTimersByTimeAsync(500);
    expect(read).not.toHaveBeenCalled();
  });
});
