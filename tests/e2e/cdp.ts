/**
 * Zero-dependency Chrome DevTools helpers shared by the real-browser e2e suites
 * (Node 22+ built-in WebSocket + fetch; no Playwright/Puppeteer).
 */
import { createServer } from "node:net";

export const sleep = (ms: number): Promise<void> => new Promise((done) => setTimeout(done, ms));

export function pickPort(): Promise<number> {
  return new Promise((done, reject) => {
    const server = createServer();
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      const port = typeof address === "object" && address ? address.port : 0;
      server.close(() => done(port));
    });
  });
}

export class Cdp {
  private nextId = 1;
  private pending = new Map<number, { resolve: (value: any) => void; reject: (error: Error) => void }>();
  private ws: WebSocket;
  /** Runtime exceptions observed through Runtime.exceptionThrown (for the rich interaction suite). */
  exceptions: string[] = [];
  private listeners = new Map<string, Array<(params: any) => void>>();
  constructor(url: string) {
    this.ws = new WebSocket(url);
    this.ws.addEventListener("message", (event) => {
      const message = JSON.parse(String(event.data));
      if (typeof message.method === "string") {
        if (message.method === "Runtime.exceptionThrown") {
          const details = message.params?.exceptionDetails;
          this.exceptions.push(details?.exception?.description ?? details?.text ?? "unknown exception");
        }
        for (const listener of this.listeners.get(message.method) ?? []) listener(message.params);
      }
      if (typeof message.id !== "number") return;
      const waiter = this.pending.get(message.id);
      if (!waiter) return;
      this.pending.delete(message.id);
      if (message.error) waiter.reject(new Error(message.error.message ?? JSON.stringify(message.error)));
      else waiter.resolve(message.result);
    });
  }
  on(method: string, listener: (params: any) => void): void {
    const list = this.listeners.get(method) ?? [];
    list.push(listener);
    this.listeners.set(method, list);
  }
  async open(): Promise<void> {
    if (this.ws.readyState === WebSocket.OPEN) return;
    await new Promise<void>((done, reject) => {
      this.ws.addEventListener("open", () => done(), { once: true });
      this.ws.addEventListener("error", () => reject(new Error("CDP WebSocket 连接失败")), { once: true });
    });
  }
  send(method: string, params: Record<string, unknown> = {}): Promise<any> {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  async evaluate<T = unknown>(expression: string): Promise<T> {
    const response = await this.send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
    if (response.exceptionDetails) throw new Error(response.exceptionDetails.exception?.description ?? response.exceptionDetails.text);
    return response.result?.value as T;
  }
  /** Real trusted mouse input (generates pointer events, pointer capture and click/dblclick). */
  async mouse(type: "mouseMoved" | "mousePressed" | "mouseReleased", x: number, y: number, options: { button?: "left" | "right" | "middle"; buttons?: number; modifiers?: number; clickCount?: number } = {}): Promise<void> {
    await this.send("Input.dispatchMouseEvent", {
      type, x, y,
      button: options.button ?? (type === "mouseMoved" ? "none" : "left"),
      buttons: options.buttons ?? (type === "mousePressed" ? 1 : 0),
      modifiers: options.modifiers ?? 0,
      clickCount: options.clickCount ?? 1,
    });
  }
  async clickAt(x: number, y: number, options: { modifiers?: number; clickCount?: number } = {}): Promise<void> {
    await this.mouse("mouseMoved", x, y, { modifiers: options.modifiers });
    await this.mouse("mousePressed", x, y, { modifiers: options.modifiers, clickCount: options.clickCount });
    await this.mouse("mouseReleased", x, y, { modifiers: options.modifiers, clickCount: options.clickCount });
  }
  async drag(from: [number, number], to: [number, number], options: { steps?: number; modifiers?: number; during?: () => Promise<void> } = {}): Promise<void> {
    const steps = options.steps ?? 8;
    await this.mouse("mouseMoved", from[0], from[1]);
    await this.mouse("mousePressed", from[0], from[1], { modifiers: options.modifiers });
    for (let i = 1; i <= steps; i++) {
      const ratio = i / steps;
      await this.mouse("mouseMoved", from[0] + (to[0] - from[0]) * ratio, from[1] + (to[1] - from[1]) * ratio, { buttons: 1, modifiers: options.modifiers });
      if (options.during && i === steps - 1) await options.during();
      await sleep(16);
    }
    await this.mouse("mouseReleased", to[0], to[1], { modifiers: options.modifiers });
  }
  close(): void { this.ws.close(); }
}

export async function waitFor<T>(label: string, read: () => Promise<T>, ready: (value: T) => boolean, timeout = 20000): Promise<T> {
  const started = Date.now();
  let last: T | undefined;
  while (Date.now() - started < timeout) {
    try {
      last = await read();
      if (ready(last)) return last;
    } catch {
      /* page may be navigating */
    }
    await sleep(120);
  }
  throw new Error(`等待超时：${label}（最后值 ${JSON.stringify(last)}）`);
}
