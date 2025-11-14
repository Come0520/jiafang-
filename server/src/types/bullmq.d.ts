// Ambient module declaration for optional BullMQ usage.
// This allows TypeScript to resolve the module when it's not installed,
// while runtime guards fallback to in-memory queues.
declare module 'bullmq' {
  export class Queue<T = any> {
    constructor(name: string, opts?: any);
    add(name: string, data: T, opts?: any): Promise<any>;
  }

  export class Worker<T = any> {
    constructor(name: string, processor: (job: { data: T }) => Promise<void>, opts?: any);
    close(): Promise<void>;
  }
}