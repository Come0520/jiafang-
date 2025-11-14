type JobPayload = any;

type AddOpts = { delay?: number; removeOnComplete?: number; removeOnFail?: number };
type QueueLike = {
  add: (jobName: string, data: JobPayload, opts?: AddOpts) => Promise<void>;
};

type WorkerLike = {
  start: () => Promise<void>;
  stop: () => Promise<void>;
};

type MemoryJob = { name: string; data: JobPayload };

const memoryQueues: Record<string, { jobs: MemoryJob[]; processor?: (job: MemoryJob) => Promise<void>; started: boolean }> = {};

function getMemoryQueue(name: string) {
  if (!memoryQueues[name]) {
    memoryQueues[name] = { jobs: [], started: false };
  }
  return memoryQueues[name];
}

function createMemoryQueue(name: string): QueueLike {
  const q = getMemoryQueue(name);
  return {
    async add(jobName: string, data: JobPayload, opts?: AddOpts) {
      const exec = () => {
        const job: MemoryJob = { name: jobName, data };
        q.jobs.push(job);
        if (q.started && q.processor) {
          queueMicrotask(() => {
            q.processor!(job).catch(() => {});
          });
        }
      };
      const d = Math.max(0, opts?.delay ?? 0);
      if (d > 0) setTimeout(exec, d);
      else exec();
    },
  };
}

function getQueueDriver(): 'bullmq' | 'memory' {
  const d = (process.env.QUEUE_DRIVER || '').toLowerCase();
  if (d === 'bullmq') return 'bullmq';
  return 'memory';
}

export async function createQueue(name: string): Promise<QueueLike> {
  if (getQueueDriver() === 'bullmq') {
    try {
      const mod: any = await import('bullmq');
      const opts: any = process.env.REDIS_URL ? { connection: { url: process.env.REDIS_URL } } : {};
      const q: any = new mod.Queue(name, opts);
      return {
        async add(jobName: string, data: JobPayload, addOpts?: AddOpts) {
          const base = { removeOnComplete: addOpts?.removeOnComplete ?? 1000, removeOnFail: addOpts?.removeOnFail ?? 1000 };
          const full = addOpts?.delay ? { ...base, delay: addOpts.delay } : base;
          await q.add(jobName, data, full);
        },
      };
    } catch (_e) {
      return createMemoryQueue(name);
    }
  }
  return createMemoryQueue(name);
}

export async function createWorker(name: string, processor: (data: JobPayload) => Promise<void>): Promise<WorkerLike> {
  if (getQueueDriver() === 'bullmq') {
    try {
      const mod: any = await import('bullmq');
      const opts: any = process.env.REDIS_URL ? { connection: { url: process.env.REDIS_URL } } : {};
      const worker: any = new mod.Worker(
        name,
        async (job: any) => {
          await processor(job.data);
        },
        opts
      );
      return {
        async start() {
          // BullMQ workers start processing immediately
        },
        async stop() {
          await worker.close();
        },
      };
    } catch (_e) {
      const mq = getMemoryQueue(name);
      mq.processor = async (job: MemoryJob) => {
        await processor(job.data);
      };
      mq.started = true;
      return {
        async start() {
          mq.started = true;
        },
        async stop() {
          mq.started = false;
        },
      };
    }
  }
  const mq = getMemoryQueue(name);
  mq.processor = async (job: MemoryJob) => {
    await processor(job.data);
  };
  mq.started = true;
  return {
    async start() {
      mq.started = true;
    },
    async stop() {
      mq.started = false;
    },
  };
}