import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { Search, CornerDownLeft } from 'lucide-react';

export interface SearchSuggestion {
  id: string;
  label: string;
  description?: string;
  meta?: string;
  group?: string;
}

export interface SearchInputProps {
  value: string;
  onChange: (value: string) => void;
  /** Appelé après `debounceMs` sans saisie (utile pour les recherches côté serveur). */
  onDebouncedChange?: (value: string) => void;
  suggestions?: SearchSuggestion[];
  onSelect?: (suggestion: SearchSuggestion) => void;
  placeholder?: string;
  className?: string;
  inputClassName?: string;
  debounceMs?: number;
  maxSuggestions?: number;
  showIcon?: boolean;
  ariaLabel?: string;
  disabled?: boolean;
}

export const SearchInput: React.FC<SearchInputProps> = ({
  value,
  onChange,
  onDebouncedChange,
  suggestions = [],
  onSelect,
  placeholder,
  className = '',
  inputClassName = '',
  debounceMs = 300,
  maxSuggestions = 8,
  showIcon = true,
  ariaLabel,
  disabled = false
}) => {
  const listboxId = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const skipDebounceRef = useRef(true);
  const [text, setText] = useState(value);
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);

  useEffect(() => {
    setText(value);
  }, [value]);

  useEffect(() => {
    if (!onDebouncedChange) return;
    if (skipDebounceRef.current) {
      skipDebounceRef.current = false;
      return;
    }
    const timer = window.setTimeout(() => onDebouncedChange(text), debounceMs);
    return () => window.clearTimeout(timer);
  }, [text, debounceMs, onDebouncedChange]);

  const visible = open && suggestions.length > 0 ? suggestions.slice(0, maxSuggestions) : [];

  useEffect(() => {
    setActiveIndex(-1);
  }, [suggestions]);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [open]);

  const handleValueChange = useCallback(
    (next: string) => {
      setText(next);
      onChange(next);
      setOpen(true);
    },
    [onChange]
  );

  const selectSuggestion = useCallback(
    (suggestion: SearchSuggestion) => {
      setText(suggestion.label);
      onChange(suggestion.label);
      setOpen(false);
      setActiveIndex(-1);
      onSelect?.(suggestion);
    },
    [onChange, onSelect]
  );

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (!visible.length) return;
      setOpen(true);
      setActiveIndex((current) => (current + 1) % visible.length);
      return;
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (!visible.length) return;
      setOpen(true);
      setActiveIndex((current) => (current <= 0 ? visible.length - 1 : current - 1));
      return;
    }
    if (event.key === 'Enter') {
      if (open && activeIndex >= 0 && visible[activeIndex]) {
        event.preventDefault();
        selectSuggestion(visible[activeIndex]);
      } else {
        setOpen(false);
      }
      return;
    }
    if (event.key === 'Escape') {
      setOpen(false);
      setActiveIndex(-1);
    }
  };

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      {showIcon && (
        <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4 pointer-events-none z-10" />
      )}
      <input
        ref={inputRef}
        type="text"
        role="combobox"
        aria-expanded={visible.length > 0}
        aria-controls={listboxId}
        aria-autocomplete="list"
        aria-label={ariaLabel || placeholder}
        autoComplete="off"
        disabled={disabled}
        placeholder={placeholder}
        value={text}
        onChange={(event) => handleValueChange(event.target.value)}
        onFocus={() => setOpen(true)}
        onKeyDown={handleKeyDown}
        className={`w-full ${showIcon ? 'pl-10' : 'pl-3'} pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent ${inputClassName}`}
      />

      {visible.length > 0 && (
        <ul
          id={listboxId}
          role="listbox"
          aria-label={ariaLabel || placeholder}
          className="absolute left-0 right-0 top-full mt-1 z-40 max-h-64 overflow-y-auto rounded-lg border border-gray-200 bg-white py-1 shadow-lg"
        >
          {visible.map((suggestion, index) => (
            <li
              key={suggestion.id}
              id={`${listboxId}-option-${index}`}
              role="option"
              aria-selected={index === activeIndex}
              onMouseDown={(event) => {
                event.preventDefault();
                selectSuggestion(suggestion);
              }}
              onMouseEnter={() => setActiveIndex(index)}
              className={`flex cursor-pointer items-center justify-between gap-3 px-3 py-2 text-left ${
                index === activeIndex ? 'bg-primary-50' : 'bg-white'
              }`}
            >
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium text-secondary-900">
                  {suggestion.label}
                </span>
                {suggestion.description && (
                  <span className="block truncate text-xs text-secondary-500">
                    {suggestion.description}
                  </span>
                )}
              </span>
              {suggestion.meta && (
                <span className="shrink-0 rounded-full bg-gray-100 px-2 py-0.5 text-xs text-secondary-600">
                  {suggestion.meta}
                </span>
              )}
              {index === activeIndex && (
                <CornerDownLeft className="hidden h-3.5 w-3.5 shrink-0 text-secondary-400 sm:block" />
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
