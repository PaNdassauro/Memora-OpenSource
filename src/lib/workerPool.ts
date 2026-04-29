// Pool of Web Workers to process multiple files in parallel without blocking the UI
import type { WorkerInput, WorkerOutput } from './uploadWorker'

const POOL_SIZE = 3

interface PendingTask {
  input: WorkerInput
  resolve: (output: WorkerOutput) => void
  reject: (err: Error) => void
}

class WorkerPool {
  private idle: Worker[] = []
  private queue: PendingTask[] = []
  private taskMap = new Map<Worker, PendingTask>()

  constructor() {
    for (let i = 0; i < POOL_SIZE; i++) {
      const worker = new Worker(new URL('./uploadWorker.ts', import.meta.url), { type: 'module' })
      worker.onmessage = (e: MessageEvent<WorkerOutput>) => this.onDone(worker, e.data)
      worker.onerror = (e) => this.onError(worker, new Error(e.message))
      this.idle.push(worker)
    }
  }

  process(input: WorkerInput): Promise<WorkerOutput> {
    return new Promise((resolve, reject) => {
      const task: PendingTask = { input, resolve, reject }
      const worker = this.idle.pop()
      if (worker) {
        this.dispatch(worker, task)
      } else {
        this.queue.push(task)
      }
    })
  }

  private dispatch(worker: Worker, task: PendingTask) {
    this.taskMap.set(worker, task)
    worker.postMessage(task.input)
  }

  private onDone(worker: Worker, output: WorkerOutput) {
    const task = this.taskMap.get(worker)
    this.taskMap.delete(worker)
    task?.resolve(output)
    this.next(worker)
  }

  private onError(worker: Worker, err: Error) {
    const task = this.taskMap.get(worker)
    this.taskMap.delete(worker)
    task?.reject(err)
    this.next(worker)
  }

  private next(worker: Worker) {
    const task = this.queue.shift()
    if (task) {
      this.dispatch(worker, task)
    } else {
      this.idle.push(worker)
    }
  }
}

export const workerPool = new WorkerPool()
