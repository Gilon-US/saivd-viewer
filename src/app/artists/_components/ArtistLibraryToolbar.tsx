"use client";

import {useEffect, useId, useRef, useState, type ComponentType, type ReactNode, type SVGProps} from "react";
import {
  CheckIcon,
  ChevronDownIcon,
  GalleryVerticalIcon,
  LayoutGridIcon,
  ListIcon,
} from "lucide-react";
import {cn} from "@/lib/utils";
import styles from "./library-toolbar.module.css";

export type LibraryDateFilter = "all" | "7d" | "30d" | "year";
export type LibrarySortOption = "newest" | "oldest" | "name-asc" | "name-desc";
export type LibraryViewMode = "list" | "compact" | "full";

type LucideIcon = ComponentType<SVGProps<SVGSVGElement> & {className?: string}>;

const VIEW_ICONS: Record<LibraryViewMode, LucideIcon> = {
  list: ListIcon,
  compact: LayoutGridIcon,
  full: GalleryVerticalIcon,
};

const VIEW_LABELS: Record<LibraryViewMode, "List" | "Compact" | "Full"> = {
  list: "List",
  compact: "Compact",
  full: "Full",
};

const VIEW_OPTIONS: ReadonlyArray<{mode: LibraryViewMode; label: "List" | "Compact" | "Full"}> = [
  {mode: "list", label: "List"},
  {mode: "compact", label: "Compact"},
  {mode: "full", label: "Full"},
];

const DATE_FILTER_OPTIONS: ReadonlyArray<{value: LibraryDateFilter; label: string}> = [
  {value: "all", label: "All time"},
  {value: "7d", label: "Last 7 days"},
  {value: "30d", label: "Last 30 days"},
  {value: "year", label: "This year"},
];

function LibraryViewToggle({
  viewMode,
  onViewModeChange,
}: {
  viewMode: LibraryViewMode;
  onViewModeChange: (mode: LibraryViewMode) => void;
}) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const buttonId = useId();
  const menuId = useId();
  const CurrentIcon = VIEW_ICONS[viewMode];
  const triggerLabel = `View: ${VIEW_LABELS[viewMode]}`;

  useEffect(() => {
    if (!open) return;

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setOpen(false);
      }
    };
    const onPointer = (e: MouseEvent) => {
      const root = wrapRef.current;
      if (!root) return;
      if (e.target instanceof Node && !root.contains(e.target)) {
        setOpen(false);
      }
    };

    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onPointer);
    };
  }, [open]);

  return (
    <div className={styles.field}>
      <span className={styles.fieldLabel}>View</span>
      <div className={styles.viewMenuWrap} ref={wrapRef}>
        <button
          type="button"
          id={buttonId}
          className={styles.viewMenuBtn}
          aria-label={triggerLabel}
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={menuId}
          title={`${VIEW_LABELS[viewMode]} view`}
          onClick={() => setOpen((prev) => !prev)}
        >
          <CurrentIcon className="h-4 w-4" aria-hidden="true" />
          <ChevronDownIcon className={styles.viewMenuChevron} aria-hidden="true" />
        </button>
        {open ? (
          <div
            id={menuId}
            className={styles.viewMenuPanel}
            role="listbox"
            aria-labelledby={buttonId}
            aria-label="View"
          >
            {VIEW_OPTIONS.map(({mode, label}) => {
              const Icon = VIEW_ICONS[mode];
              const selected = viewMode === mode;
              return (
                <button
                  key={mode}
                  type="button"
                  role="option"
                  className={cn(styles.viewMenuItem, selected && styles.viewMenuItemOn)}
                  aria-label={`View: ${label}`}
                  aria-selected={selected}
                  onClick={() => {
                    onViewModeChange(mode);
                    setOpen(false);
                  }}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  <span>{label}</span>
                  {selected ? (
                    <CheckIcon className={styles.viewMenuCheck} aria-hidden="true" />
                  ) : null}
                </button>
              );
            })}
          </div>
        ) : null}
      </div>
    </div>
  );
}

