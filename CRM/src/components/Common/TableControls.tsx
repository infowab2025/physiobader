import React from 'react';
import { ArrowDown, ArrowUp, ChevronsUpDown } from 'lucide-react';
import type { SortDirection } from '../../utils/table';

export interface PaginationProps {
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  className?: string;
}

const buildPageWindow = (currentPage: number, totalPages: number): number[] => {
  const windowSize = 5;
  const start = Math.min(
    Math.max(1, currentPage - Math.floor(windowSize / 2)),
    Math.max(1, totalPages - windowSize + 1)
  );
  return Array.from({ length: Math.min(windowSize, totalPages) }, (_, index) => start + index);
};

export const Pagination: React.FC<PaginationProps> = ({
  currentPage,
  totalPages,
  onPageChange,
  className = ''
}) => {
  if (totalPages <= 1) return null;

  const pages = buildPageWindow(currentPage, totalPages);

  return (
    <div className={`bg-white px-4 py-3 flex items-center justify-between border-t border-gray-200 ${className}`}>
      <div className="flex-1 flex justify-between sm:hidden">
        <button
          type="button"
          onClick={() => onPageChange(Math.max(1, currentPage - 1))}
          disabled={currentPage === 1}
          className="relative inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50"
        >
          Précédent
        </button>
        <button
          type="button"
          onClick={() => onPageChange(Math.min(totalPages, currentPage + 1))}
          disabled={currentPage === totalPages}
          className="ml-3 relative inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50"
        >
          Suivant
        </button>
      </div>
      <div className="hidden sm:flex-1 sm:flex sm:items-center sm:justify-between">
        <div>
          <p className="text-sm text-gray-700">
            Page <span className="font-medium">{currentPage}</span> sur{' '}
            <span className="font-medium">{totalPages}</span>
          </p>
        </div>
        <div>
          <nav className="relative z-0 inline-flex rounded-md shadow-sm -space-x-px">
            <button
              type="button"
              onClick={() => onPageChange(Math.max(1, currentPage - 1))}
              disabled={currentPage === 1}
              className="relative inline-flex items-center px-3 py-2 border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50 disabled:opacity-50"
            >
              ‹
            </button>
            {pages.map((page) => (
              <button
                key={page}
                type="button"
                onClick={() => onPageChange(page)}
                className={`relative inline-flex items-center px-4 py-2 border text-sm font-medium ${
                  page === currentPage
                    ? 'z-10 bg-primary-50 border-primary-500 text-primary-600'
                    : 'bg-white border-gray-300 text-gray-500 hover:bg-gray-50'
                }`}
              >
                {page}
              </button>
            ))}
            <button
              type="button"
              onClick={() => onPageChange(Math.min(totalPages, currentPage + 1))}
              disabled={currentPage === totalPages}
              className="relative inline-flex items-center px-3 py-2 border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50 disabled:opacity-50"
            >
              ›
            </button>
          </nav>
        </div>
      </div>
    </div>
  );
};

export interface SortableThProps {
  label: string;
  sortKey?: string;
  active?: boolean;
  direction?: SortDirection;
  onSort?: (sortKey: string) => void;
  className?: string;
  align?: 'left' | 'right';
}

export const SortableTh: React.FC<SortableThProps> = ({
  label,
  sortKey,
  active = false,
  direction = 'asc',
  onSort,
  className = '',
  align = 'left'
}) => {
  const alignment = align === 'right' ? 'text-right' : 'text-left';
  const base = `px-6 py-3 ${alignment} text-xs font-medium text-gray-500 uppercase tracking-wider ${className}`;

  if (!sortKey || !onSort) {
    return <th className={base}>{label}</th>;
  }

  const ariaSort = active ? (direction === 'asc' ? 'ascending' : 'descending') : 'none';

  return (
    <th className={base} aria-sort={ariaSort}>
      <button
        type="button"
        onClick={() => onSort(sortKey)}
        className={`group inline-flex items-center gap-1 uppercase tracking-wider hover:text-secondary-700 ${
          active ? 'text-primary-600' : ''
        }`}
      >
        <span>{label}</span>
        {active ? (
          direction === 'asc' ? (
            <ArrowUp className="w-3.5 h-3.5" />
          ) : (
            <ArrowDown className="w-3.5 h-3.5" />
          )
        ) : (
          <ChevronsUpDown className="w-3.5 h-3.5 opacity-40 group-hover:opacity-100" />
        )}
      </button>
    </th>
  );
};
