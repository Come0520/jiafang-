import { createQueue, createWorker } from '../src/jobs/queue';

describe('queue delay branch', () => {
  beforeEach(() => {
    jest.resetModules();
    delete process.env.QUEUE_DRIVER; // ensure memory driver
  });

  test('adds job with delay and processes after delay', async () => {
    const processed: any[] = [];
    const worker = await createWorker('Q-Delay', async (data) => {
      processed.push(data);
    });
    await worker.start();

    const queue = await createQueue('Q-Delay');
    await queue.add('test', { a: 1 }, { delay: 20 });

    // Wait enough time for delayed job to process
    await new Promise((r) => setTimeout(r, 50));
    expect(processed.length).toBe(1);
    expect(processed[0]).toEqual({ a: 1 });

    await worker.stop();
  });
});