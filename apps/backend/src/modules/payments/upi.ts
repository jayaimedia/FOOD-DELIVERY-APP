// The UPI ID that handover QR codes pay into. Kept in a file beside the database.
import { readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

export type Upi = { upiId: string; payeeName: string };

const file = () => resolve(join(dirname((process.env.DATABASE_URL || 'file:./dev.db').replace(/^file:/, '').split('?')[0]), 'payment.json'));

export function readUpi(): Upi | null {
  try {
    const saved = JSON.parse(readFileSync(file(), 'utf8'));
    return saved.upiId ? saved : null;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null;
    throw error;
  }
}

export function writeUpi(upi: Upi) {
  writeFileSync(`${file()}.tmp`, JSON.stringify(upi), { mode: 0o600 });
  renameSync(`${file()}.tmp`, file());
}