function LibraryFilterPanel({
  open,
  onOpenChange,
  dateFilter,
  onDateFilterChange,
  onClear,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  dateFilter: LibraryDateFilter;
  onDateFilterChange: (next: LibraryDateFilter) => void;
  onClear: () => void;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const buttonId = useId();
  const panelId = useId();
  const activeCount = dateFilter === "all" ? 0 : 1;
  const buttonLabel = activeCount > 0 ? `Filter (${activeCount})` : "Filter";

  useEffect(() => {
    if (!open) return;

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onOpenChange(false);
      }
    };
    const onPointer = (e: MouseEvent) => {
      const root = wrapRef.current;
      if (!root) return;
      if (e.target instanceof Node && !root.contains(e.target)) {
        onOpenChange(false);
      }
    };

    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onPointer);
    };
  }, [open, onOpenChange]);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    const mq = window.matchMedia("(max-width: 720px)");
    if (mq.matches) document.body.style.overflow = "hidden";
    const onChangeMq = () => {
      document.body.style.overflow = mq.matches && open ? "hidden" : prev;
    };
    mq.addEventListener("change", onChangeMq);
    return () => {
      document.body.style.overflow = prev;
      mq.removeEventListener("change", onChangeMq);
    };
  }, [open]);

  return (
    <div className={styles.field}>
      <span className={styles.fieldLabel}>Filter</span>
      <div className={styles.filterWrap} ref={wrapRef}>
        <button
          type="button"
          id={buttonId}
          className={styles.filterBtn}
          aria-label="Filter"
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => onOpenChange(!open)}
        >
          {buttonLabel}
        </button>
        {open ? (
          <>
            <button
              type="button"
              className={styles.filterBackdrop}
              aria-label="Close filters"
              onClick={() => onOpenChange(false)}
            />
            <div
              id={panelId}
              className={styles.filterPanel}
              role="dialog"
              aria-label="Library filters"
              aria-labelledby={buttonId}
            >
              <div className={styles.filterPanelHead}>
                <span className={styles.filterPanelTitle}>Filters</span>
                <button type="button" className={styles.filterClearDesk} onClick={onClear}>
                  Clear
                </button>
              </div>

              <div className={styles.filterPanelBody}>
                <fieldset className={styles.filterGroup}>
                  <legend className={styles.filterLegend}>Date</legend>
                  <div className={styles.filterOptions}>
                    {DATE_FILTER_OPTIONS.map((opt) => {
                      const id = `${panelId}-date-${opt.value}`;
                      return (
                        <label key={opt.value} className={styles.filterOption} htmlFor={id}>
                          <input
                            id={id}
                            type="radio"
                            name={`${panelId}-date`}
                            checked={dateFilter === opt.value}
                            onChange={() => onDateFilterChange(opt.value)}
                          />
                          <span>{opt.label}</span>
                        </label>
                      );
                    })}
                  </div>
                </fieldset>
              </div>

              <div className={styles.filterPanelFoot}>
                <button type="button" className={styles.filterFootClear} onClick={onClear}>
                  Clear
                </button>
                <button
                  type="button"
                  className={styles.filterDone}
                  onClick={() => onOpenChange(false)}
                >
                  Done
                </button>
              </div>
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
}

export function ArtistLibraryToolbar({
  sort,
  onSortChange,
  filterOpen,
  onFilterOpenChange,
  dateFilter,
  onDateFilterChange,
  onClearDateFilter,
  viewMode,
  onViewModeChange,
  leadingControl,
}: {
  sort: LibrarySortOption;
  onSortChange: (sort: LibrarySortOption) => void;
  filterOpen: boolean;
  onFilterOpenChange: (open: boolean) => void;
  dateFilter: LibraryDateFilter;
  onDateFilterChange: (next: LibraryDateFilter) => void;
  onClearDateFilter: () => void;
  viewMode: LibraryViewMode;
  onViewModeChange: (mode: LibraryViewMode) => void;
  leadingControl?: ReactNode;
}) {
  return (
    <div className={styles.toolbar} role="group" aria-label="Library filters">
      <div className={styles.toolbarLeft}>
        {leadingControl}
        <label className={styles.field}>
          <span className={styles.fieldLabel}>Sort</span>
          <select
            className={cn(styles.select, styles.selectDesktop)}
            value={sort}
            onChange={(e) => onSortChange(e.target.value as LibrarySortOption)}
            aria-label="Sort"
          >
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
            <option value="name-asc">Name A to Z</option>
            <option value="name-desc">Name Z to A</option>
          </select>
          <select
            className={cn(styles.select, styles.selectMobile)}
            value={sort}
            onChange={(e) => onSortChange(e.target.value as LibrarySortOption)}
            aria-label="Sort"
          >
            <option value="newest">Newest</option>
            <option value="oldest">Oldest</option>
            <option value="name-asc">A to Z</option>
            <option value="name-desc">Z to A</option>
          </select>
        </label>
        <LibraryFilterPanel
          open={filterOpen}
          onOpenChange={onFilterOpenChange}
          dateFilter={dateFilter}
          onDateFilterChange={onDateFilterChange}
          onClear={onClearDateFilter}
        />
        <LibraryViewToggle viewMode={viewMode} onViewModeChange={onViewModeChange} />
      </div>
    </div>
  );
}

export {styles as libraryToolbarStyles};
