import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  EventEmitter,
  Input,
  OnDestroy,
  OnInit,
  Output,
  ViewChild
} from '@angular/core';
import { Subject } from 'rxjs';
import { filter, takeUntil } from 'rxjs/operators';
import { environment } from '../../../environments/environment';
import { DomainConfig } from '../../models/domain-config.interface';
import {
  FilterDefinition,
  FilterOption,
  RangeConfig
} from '../../models/filter-definition.interface';
import { ApiService } from '../../services/api.service';
import { FilterOptionsService } from '../../services/filter-options.service';
import { UrlStateService } from '../../services/url-state.service';
import { PopOutContextService } from '../../services/popout-context.service';
import { PopOutMessageType } from '../../models/popout.interface';
import { DomainConfigRegistry } from '../../services/domain-config-registry.service';
import { InputNumberModule } from 'primeng/inputnumber';
import { CheckboxModule } from 'primeng/checkbox';
import { ProgressSpinnerModule } from 'primeng/progressspinner';
import { InputTextModule } from 'primeng/inputtext';
import { SharedModule } from 'primeng/api';
import { DialogModule } from 'primeng/dialog';
import { TooltipModule } from 'primeng/tooltip';
import { ChipModule } from 'primeng/chip';

import { ButtonModule } from 'primeng/button';
import { FormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { Dropdown, DropdownModule } from 'primeng/dropdown';

/**
 * Active filter representation
 *
 * Represents a currently active filter with its definition, selected values, and URL representation.
 * Used internally to track filters in the QueryControlComponent.
 *
 * @interface ActiveFilter
 *
 * @property {FilterDefinition} definition - The filter definition containing metadata like field, label, and type
 *
 * @property {(string|number)[]} values - Array of selected values for this filter.
 *           Examples: ["Toyota", "Honda"] for multiselect or [1990, 2020] for range
 *
 * @property {string} urlValue - Serialized string representation for URL parameters.
 *           Examples: "Toyota,Honda" (comma-separated) or "1990-2020" (range format)
 */
interface ActiveFilter {
  /**
   * The filter definition containing metadata like field, label, and type
   */
  definition: FilterDefinition;

  /**
   * Array of selected values for this filter (e.g., ["Toyota", "Honda"] or [1990, 2020])
   */
  values: (string | number)[];

  /**
   * Serialized string representation for URL parameters (e.g., "Toyota,Honda" or "1990-2020")
   */
  urlValue: string;
}

/**
 * Query Control Component
 *
 * Provides a manual filter management interface allowing users to:
 * - Select filterable fields from a dropdown
 * - Add filters via modal dialogs (multiselect or range)
 * - View active filters as chips
 * - Edit or remove existing filters
 * - Sync all state with URL parameters
 *
 * This component is DOMAIN-AGNOSTIC and works with any domain configuration.
 * All filter definitions come from DomainConfig.filters.
 *
 * Architecture:
 * - PrimeNG-First: Uses PrimeNG Dialog, Dropdown, Checkbox directly
 * - URL-First: All state changes via UrlStateService
 * - OnPush: Requires manual change detection via ChangeDetectorRef
 *
 * @example
 * ```html
 * <app-query-control [domainConfig]="domainConfig"></app-query-control>
 * ```
 */
@Component({
    selector: 'app-query-control',
    templateUrl: './query-control.component.html',
    styleUrls: ['./query-control.component.scss'],
    changeDetection: ChangeDetectionStrategy.OnPush,
    standalone: true,
    imports: [CommonModule, DropdownModule, FormsModule, ButtonModule, ChipModule, TooltipModule, DialogModule, SharedModule, InputTextModule, ProgressSpinnerModule, CheckboxModule, InputNumberModule]
})
export class QueryControlComponent<TFilters = any, TData = any, TStatistics = any>
  implements OnInit, OnDestroy {

  private readonly destroy$ = new Subject<void>();

  constructor(
    private readonly cdr: ChangeDetectorRef,
    private readonly apiService: ApiService,
    private readonly filterOptionsService: FilterOptionsService,
    private readonly urlState: UrlStateService,
    private readonly popOutContext: PopOutContextService,
    private readonly domainRegistry: DomainConfigRegistry
  ) {}

  // ============================================================================
  // Configuration
  // ============================================================================

  readonly environment = environment;

  @Input({ required: true }) domainConfig!: DomainConfig<TFilters, TData, TStatistics>;

  @Output() urlParamsChange = new EventEmitter<{ [key: string]: any }>();
  @Output() clearAllFilters = new EventEmitter<void>();

  @ViewChild('searchInput') searchInput: any;
  @ViewChild('filterFieldDropdown') filterFieldDropdown!: Dropdown;

  // ==================== Dropdown State ====================

  filterFieldOptions: { label: string; value: FilterDefinition }[] = [];
  selectedField: FilterDefinition | null = null;
  isHighlightFilter = false;

  /**
   * Tracks the field that was pending selection when dropdown opens.
   * Used to detect same-field reselection which doesn't trigger onChange.
   * BUG-004 Fix: PrimeNG doesn't fire onChange when selecting the same value.
   */
  private pendingFieldSelection: FilterDefinition | null = null;

  // ==================== Active Filters ====================

  activeFilters: ActiveFilter[] = [];
  activeHighlights: ActiveFilter[] = [];
  currentFilterDef: FilterDefinition | null = null;

  // ==================== Multiselect Dialog State ====================

  showMultiselectDialog = false;
  multiselectDialogTitle = '';
  multiselectDialogSubtitle = '';
  loadingOptions = false;
  optionsError: string | null = null;
  allOptions: FilterOption[] = [];
  filteredOptions: FilterOption[] = [];
  selectedOptions: (string | number)[] = [];
  searchQuery = '';

  /**
   * Keyboard navigation state for multiselect listbox
   * Tracks the currently focused option index (separate from selection)
   * WAI-ARIA: In multiselect, focus and selection are decoupled
   */
  focusedOptionIndex = -1;

  // ==================== Range Dialog State ====================

  showRangeDialog = false;
  rangeMin: number | null = null;
  rangeMax: number | null = null;
  availableRange: { min: number; max: number } = { min: 0, max: Number.MAX_SAFE_INTEGER };
  currentRangeConfig: RangeConfig | null = null;

  ngOnInit(): void {
    // If domainConfig not provided via @Input (e.g., in popout), get from registry
    if (!this.domainConfig) {
      this.domainConfig = this.domainRegistry.getActive();
    }

    // Initialize filter field options from domain config
    // Only include queryControlFilters, NOT highlightFilters
    // (highlightFilters are for highlighting data, not for main filter selection)
    this.filterFieldOptions = this.domainConfig.queryControlFilters
      .map(f => ({ label: f.label, value: f }));

    // Check if running in pop-out window
    if (this.popOutContext.isInPopOut()) {
      // In pop-out window: Subscribe to STATE_UPDATE messages from main window
      // These arrive via BroadcastChannel (not @Input bindings, which don't work across zones)
      this.popOutContext
        .getMessages$()
        .pipe(
          filter(msg => msg.type === PopOutMessageType.STATE_UPDATE),
          takeUntil(this.destroy$)
        )
        .subscribe((message: any) => {
          if (message.payload) {
            // Sync filter options cache from main window (URL-First compliance)
            if (message.payload.filterOptionsCache) {
              this.filterOptionsService.syncFromExternal(message.payload.filterOptionsCache);
            }

            // Extract filters from the state object and render them
            if (message.payload.state) {
              this.syncFiltersFromPopoutState(message.payload.state);
            }
            this.cdr.markForCheck();
          }
        });
    } else {
      // In main window: Sync from URL state on init and on changes
      this.urlState.params$.pipe(takeUntil(this.destroy$)).subscribe(params => {
        this.syncFiltersFromUrl(params);
        this.cdr.markForCheck();
      });
    }
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
  
  /**
   * Reset dropdown to its placeholder state.
   *
   * BUG-004 Fix: PrimeNG Select maintains internal state that doesn't reset
   * when just setting ngModel to null. We must call clear() on the component
   * to ensure both the visual display and internal state are reset.
   * This allows the same option to be selected again and trigger onChange.
   */
  private resetFilterDropdown(): void {
    this.selectedField = null;
    // BUG-004 Fix: Call clear() to reset PrimeNG's internal selection state
    // This ensures clicking the same option will trigger onChange next time
    // PrimeNG 14 clear() requires an Event argument
    if (this.filterFieldDropdown) {
      this.filterFieldDropdown.clear(new Event('clear'));
    }
    this.cdr.markForCheck();
  }

  /**
   * Handle dropdown keydown events for keyboard navigation
   *
   * Intercepts spacebar to select the highlighted option in filtered dropdown.
   * Reference: PrimeNG Issue #17779 - spacebar doesn't select when filter is active
   *
   * When [filter]="true" is set, the filter input captures spacebar events,
   * preventing selection. This handler detects spacebar and manually triggers selection
   * if an option is currently highlighted.
   *
   * Bug #15 Fix: When the dropdown filter is active, the visible list is filtered.
   * We cannot use index-based lookup on filterFieldOptions[] because the index
   * in the filtered DOM list doesn't match the index in the unfiltered array.
   * Instead, we extract the label from the highlighted element and find the
   * matching option by label.
   *
   * BUG-001 Fix: When Enter is pressed and no option is explicitly highlighted,
   * but there's exactly one visible option after filtering, select that option.
   * This allows users to type a filter and press Enter without needing ArrowDown.
   */
  onDropdownKeydown(event: KeyboardEvent): void {
    // Handle spacebar or Enter for selection
    if (event.key !== ' ' && event.key !== 'Enter') {
      return;
    }

    // When spacebar or Enter is pressed on a focused option (not in filter input),
    // we need to manually trigger the selection since PrimeNG's filter input
    // will capture the spacebar for typing

    // Check if there's a currently highlighted/focused option in the select
    // PrimeNG 21 uses 'p-focus' CSS class for highlighted options in the overlay
    const highlightedOption = document.querySelector('.p-select-overlay .p-select-option.p-focus');

    let optionToSelect: HTMLElement | null = highlightedOption as HTMLElement;

    // BUG-001 Fix: If no option is highlighted but Enter is pressed,
    // check if there's exactly one visible option and select it
    if (!optionToSelect && event.key === 'Enter') {
      const visibleOptions = document.querySelectorAll('.p-select-overlay .p-select-option:not([style*="display: none"])');
      if (visibleOptions.length === 1) {
        optionToSelect = visibleOptions[0] as HTMLElement;
      }
    }

    if (optionToSelect) {
      // Prevent the key from being processed elsewhere
      event.preventDefault();
      event.stopPropagation();

      // Bug #15 Fix: Get the label text from the highlighted element and find
      // the matching option by label, not by index. This works correctly even
      // when the dropdown list is filtered.
      const optionLabel = optionToSelect.textContent?.trim();

      if (optionLabel) {
        // Find the option with matching label
        const matchingOption = this.filterFieldOptions.find(
          opt => opt.label === optionLabel
        );

        if (matchingOption) {
          // Create a synthetic onChange event with the correct value
          const syntheticEvent = {
            value: matchingOption.value,
            originalEvent: event
          };
          this.onFieldSelected(syntheticEvent);
        }
      }
    }
  }

  /**
   * Handle field selection from dropdown
   *
   * PrimeNG's onChange event fires on:
   * 1. Mouse clicks on an option
   * 2. Arrow key navigation (keyboard up/down)
   * 3. Enter/Space on an option
   *
   * We only want to open dialogs for #1 and #3, not #2.
   * Solution: Check the originalEvent to detect arrow key navigation.
   *
   * Reference: PrimeNG GitHub Issue #5335, #11703
   * The onChange event includes originalEvent which is the browser's keyboard/mouse event.
   * Arrow key navigation triggers onChange but the originalEvent.key will be 'ArrowUp' or 'ArrowDown'.
   */
  onFieldSelected(event: any): void {
    const filterDef: FilterDefinition = event.value;

    // If no filterDef, skip
    if (!filterDef) {
      return;
    }

    // Check if this onChange was triggered by arrow key navigation
    // The event.originalEvent contains the browser event that triggered the change
    if (event.originalEvent && event.originalEvent instanceof KeyboardEvent) {
      const key = event.originalEvent.key;

      // If it was an arrow key, this is just navigation - don't open dialog
      // Users are just browsing the dropdown, not making a selection
      if (['ArrowUp', 'ArrowDown'].includes(key)) {
        // BUG-004 Fix: Track the pending selection for onDropdownHide
        this.pendingFieldSelection = filterDef;
        return;
      }
    }

    // Clear pending selection since onChange fired for actual selection
    this.pendingFieldSelection = null;

    // This was a click, Enter, or Space - open the dialog
    this.openFilterDialog(filterDef);
  }

  /**
   * Handle dropdown panel hide event
   *
   * BUG-004 Fix: When dropdown closes without triggering onChange (e.g., clicking
   * away or pressing Escape), clear the pending selection state.
   */
  onDropdownHide(): void {
    // Clear pending selection when dropdown closes
    this.pendingFieldSelection = null;
  }

  /**
   * Open the appropriate dialog for a filter definition
   * Extracted into separate method for reuse from keyboard and mouse handlers
   */
  private openFilterDialog(filterDef: FilterDefinition): void {
    // Close any currently open dialogs before opening a new one
    // This prevents multiple dialogs from being open simultaneously
    this.showMultiselectDialog = false;
    this.showRangeDialog = false;

    this.currentFilterDef = filterDef;

    // Determine if this is a highlight filter by checking if urlParams starts with 'h_'
    this.isHighlightFilter = this.isHighlightFilterDef(filterDef);

    if (filterDef.type === 'multiselect') {
      this.openMultiselectDialog(filterDef);
    } else if (filterDef.type === 'range') {
      this.openRangeDialog(filterDef);
    }

    // Reset dropdown selection
    this.selectedField = null;
    this.cdr.markForCheck();
  }

  /**
   * Check if a filter definition is a highlight filter
   */
  private isHighlightFilterDef(filterDef: FilterDefinition): boolean {
    if (typeof filterDef.urlParams === 'string') {
      return filterDef.urlParams.startsWith('h_');
    } else if (typeof filterDef.urlParams === 'object') {
      // For range filters, check if min param starts with 'h_'
      return filterDef.urlParams.min?.startsWith('h_') || false;
    }
    return false;
  }

  // ==================== Multiselect Dialog ====================

  /**
   * Open multiselect dialog and load options
   */
  private openMultiselectDialog(filterDef: FilterDefinition): void {
    this.multiselectDialogTitle = `Select ${filterDef.label}`;
    this.multiselectDialogSubtitle = filterDef.dialogSubtitle ||
      `Select one or more ${filterDef.label.toLowerCase()} values to filter results.`;
    this.searchQuery = '';
    this.selectedOptions = [];
    this.loadingOptions = true;
    this.optionsError = null;
    this.showMultiselectDialog = true;
    this.cdr.markForCheck();

    // Check if editing existing filter (check both regular filters and highlights)
    const filterList = this.isHighlightFilter ? this.activeHighlights : this.activeFilters;
    const existingFilter = filterList.find(f => f.definition.field === filterDef.field);
    if (existingFilter) {
      this.selectedOptions = [...existingFilter.values];
    }

    // Load options - either from cache/API endpoint or from static transformer
    if (filterDef.optionsEndpoint) {
      // Use FilterOptionsService for URL-First compliance
      // In main window: fetches and caches
      // In popout: uses cached options from STATE_UPDATE broadcast
      this.filterOptionsService.getOptions(
        filterDef.optionsEndpoint,
        String(filterDef.field),
        filterDef.optionsTransformer
      ).subscribe({
        next: (options) => {
          this.allOptions = options;
          this.filteredOptions = [...this.allOptions];
          this.loadingOptions = false;
          this.optionsError = null;
          this.cdr.markForCheck();
        },
        error: () => {
          this.loadingOptions = false;
          this.optionsError = 'Failed to load options. Please try again.';
          this.cdr.markForCheck();
        }
      });
    } else if (filterDef.optionsTransformer) {
      // No endpoint - use transformer directly for static options
      this.allOptions = filterDef.optionsTransformer(null) || [];
      this.filteredOptions = [...this.allOptions];
      this.loadingOptions = false;
      this.optionsError = null;
      this.cdr.markForCheck();
    } else {
      // No options source configured
      this.loadingOptions = false;
      this.optionsError = 'No options configured for this filter.';
      this.cdr.markForCheck();
    }
  }

  /**
   * Handle multiselect dialog show event - shift focus to the dialog
   * This is called by PrimeNG's (onShow) event after dialog is fully rendered
   */
  onMultiselectDialogShow(): void {
    // Initialize focus to first option for keyboard navigation
    this.focusedOptionIndex = this.filteredOptions.length > 0 ? 0 : -1;

    // Focus the search input field so users can immediately start typing
    // Keyboard navigation will work from the search input
    if (this.searchInput && this.searchInput.nativeElement) {
      setTimeout(() => {
        this.searchInput.nativeElement.focus();
      }, 0);
    }
    this.cdr.markForCheck();
  }

  /**
   * Search options in multiselect dialog
   * Resets focus to first option when search changes
   */
  onSearchChange(query: string): void {
    const lowerQuery = query.toLowerCase();
    this.filteredOptions = this.allOptions.filter(opt =>
      opt.label.toLowerCase().includes(lowerQuery)
    );
    // Reset focus to first option when search results change
    this.focusedOptionIndex = this.filteredOptions.length > 0 ? 0 : -1;
    this.cdr.markForCheck();
  }

  // ==================== Keyboard Navigation (WAI-ARIA Listbox) ====================

  /**
   * Handle keyboard events for multiselect listbox navigation
   * Follows WAI-ARIA Listbox Pattern: https://www.w3.org/WAI/ARIA/apg/patterns/listbox/
   *
   * Key bindings:
   * - Arrow Down: Move focus to next option
   * - Arrow Up: Move focus to previous option
   * - Home: Move focus to first option
   * - End: Move focus to last option
   * - Space: Toggle selection of focused option
   * - Enter: Apply filter and close dialog
   * - Escape: Cancel and close dialog (handled by PrimeNG dialog)
   */
  onOptionsKeydown(event: KeyboardEvent): void {
    if (this.loadingOptions || this.optionsError || this.filteredOptions.length === 0) {
      return;
    }

    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        this.moveFocus(1);
        break;

      case 'ArrowUp':
        event.preventDefault();
        this.moveFocus(-1);
        break;

      case 'Home':
        event.preventDefault();
        this.focusedOptionIndex = 0;
        this.scrollFocusedOptionIntoView();
        this.cdr.markForCheck();
        break;

      case 'End':
        event.preventDefault();
        this.focusedOptionIndex = this.filteredOptions.length - 1;
        this.scrollFocusedOptionIntoView();
        this.cdr.markForCheck();
        break;

      case ' ':
        // Space toggles selection of focused option
        event.preventDefault();
        this.toggleFocusedOption();
        break;

      case 'Enter':
        // Enter applies filter if selections exist
        event.preventDefault();
        if (this.selectedOptions.length > 0) {
          this.applyFilter();
        }
        break;
    }
  }

  /**
   * Move focus by delta (positive = down, negative = up)
   * Wraps around at boundaries
   */
  private moveFocus(delta: number): void {
    if (this.filteredOptions.length === 0) return;

    let newIndex = this.focusedOptionIndex + delta;

    // Wrap around
    if (newIndex < 0) {
      newIndex = this.filteredOptions.length - 1;
    } else if (newIndex >= this.filteredOptions.length) {
      newIndex = 0;
    }

    this.focusedOptionIndex = newIndex;
    this.scrollFocusedOptionIntoView();
    this.cdr.markForCheck();
  }

  /**
   * Toggle selection state of the currently focused option
   * WAI-ARIA: Space key toggles selection without moving focus
   */
  private toggleFocusedOption(): void {
    if (this.focusedOptionIndex < 0 || this.focusedOptionIndex >= this.filteredOptions.length) {
      return;
    }

    const option = this.filteredOptions[this.focusedOptionIndex];
    const value = option.value;
    const index = this.selectedOptions.indexOf(value);

    if (index === -1) {
      // Add to selection
      this.selectedOptions = [...this.selectedOptions, value];
    } else {
      // Remove from selection
      this.selectedOptions = this.selectedOptions.filter(v => v !== value);
    }

    this.cdr.markForCheck();
  }

  /**
   * Scroll the focused option into view within the options list
   */
  private scrollFocusedOptionIntoView(): void {
    // Use setTimeout to ensure DOM has updated
    setTimeout(() => {
      const optionElement = document.querySelector(
        `.options-list .option-item[data-index="${this.focusedOptionIndex}"]`
      );
      if (optionElement) {
        optionElement.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      }
    }, 0);
  }

  /**
   * Check if an option is currently focused
   */
  isOptionFocused(index: number): boolean {
    return this.focusedOptionIndex === index;
  }

  /**
   * Check if an option is currently selected
   */
  isOptionSelected(value: string | number): boolean {
    return this.selectedOptions.includes(value);
  }

  /**
   * Handle click on an option item - toggle selection and set focus
   */
  onOptionClick(index: number, value: string | number): void {
    this.focusedOptionIndex = index;
    const selIndex = this.selectedOptions.indexOf(value);

    if (selIndex === -1) {
      this.selectedOptions = [...this.selectedOptions, value];
    } else {
      this.selectedOptions = this.selectedOptions.filter(v => v !== value);
    }

    this.cdr.markForCheck();
  }

  /**
   * Retry loading options after error
   */
  retryLoadOptions(): void {
    if (this.currentFilterDef) {
      this.openMultiselectDialog(this.currentFilterDef);
    }
  }

  /**
   * Emit URL params change - handles both main window and popout modes
   * In popout: sends URL_PARAMS_CHANGED message via BroadcastChannel
   * In main: emits urlParamsChange event for parent to handle
   */
  private emitUrlParamsChange(params: { [key: string]: any }): void {
    if (this.popOutContext.isInPopOut()) {
      this.popOutContext.sendMessage({
        type: PopOutMessageType.URL_PARAMS_CHANGED,
        payload: { params },
        timestamp: Date.now()
      });
    } else {
      this.urlParamsChange.emit(params);
    }
  }

  /**
   * Emit clear all filters - handles both main window and popout modes
   */
  private emitClearAllFilters(): void {
    if (this.popOutContext.isInPopOut()) {
      this.popOutContext.sendMessage({
        type: PopOutMessageType.CLEAR_ALL_FILTERS,
        timestamp: Date.now()
      });
    } else {
      this.clearAllFilters.emit();
    }
  }

  /**
   * Apply multiselect filter
   */
  applyFilter(): void {
    if (!this.currentFilterDef || this.selectedOptions.length === 0) {
      // Close dialog without applying if no selections
      this.cancelDialog();
      return;
    }

    // Update URL with new filter and reset pagination
    const paramName = this.currentFilterDef.urlParams as string;
    const paramValue = this.selectedOptions.join(',');

    this.emitUrlParamsChange({
      [paramName]: paramValue,
      page: 1 // Reset to first page when filter changes (1-indexed)
    });

    this.showMultiselectDialog = false;
    this.currentFilterDef = null;
    this.resetFilterDropdown();
    this.cdr.detectChanges(); // Force immediate update instead of markForCheck()
  }

  // ==================== Range Dialog ====================

  /**
   * Open range dialog with config-driven settings
   *
   * Uses FilterDefinition.rangeConfig for labels, placeholders, step, etc.
   * Falls back to sensible defaults if rangeConfig is not provided.
   */
  private openRangeDialog(filterDef: FilterDefinition): void {
    this.showRangeDialog = true;
    this.rangeMin = null;
    this.rangeMax = null;
    this.currentRangeConfig = filterDef.rangeConfig || null;

    // Set default available range from config or use safe defaults
    if (filterDef.rangeConfig?.defaultRange) {
      this.availableRange = { ...filterDef.rangeConfig.defaultRange };
    } else {
      this.availableRange = { min: 0, max: Number.MAX_SAFE_INTEGER };
    }

    this.cdr.markForCheck();

    // Check if editing existing filter
    const params = this.urlState.getParams();
    const urlParamsConfig = filterDef.urlParams as { min: string; max: string };

    if (params[urlParamsConfig.min]) {
      this.rangeMin = this.parseRangeValue(params[urlParamsConfig.min], filterDef.rangeConfig);
    }
    if (params[urlParamsConfig.max]) {
      this.rangeMax = this.parseRangeValue(params[urlParamsConfig.max], filterDef.rangeConfig);
    }

    // Load available range from cache/API if endpoint provided
    // Uses FilterOptionsService for URL-First compliance
    if (filterDef.optionsEndpoint) {
      this.filterOptionsService.getRawResponseAsync(filterDef.optionsEndpoint, String(filterDef.field)).subscribe({
        next: (response: any) => {
          if (response && response.min !== undefined && response.max !== undefined) {
            this.availableRange = { min: response.min, max: response.max };
          }
          this.cdr.markForCheck();
        },
        error: () => {
          // Use defaults if API fails
          this.cdr.markForCheck();
        }
      });
    }
  }

  /**
   * Parse a range value based on the range config type
   */
  private parseRangeValue(value: string, config: RangeConfig | undefined): number {
    if (!config || config.valueType === 'integer') {
      return parseInt(value, 10);
    } else if (config.valueType === 'decimal') {
      return parseFloat(value);
    }
    // For datetime, we still parse as number (timestamp) for now
    return parseInt(value, 10);
  }

  /**
   * Get the step value for range inputs based on config
   */
  getRangeStep(): number {
    if (!this.currentRangeConfig) {
      return 1;
    }
    if (this.currentRangeConfig.step !== undefined) {
      return this.currentRangeConfig.step;
    }
    // Default steps based on value type
    return this.currentRangeConfig.valueType === 'decimal' ? 0.01 : 1;
  }

  /**
   * Get whether to use grouping (thousand separators) for range inputs
   */
  getRangeUseGrouping(): boolean {
    return this.currentRangeConfig?.useGrouping ?? false;
  }

  /**
   * Get the number of decimal places for range inputs
   * Returns 0 for non-decimal types, actual decimal places for decimal type
   */
  getRangeDecimalPlaces(): number {
    if (!this.currentRangeConfig || this.currentRangeConfig.valueType !== 'decimal') {
      return 0;
    }
    return this.currentRangeConfig.decimalPlaces ?? 2;
  }

  /**
   * Handle range dialog show event - shift focus to the dialog
   * This is called by PrimeNG's (onShow) event after dialog is fully rendered
   */
  onRangeDialogShow(): void {
    // Shift focus to the first focusable element in the dialog (usually the first input)
    const dialogElement = document.querySelector('.p-dialog-content input, .p-dialog-content button, .p-dialog-content');
    if (dialogElement) {
      (dialogElement as HTMLElement).focus();
    }
  }

  /**
   * Apply range filter
   */
  applyRange(): void {
    if (!this.currentFilterDef) {
      return;
    }

    const urlParamsConfig = this.currentFilterDef.urlParams as { min: string; max: string };
    const params: any = {
      page: 1 // Reset to first page when range changes (1-indexed)
    };

    if (this.rangeMin !== null) {
      params[urlParamsConfig.min] = this.rangeMin.toString();
    }
    if (this.rangeMax !== null) {
      params[urlParamsConfig.max] = this.rangeMax.toString();
    }

    // Emit URL params (page reset is always included)
    this.emitUrlParamsChange(params);

    this.showRangeDialog = false;
    this.currentFilterDef = null;
    this.currentRangeConfig = null;
    this.resetFilterDropdown();
    this.cdr.detectChanges();
  }

  // ==================== Dialog Management ====================

  /**
   * Cancel dialog without applying changes
   */
  cancelDialog(): void {
    this.showMultiselectDialog = false;
    this.showRangeDialog = false;
    this.currentFilterDef = null;
    this.currentRangeConfig = null;
    this.selectedOptions = [];
    this.searchQuery = '';
    this.rangeMin = null;
    this.rangeMax = null;
    this.optionsError = null;
    this.resetFilterDropdown();
    this.cdr.detectChanges();
  }

  /**
   * Handle dialog hide event
   *
   * Called by PrimeNG's (onHide) when dialog closes for any reason:
   * - User clicks X button
   * - User presses Escape (with closeOnEscape="true")
   * - User clicks modal backdrop (with dismissableMask="true")
   *
   * IMPORTANT: Must reset both visibility flags to prevent dialog reopening.
   * PrimeNG closes the dialog visually but Angular's [visible] binding must
   * also be set to false, otherwise the dialog reopens on next change detection.
   */
  onDialogHide(): void {
    this.showMultiselectDialog = false;
    this.showRangeDialog = false;
    this.currentFilterDef = null;
    this.currentRangeConfig = null;
    this.optionsError = null;
    this.resetFilterDropdown();
    this.cdr.detectChanges();
  }

  // ==================== Filter Chip Management ====================

  /**
   * Remove filter chip
   */
  removeFilter(filter: ActiveFilter): void {
    if (filter.definition.type === 'range') {
      // For range filters, clear both min and max params and reset pagination
      const urlParamsConfig = filter.definition.urlParams as { min: string; max: string };
      this.emitUrlParamsChange({
        [urlParamsConfig.min]: null,
        [urlParamsConfig.max]: null,
        page: 1 // Reset to first page when filter removed (1-indexed)
      });
    } else {
      const paramName = filter.definition.urlParams as string;
      this.emitUrlParamsChange({
        [paramName]: null,
        page: 1 // Reset to first page when filter removed (1-indexed)
      });
    }
  }

  /**
   * Handle click on filter chip
   *
   * BUG-006 Fix: Check if click originated from the remove button.
   * If so, don't open the edit dialog - the onRemove handler already
   * handled it.
   */
  onChipClick(event: MouseEvent, filter: ActiveFilter): void {
    // Check if the click came from the remove button (X icon)
    const target = event.target as HTMLElement;
    if (this.isRemoveButtonClick(target)) {
      // Don't open edit dialog - let onRemove handle it
      return;
    }
    this.editFilter(filter);
  }

  /**
   * Handle click on highlight chip
   *
   * BUG-006 Fix: Same logic as onChipClick for highlight chips.
   */
  onHighlightChipClick(event: MouseEvent, filter: ActiveFilter): void {
    // Check if the click came from the remove button (X icon)
    const target = event.target as HTMLElement;
    if (this.isRemoveButtonClick(target)) {
      // Don't open edit dialog - let onRemove handle it
      return;
    }
    this.editHighlight(filter);
  }

  /**
   * Check if an element or its parent is the remove button
   *
   * PrimeNG chip remove button has class 'p-chip-remove-icon' or 'pi-times-circle'.
   * We check the element and its parents up to the chip container.
   */
  private isRemoveButtonClick(element: HTMLElement): boolean {
    let current: HTMLElement | null = element;
    while (current) {
      // Check for PrimeNG chip remove icon classes
      if (current.classList.contains('p-chip-remove-icon') ||
          current.classList.contains('pi-times-circle') ||
          current.classList.contains('pi-times')) {
        return true;
      }
      // Stop if we've reached the chip container
      if (current.classList.contains('p-chip')) {
        break;
      }
      current = current.parentElement;
    }
    return false;
  }

  /**
   * Edit existing filter
   */
  editFilter(filter: ActiveFilter): void {
    this.currentFilterDef = filter.definition;
    this.isHighlightFilter = false; // Regular filter

    if (filter.definition.type === 'multiselect') {
      this.openMultiselectDialog(filter.definition);
    } else if (filter.definition.type === 'range') {
      this.openRangeDialog(filter.definition);
    }
  }

  /**
   * Edit existing highlight filter
   */
  editHighlight(filter: ActiveFilter): void {
    this.currentFilterDef = filter.definition;
    this.isHighlightFilter = true; // Highlight filter

    if (filter.definition.type === 'multiselect') {
      this.openMultiselectDialog(filter.definition);
    } else if (filter.definition.type === 'range') {
      this.openRangeDialog(filter.definition);
    }
  }

  /**
   * Remove highlight filter chip
   */
  removeHighlight(filter: ActiveFilter): void {
    if (filter.definition.type === 'range') {
      // For range filters, clear both min and max params and reset pagination
      const urlParamsConfig = filter.definition.urlParams as { min: string; max: string };
      this.emitUrlParamsChange({
        [urlParamsConfig.min]: null,
        [urlParamsConfig.max]: null,
        page: 1 // Reset to first page when filter removed (1-indexed)
      });
    } else {
      const paramName = filter.definition.urlParams as string;
      this.emitUrlParamsChange({
        [paramName]: null,
        page: 1 // Reset to first page when filter removed (1-indexed)
      });
    }
  }

  /**
   * Clear all highlight filters
   */
  clearAllHighlights(): void {
    if (this.activeHighlights.length === 0) {
      return; // Nothing to clear
    }

    const params: any = { page: 1 }; // Reset to first page

    // Collect all highlight URL params to clear
    for (const highlight of this.activeHighlights) {
      if (highlight.definition.type === 'range') {
        const urlParamsConfig = highlight.definition.urlParams as { min: string; max: string };
        params[urlParamsConfig.min] = null;
        params[urlParamsConfig.max] = null;
      } else {
        const paramName = highlight.definition.urlParams as string;
        params[paramName] = null;
      }
    }

    this.emitUrlParamsChange(params);
  }

  /**
   * Clear all filters (both regular filters AND highlights)
   *
   * Emits clearAllFilters event - parent component handles by calling urlState.clearParams()
   */
  clearAll(): void {
    this.emitClearAllFilters();
  }

  /**
   * Check if there are any active filters or highlights
   */
  hasActiveFiltersOrHighlights(): boolean {
    return this.activeFilters.length > 0 || this.activeHighlights.length > 0;
  }

  // ==================== URL Sync ====================

  /**
   * Sync active filters from URL params
   */
  private syncFiltersFromUrl(params: any): void {
    this.activeFilters = [];
    this.activeHighlights = [];

    // Sync regular filters
    for (const filterDef of this.domainConfig.queryControlFilters) {
      this.syncFilterFromUrl(params, filterDef, this.activeFilters);
    }

    // Sync highlight filters
    if (this.domainConfig.highlightFilters) {
      for (const filterDef of this.domainConfig.highlightFilters) {
        this.syncFilterFromUrl(params, filterDef, this.activeHighlights);
      }
    }
  }

  /**
   * Sync filters from pop-out state object (used when running in pop-out window)
   * In pop-outs, the state object contains filters synced from main window
   * This method extracts those filters and renders them as filter chips
   *
   * @param state - The state object from pop-out parent containing filters
   * @private
   */
  private syncFiltersFromPopoutState(state: any): void {
    if (!state) {
      this.activeFilters = [];
      this.activeHighlights = [];
      return;
    }

    // In pop-out windows, the state object contains filters and highlights
    // We need to convert them to URL parameter format for syncFiltersFromUrl
    const params: any = {};

    // 1. Extract regular filters from TFilters object
    const filters = state.filters as any;
    if (filters) {
      for (const [key, value] of Object.entries(filters)) {
        if (value !== undefined && value !== null && value !== '') {
          params[key] = value;
        }
      }
    }

    // 2. Extract highlight filters from highlights object
    // Highlights in state have keys WITHOUT the 'h_' prefix
    // We add it back so syncFiltersFromUrl recognizes them
    const highlights = state.highlights as any;
    if (highlights) {
      for (const [key, value] of Object.entries(highlights)) {
        if (value !== undefined && value !== null && value !== '') {
          params['h_' + key] = value;
        }
      }
    }

    // Now sync using the standard logic
    this.syncFiltersFromUrl(params);
  }

  /**
   * Sync a single filter from URL params
   */
  private syncFilterFromUrl(params: any, filterDef: FilterDefinition, targetArray: ActiveFilter[]): void {
    if (filterDef.type === 'range') {
      // Handle range filters (yearMin, yearMax or h_yearMin, h_yearMax)
      const urlParamsConfig = filterDef.urlParams as { min: string; max: string };
      const minValue = params[urlParamsConfig.min];
      const maxValue = params[urlParamsConfig.max];

      if (minValue || maxValue) {
        const values: (string | number)[] = [];
        if (minValue) values.push(minValue);
        if (maxValue) values.push(maxValue);

        targetArray.push({
          definition: filterDef,
          values: values,
          urlValue: `${minValue || ''}-${maxValue || ''}`
        });
      }
    } else {
      // Handle multiselect/text filters
      const paramName = filterDef.urlParams as string;
      const paramValue = params[paramName];

      if (paramValue) {
        // Handle both string and array values (array can come from multiselect)
        const values = Array.isArray(paramValue)
          ? paramValue
          : paramValue.split(',');
        const urlValue = Array.isArray(paramValue)
          ? paramValue.join(',')
          : paramValue;
        targetArray.push({
          definition: filterDef,
          values: values,
          urlValue: urlValue
        });
      }
    }
  }

  // ==================== Display Helpers ====================

  /**
   * Get chip label for display
   */
  getChipLabel(filter: ActiveFilter): string {
    if (filter.definition.type === 'range') {
      const values = filter.values;
      if (values.length === 2) {
        return `${filter.definition.label}: ${values[0]} - ${values[1]}`;
      } else if (values.length === 1) {
        return `${filter.definition.label}: ${values[0]}`;
      }
      return `${filter.definition.label}`;
    }

    // For multiselect, truncate if too many values
    const displayValues = filter.values.slice(0, 3).join(', ');
    const remaining = filter.values.length - 3;
    return remaining > 0
      ? `${filter.definition.label}: ${displayValues}... +${remaining}`
      : `${filter.definition.label}: ${displayValues}`;
  }

  /**
   * Get chip tooltip
   */
  getChipTooltip(filter: ActiveFilter): string {
    return `${filter.definition.label}: ${filter.values.join(', ')} (Click to edit)`;
  }

  /**
   * Get selection summary for dialog footer
   */
  getSelectionSummary(): string {
    const summary = this.selectedOptions.slice(0, 3).join(', ');
    return this.selectedOptions.length > 3
      ? `${summary}...`
      : summary;
  }
}
