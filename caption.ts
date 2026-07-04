/** Minimal in-memory job queue (spec §8).
 *  Keeps the Gateway responsive by running the slow render/post work off the
 *  event handler, one job at a time. Swap for BullMQ+Redis if volume grows. */

export class JobQueue<T> {
  private items: T[] = [];
  private running = false;

  constructor(private worker: (job: T) => Promise<void>) {}

  enqueue(job: T): void {
    this.items.push(job);
    void this.drain();
  }

  private async drain(): Promise<void> {
    if (this.running) return;
    this.running = true;
    try {
      while (this.items.length) {
        const job = this.items.shift()!;
        try {
          await this.worker(job);
        } catch (err) {
          console.error("[queue] job failed:", err);
        }
      }
    } finally {
      this.running = false;
    }
  }
}
