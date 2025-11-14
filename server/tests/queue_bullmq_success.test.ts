import { jest } from '@jest/globals';

let addSpy: any;
let closeSpy: any;
let workerHandlerCapture: ((job: any) => void) | null;

jest.mock('bullmq', () => {
  class Queue {
    name: string;
    opts: any;
    constructor(name: string, opts?: any) {
      this.name = name;
      this.opts = opts;
    }
    add(...args: any[]) {
      return addSpy(...args);
    }
  }
  class Worker {
    constructor(_name: string, handler: any, _opts?: any) {
      workerHandlerCapture = handler;
    }
    close(...args: any[]) {
      return closeSpy(...args);
    }
  }
  return { Queue, Worker };
}, { virtual: true });

describe('queue adapter bullmq success path', () => {
  const OLD = { ...process.env };
  beforeEach(() => {
    jest.resetModules();
    process.env.QUEUE_DRIVER = 'bullmq';
    addSpy = jest.fn(async () => {});
    closeSpy = jest.fn(async () => {});
    workerHandlerCapture = null;
  });
  afterEach(() => {
    process.env = { ...OLD };
  });

  test('createQueue uses bullmq and passes removeOn* options', async () => {
    process.env.REDIS_URL = 'redis://localhost:6379';
    const { createQueue } = await import('../src/jobs/queue');
    const q = await createQueue('q-bm');
    await q.add('job1', { x: 1 }, { delay: 5 });
    expect(addSpy).toHaveBeenCalled();
    const [_jobName, _payload, opts] = addSpy.mock.calls[0];
    expect(opts.removeOnComplete).toBe(1000);
    expect(opts.removeOnFail).toBe(1000);
    expect(opts.delay).toBe(5);
  });

  test('createWorker uses bullmq Worker and closes on stop', async () => {
    const procSpy = jest.fn(async (_data: any) => {});
    const { createWorker } = await import('../src/jobs/queue');
    const worker = await createWorker('q-bm2', async (data) => {
      await procSpy(data);
    });
    await worker.start();
    // Simulate bullmq providing a job to the handler
    workerHandlerCapture?.({ data: { hello: 'w' } });
    await new Promise((r) => setTimeout(r, 0));
    expect(procSpy).toHaveBeenCalledWith({ hello: 'w' });
    await worker.stop();
    expect(closeSpy).toHaveBeenCalled();
  });
});