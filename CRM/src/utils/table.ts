export type SortDirection = 'asc' | 'desc';

export interface SortState {
  key: string;
  direction: SortDirection;
}

export type SortAccessors<T> = Record<string, (row: T) => unknown>;

const toComparable = (value: unknown): number | string | null => {
  if (value === null || value === undefined || value === '') return null;
  if (value instanceof Date) return value.getTime();
  if (typeof value === 'number') return Number.isNaN(value) ? null : value;
  if (typeof value === 'boolean') return value ? 1 : 0;
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
};

const compareValues = (left: unknown, right: unknown): number => {
  const a = toComparable(left);
  const b = toComparable(right);
  if (a === null && b === null) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  return String(a).localeCompare(String(b), 'fr', { sensitivity: 'base', numeric: true });
};

export const sortRows = <T>(
  rows: T[],
  sort: SortState | null | undefined,
  accessors: SortAccessors<T>
): T[] => {
  if (!sort) return rows;
  const accessor = accessors[sort.key];
  if (!accessor) return rows;
  const factor = sort.direction === 'desc' ? -1 : 1;
  return [...rows].sort((left, right) => compareValues(accessor(left), accessor(right)) * factor);
};

export const toggleSort = (
  current: SortState | null | undefined,
  key: string,
  defaultDirection: SortDirection = 'asc'
): SortState => {
  if (current && current.key === key) {
    return { key, direction: current.direction === 'asc' ? 'desc' : 'asc' };
  }
  return { key, direction: defaultDirection };
};

export const paginate = <T>(rows: T[], page: number, pageSize: number): T[] => {
  if (pageSize <= 0) return rows;
  const safePage = Math.max(1, page);
  return rows.slice((safePage - 1) * pageSize, safePage * pageSize);
};

export const getPageCount = (total: number, pageSize: number): number =>
  pageSize <= 0 ? 1 : Math.max(1, Math.ceil(total / pageSize));
