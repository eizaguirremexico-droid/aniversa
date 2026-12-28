export type Store = {
  get(k: string): Promise<string | null>;
  getdel(k: string): Promise<string | null>;
  del(...k: string[]): Promise<void>;
  set(k: string, v: string, o: { ttl: number; nx?: boolean; xx?: boolean }): Promise<boolean>;
  incr(k: string, ttl: number): Promise<number>;
};
export type Push = (token: string | null, msg: { title: string; body: string; wake?: boolean }) => Promise<void>;
export function createHandler(o: { store: Store; push: Push; wake?: (id: string, at: number | null) => unknown }): ((body: unknown, ip?: string) => Promise<[number, any]>) & { tick(id: string, at: number, now?: number): Promise<void> };
export function memoryStore(raw?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>): Store;
