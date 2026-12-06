import { httpsCallable } from 'firebase/functions';
import { functions } from './firebase';

/** Calls a Cloud Function and turns Firebase errors into readable messages. */
export async function callFn<T = unknown>(name: string, data: Record<string, unknown> = {}): Promise<T> {
  try {
    const res = await httpsCallable(functions, name, { timeout: 120_000 })(data);
    return res.data as T;
  } catch (e: any) {
    const code: string = e?.code ?? '';
    const msg: string = e?.message ?? '';
    if (code.endsWith('unavailable') || code.endsWith('deadline-exceeded')) {
      throw new Error('The server is busy. Please try again in a moment.');
    }
    if (code.endsWith('not-found') && /function/i.test(msg)) {
      throw new Error(`Server function "${name}" isn't deployed yet.`);
    }
    if (code.endsWith('internal') && (!msg || msg === 'internal')) {
      throw new Error('Something went wrong on the server. It has been logged.');
    }
    throw new Error(msg || 'Request failed.');
  }
}

export interface BulkResult {
  ok: string[];
  failed: { id: string; reason: string }[];
}
