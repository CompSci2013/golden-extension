/**
 * Automobile Panel Metadata
 *
 * Simple metadata for panels on the automobile discover page.
 * Uses explicit constants for panel configuration.
 *
 * Architecture: Simple exported constants for panel metadata.
 * The registry pattern was considered but rejected as it provides
 * no rendering benefit at 6-panel scale (reassess at 15 panels).
 */

/**
 * Panel metadata interface
 */
export interface PanelMetadata {
  /** Display title for the panel header */
  title: string;
  /** Whether panel starts collapsed (default: false) */
  defaultCollapsed: boolean;
  /** Default height in pixels when expanded */
  defaultHeight: number;
  /** Minimum height in pixels (for resize constraint) */
  minHeight: number;
  /** Whether to show the pop-out button (default: true) */
  showPopOut: boolean;
}

/**
 * Valid panel IDs for the automobile discover page.
 * Use this type for compile-time validation of panel IDs.
 */
export type AutomobilePanelId =
  | 'query-control'
  | 'manufacturer-model-picker'
  | 'statistics'
  | 'chart-body-class'
  | 'chart-year'
  | 'results-table';

/**
 * Panel metadata keyed by panel ID
 */
export const AUTOMOBILE_PANELS: Record<AutomobilePanelId, PanelMetadata> = {
  'query-control': {
    title: 'Query Control',
    defaultCollapsed: true,
    defaultHeight: 80,
    minHeight: 50,
    showPopOut: true
  },
  'manufacturer-model-picker': {
    title: 'Manufacturer-Model Picker',
    defaultCollapsed: true,
    defaultHeight: 300,
    minHeight: 100,
    showPopOut: true
  },
  'statistics': {
    title: 'Statistics',
    defaultCollapsed: false,
    defaultHeight: 300,
    minHeight: 150,
    showPopOut: true
  },
  'chart-body-class': {
    title: 'Vehicles by Body Class',
    defaultCollapsed: true,
    defaultHeight: 250,
    minHeight: 150,
    showPopOut: true
  },
  'chart-year': {
    title: 'Vehicles by Year',
    defaultCollapsed: true,
    defaultHeight: 250,
    minHeight: 150,
    showPopOut: true
  },
  'results-table': {
    title: 'Results Table',
    defaultCollapsed: false,
    defaultHeight: 400,
    minHeight: 200,
    showPopOut: true
  }
} as const;

/**
 * Default panel order
 * Panels appear in this order initially; user can reorder via drag-drop
 */
export const AUTOMOBILE_DEFAULT_PANEL_ORDER: readonly AutomobilePanelId[] = [
  'query-control',
  'manufacturer-model-picker',
  'statistics',
  'chart-body-class',
  'chart-year',
  'results-table'
] as const;

/**
 * Get panel metadata by ID
 * @param panelId - Panel ID (use AutomobilePanelId for type safety)
 * @returns Panel metadata or undefined if invalid ID
 */
export function getPanelMetadata(panelId: string): PanelMetadata | undefined {
  return AUTOMOBILE_PANELS[panelId as AutomobilePanelId];
}

/**
 * Type guard to check if a string is a valid AutomobilePanelId
 */
export function isValidPanelId(id: string): id is AutomobilePanelId {
  return id in AUTOMOBILE_PANELS;
}
