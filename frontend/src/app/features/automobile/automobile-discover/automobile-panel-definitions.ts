/**
 * Automobile Panel Metadata
 *
 * Simple metadata for panels on the automobile discover page.
 * This replaces the complex PanelDefinition pattern with explicit data.
 *
 * Per Trial 004 design: Use simple exported constants for panel metadata.
 * The registry pattern is removed as it provides no rendering benefit at this scale.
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
 * Panel metadata keyed by panel ID
 */
export const AUTOMOBILE_PANELS: Record<string, PanelMetadata> = {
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
export const AUTOMOBILE_DEFAULT_PANEL_ORDER = [
  'query-control',
  'manufacturer-model-picker',
  'statistics',
  'chart-body-class',
  'chart-year',
  'results-table'
] as const;

/**
 * Get panel metadata by ID
 * @param panelId - Panel ID
 * @returns Panel metadata or undefined
 */
export function getPanelMetadata(panelId: string): PanelMetadata | undefined {
  return AUTOMOBILE_PANELS[panelId];
}
