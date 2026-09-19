export type Role = 'owner' | 'worker';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  role: Role;
  /** Set on worker profiles — the owner who registered them */
  ownerId?: string;
  createdAt?: unknown;
}

export type EntryStatus = 'open' | 'closed';

export interface TimeEntry {
  id: string;
  uid: string;
  ownerId: string;
  /** Local date of the shift, YYYY-MM-DD */
  date: string;
  /** Epoch milliseconds */
  clockIn: number;
  /** Epoch milliseconds, null while open */
  clockOut: number | null;
  hours: number;
  status: EntryStatus;
  edited: boolean;
  editCount: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface EditRecord {
  id: string;
  entryId: string;
  workerId: string;
  ownerId: string;
  date: string;
  previous: {
    date: string;
    clockIn: number;
    clockOut: number | null;
    hours: number;
  };
  editedAt?: unknown;
}