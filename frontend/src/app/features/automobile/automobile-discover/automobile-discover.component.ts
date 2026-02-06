import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  Inject,
  Injector,
  OnDestroy,
  OnInit
} from '@angular/core';
import { Params } from '@angular/router';
import { CommonModule } from '@angular/common';
import { CdkDragDrop, CdkDropList, CdkDrag, moveItemInArray } from '@angular/cdk/drag-drop';
import { CdkScrollable } from '@angular/cdk/scrolling';
import { MessageService } from 'primeng/api';
import { BehaviorSubject, Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { createAutomobilePickerConfigs } from '../../../../domain-config/automobile/configs/automobile.picker-configs';
import { DomainConfig } from '../../../../framework/models';
import { PopOutMessageType } from '../../../../framework/models/popout.interface';
import { DOMAIN_CONFIG } from '../../../../framework/services/domain-config-registry.service';
import { FilterOptionsService } from '../../../../framework/services/filter-options.service';
import { PickerConfigRegistry } from '../../../../framework/services/picker-config-registry.service';
import { PopOutManagerService } from '../../../../framework/services/popout-manager.service';
import { ResourceManagementService } from '../../../../framework/services/resource-management.service';
import { UrlStateService } from '../../../../framework/services/url-state.service';
import { UserPreferencesService } from '../../../../framework/services/user-preferences.service';
import { ChartDataSource } from '../../../../framework/components/base-chart/base-chart.component';
import { CollapsiblePanelWrapperComponent } from '../../../../framework/components/collapsible-panel-wrapper/collapsible-panel-wrapper.component';
import { TooltipModule } from 'primeng/tooltip';
import { ButtonModule } from 'primeng/button';
import {
  AUTOMOBILE_DEFAULT_PANEL_ORDER,
  getPanelMetadata
} from './automobile-panel-definitions';

// Import all panel components
import { QueryControlComponent } from '../../../../framework/components/query-control/query-control.component';
import { StatisticsPanel2Component } from '../../../../framework/components/statistics-panel-2/statistics-panel-2.component';
import { BaseChartComponent } from '../../../../framework/components/base-chart/base-chart.component';
import { DynamicResultsTableComponent } from '../../../../framework/components/dynamic-results-table/dynamic-results-table.component';
import { BasePickerComponent } from '../../../../framework/components/base-picker/base-picker.component';

/**
 * Automobile Discover Component (Trial 004 v2.0)
 *
 * Main discovery page using CDK drag-drop for panel reordering with resize support.
 *
 * Features:
 * - Vertical stack of collapsible panels with flexbox layout
 * - Drag-drop reordering via handle with persistence
 * - Drag-to-resize panel heights with persistence
 * - Template-driven rendering with @switch (appropriate for 6 panels)
 * - Pop-out support for multi-monitor workflows
 *
 * Architecture (per Trial 004 design):
 * - No GoldenLayout in outer container (replaced with flexbox)
 * - No PanelRegistryService (simple metadata constant instead)
 * - CDK drag-drop for reordering
 * - Custom resize handles on CollapsiblePanelWrapper
 * - UserPreferencesService for persistence (order, collapsed, heights)
 */
@Component({
  selector: 'app-automobile-discover',
  standalone: true,
  template: `
    <div class="discover-container">
      <!-- Header -->
      <div class="discover-header">
        <h1>Automobile Discovery</h1>
        <div class="header-actions">
          <span class="results-count">{{ resourceService.totalResults$ | async }} results</span>
          <button
            pButton
            type="button"
            icon="pi pi-refresh"
            class="p-button-sm p-button-text"
            (click)="resetLayout()"
            pTooltip="Reset panel layout"
            tooltipPosition="left">
          </button>
        </div>
      </div>

      <!-- Panel Stack with CDK Drag-Drop -->
      <div
        class="panel-stack"
        cdkDropList
        cdkScrollable
        [cdkDropListData]="panelOrder"
        (cdkDropListDropped)="onPanelDrop($event)">

        @for (panelId of panelOrder; track panelId) {
          <div class="panel-container" cdkDrag [cdkDragData]="panelId">
            @switch (panelId) {
              @case ('query-control') {
                <app-collapsible-panel-wrapper
                  panelId="query-control"
                  [title]="getTitle('query-control')"
                  [showPopOut]="true"
                  [defaultCollapsed]="getDefaultCollapsed('query-control')"
                  [defaultHeight]="getDefaultHeight('query-control')"
                  [minHeight]="getMinHeight('query-control')"
                  [isPoppedOut]="isPanelPoppedOut('query-control')"
                  (popOutClick)="popOutPanel($event, 'query-control')">
                  <app-query-control
                    [domainConfig]="domainConfig"
                    (urlParamsChange)="onUrlParamsChange($event)"
                    (clearAllFilters)="onClearAllFilters()">
                  </app-query-control>
                </app-collapsible-panel-wrapper>
              }
              @case ('manufacturer-model-picker') {
                <app-collapsible-panel-wrapper
                  panelId="manufacturer-model-picker"
                  [title]="getTitle('manufacturer-model-picker')"
                  [showPopOut]="true"
                  [defaultCollapsed]="getDefaultCollapsed('manufacturer-model-picker')"
                  [defaultHeight]="getDefaultHeight('manufacturer-model-picker')"
                  [minHeight]="getMinHeight('manufacturer-model-picker')"
                  [isPoppedOut]="isPanelPoppedOut('manufacturer-model-picker')"
                  (popOutClick)="popOutPanel($event, 'picker')">
                  <app-base-picker
                    [configId]="pickerConfigId"
                    (selectionChange)="onPickerSelectionChangeAndUpdateUrl($event)">
                  </app-base-picker>
                </app-collapsible-panel-wrapper>
              }
              @case ('statistics') {
                <app-collapsible-panel-wrapper
                  panelId="statistics"
                  [title]="getTitle('statistics')"
                  [showPopOut]="true"
                  [defaultCollapsed]="getDefaultCollapsed('statistics')"
                  [defaultHeight]="getDefaultHeight('statistics')"
                  [minHeight]="getMinHeight('statistics')"
                  [isPoppedOut]="isPanelPoppedOut('statistics')"
                  (popOutClick)="popOutPanel($event, 'statistics-2')">
                  <app-statistics-panel-2
                    [domainConfig]="domainConfig"
                    [chartIds]="['manufacturer', 'top-models']"
                    [isPanelPoppedOut]="isPanelPoppedOut"
                    [poppedOutPanels$]="poppedOutPanels$"
                    (chartPopOut)="onChartPopOut($event)">
                  </app-statistics-panel-2>
                </app-collapsible-panel-wrapper>
              }
              @case ('chart-body-class') {
                <app-collapsible-panel-wrapper
                  panelId="chart-body-class"
                  [title]="getTitle('chart-body-class')"
                  [showPopOut]="true"
                  [defaultCollapsed]="getDefaultCollapsed('chart-body-class')"
                  [defaultHeight]="getDefaultHeight('chart-body-class')"
                  [minHeight]="getMinHeight('chart-body-class')"
                  [isPoppedOut]="isPanelPoppedOut('chart-body-class')"
                  (popOutClick)="popOutPanel($event, 'chart')">
                  <app-base-chart
                    [dataSource]="getChartDataSource('body-class')!"
                    [statistics]="resourceService.statistics$ | async"
                    [highlights]="resourceService.highlights$ | async"
                    (chartClick)="onStandaloneChartClick($event, getChartDataSource('body-class'))">
                  </app-base-chart>
                </app-collapsible-panel-wrapper>
              }
              @case ('chart-year') {
                <app-collapsible-panel-wrapper
                  panelId="chart-year"
                  [title]="getTitle('chart-year')"
                  [showPopOut]="true"
                  [defaultCollapsed]="getDefaultCollapsed('chart-year')"
                  [defaultHeight]="getDefaultHeight('chart-year')"
                  [minHeight]="getMinHeight('chart-year')"
                  [isPoppedOut]="isPanelPoppedOut('chart-year')"
                  (popOutClick)="popOutPanel($event, 'chart')">
                  <app-base-chart
                    [dataSource]="getChartDataSource('year')!"
                    [statistics]="resourceService.statistics$ | async"
                    [highlights]="resourceService.highlights$ | async"
                    (chartClick)="onStandaloneChartClick($event, getChartDataSource('year'))">
                  </app-base-chart>
                </app-collapsible-panel-wrapper>
              }
              @case ('results-table') {
                <app-collapsible-panel-wrapper
                  panelId="results-table"
                  [title]="getTitle('results-table')"
                  [showPopOut]="true"
                  [defaultCollapsed]="getDefaultCollapsed('results-table')"
                  [defaultHeight]="getDefaultHeight('results-table')"
                  [minHeight]="getMinHeight('results-table')"
                  [isPoppedOut]="isPanelPoppedOut('results-table')"
                  (popOutClick)="popOutPanel($event, 'basic-results')">
                  <app-dynamic-results-table
                    [domainConfig]="domainConfig">
                  </app-dynamic-results-table>
                </app-collapsible-panel-wrapper>
              }
            }
          </div>
        }
      </div>
    </div>
  `,
  styles: [`
    .discover-container {
      display: flex;
      flex-direction: column;
      height: 100%;
      padding: 1rem;
      gap: 1rem;
      background: #1e1e1e;
    }

    .discover-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-shrink: 0;

      h1 {
        margin: 0;
        font-size: 1.5rem;
        font-weight: 600;
        color: #ffffff;
      }

      .header-actions {
        display: flex;
        align-items: center;
        gap: 1rem;
      }

      .results-count {
        font-size: 0.875rem;
        color: #888;
      }
    }

    .panel-stack {
      flex: 1;
      overflow-y: auto;
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
    }

    .panel-container {
      /* Panel wrapper styles handled by CollapsiblePanelWrapperComponent */
    }

    /* CDK Drag-Drop Styles */
    .cdk-drag-preview {
      box-sizing: border-box;
      border-radius: 4px;
      box-shadow: 0 5px 5px -3px rgba(0, 0, 0, 0.2),
                  0 8px 10px 1px rgba(0, 0, 0, 0.14),
                  0 3px 14px 2px rgba(0, 0, 0, 0.12);
      background: #252526;
      opacity: 0.9;
    }

    .cdk-drag-placeholder {
      opacity: 0.3;
      background: #3c3c3c;
      border: 2px dashed #666;
      border-radius: 4px;
      min-height: 50px;
    }

    .cdk-drag-animating {
      transition: transform 250ms cubic-bezier(0, 0, 0.2, 1);
    }

    .panel-stack.cdk-drop-list-dragging .panel-container:not(.cdk-drag-placeholder) {
      transition: transform 250ms cubic-bezier(0, 0, 0.2, 1);
    }
  `],
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [ResourceManagementService, PopOutManagerService],
  imports: [
    CommonModule,
    CdkDropList,
    CdkDrag,
    CdkScrollable,
    ButtonModule,
    TooltipModule,
    CollapsiblePanelWrapperComponent,
    QueryControlComponent,
    StatisticsPanel2Component,
    BaseChartComponent,
    DynamicResultsTableComponent,
    BasePickerComponent
  ]
})
export class AutomobileDiscoverComponent<TFilters = any, TData = any, TStatistics = any>
  implements OnInit, OnDestroy {

  domainConfig: DomainConfig<TFilters, TData, TStatistics>;

  // Unique picker config ID for this page instance
  readonly pickerConfigId = 'automobile-discover-manufacturer-model-picker';

  // Panel order (array of panel IDs)
  panelOrder: string[] = [];

  private destroy$ = new Subject<void>();
  private readonly gridId = 'automobile-discover';

  // Track popped out panels with observable for child component reactivity
  poppedOutPanels$ = new BehaviorSubject<Set<string>>(new Set());

  constructor(
    @Inject(DOMAIN_CONFIG) domainConfig: DomainConfig<any, any, any>,
    public resourceService: ResourceManagementService<TFilters, TData, TStatistics>,
    private pickerRegistry: PickerConfigRegistry,
    private injector: Injector,
    private popOutManager: PopOutManagerService,
    private cdr: ChangeDetectorRef,
    private messageService: MessageService,
    private urlStateService: UrlStateService,
    private userPreferences: UserPreferencesService,
    private filterOptionsService: FilterOptionsService
  ) {
    this.domainConfig = domainConfig as DomainConfig<TFilters, TData, TStatistics>;
  }

  ngOnInit(): void {
    // Register picker configs
    const pickerConfigs = createAutomobilePickerConfigs(this.injector, 'automobile-discover');
    this.pickerRegistry.registerMultiple(pickerConfigs);

    // Load saved panel order or use defaults
    this.userPreferences.getPanelOrder()
      .pipe(takeUntil(this.destroy$))
      .subscribe(savedOrder => {
        if (savedOrder && savedOrder.length > 0) {
          // Merge saved order with defaults (handle new/removed panels)
          this.panelOrder = this.mergePanelOrder(savedOrder, [...AUTOMOBILE_DEFAULT_PANEL_ORDER]);
        } else {
          this.panelOrder = [...AUTOMOBILE_DEFAULT_PANEL_ORDER];
        }
        this.cdr.markForCheck();
      });

    // Initialize pop-out manager
    this.popOutManager.initialize(this.gridId);

    this.popOutManager.messages$
      .pipe(takeUntil(this.destroy$))
      .subscribe(({ panelId, message }) => {
        this.handlePopOutMessage(panelId, message);
      });

    this.popOutManager.closed$
      .pipe(takeUntil(this.destroy$))
      .subscribe((panelId) => {
        const currentPanels = new Set(this.poppedOutPanels$.value);
        currentPanels.delete(panelId);
        this.poppedOutPanels$.next(currentPanels);
        this.cdr.markForCheck();
      });

    this.popOutManager.blocked$
      .pipe(takeUntil(this.destroy$))
      .subscribe(() => {
        this.messageService.add({
          severity: 'warn',
          summary: 'Pop-up Blocked',
          detail: 'Please allow pop-ups for this site to use the pop-out feature',
          life: 5000
        });
      });

    // Broadcast state to popouts
    this.resourceService.state$
      .pipe(takeUntil(this.destroy$))
      .subscribe(state => {
        const filterOptionsCache = this.filterOptionsService.getCache();
        this.popOutManager.broadcastState(state, filterOptionsCache);
      });

    this.filterOptionsService.getCache$()
      .pipe(takeUntil(this.destroy$))
      .subscribe(cache => {
        if (this.popOutManager.getPoppedOutPanels().length > 0) {
          const state = this.resourceService.getCurrentState();
          this.popOutManager.broadcastState(state, cache);
        }
      });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  // ============================================================================
  // Panel Metadata Helpers
  // ============================================================================

  getTitle(panelId: string): string {
    return getPanelMetadata(panelId)?.title ?? panelId;
  }

  getDefaultCollapsed(panelId: string): boolean {
    return getPanelMetadata(panelId)?.defaultCollapsed ?? false;
  }

  getDefaultHeight(panelId: string): number {
    return getPanelMetadata(panelId)?.defaultHeight ?? 200;
  }

  getMinHeight(panelId: string): number {
    return getPanelMetadata(panelId)?.minHeight ?? 50;
  }

  // ============================================================================
  // Panel Drag-Drop
  // ============================================================================

  /**
   * Handle panel drag-drop reorder
   */
  onPanelDrop(event: CdkDragDrop<string[]>): void {
    if (event.previousIndex !== event.currentIndex) {
      // Update panel order array
      moveItemInArray(this.panelOrder, event.previousIndex, event.currentIndex);

      // Save to preferences
      this.userPreferences.savePanelOrder(this.panelOrder);
      this.cdr.markForCheck();
    }
  }

  /**
   * Merge saved panel order with defaults
   * Handles new panels being added and old panels being removed
   */
  private mergePanelOrder(saved: string[], defaults: string[]): string[] {
    const defaultSet = new Set(defaults);

    // Filter out panels that no longer exist
    const result = saved.filter(id => defaultSet.has(id));
    const resultSet = new Set(result);

    // Add new panels at their default position
    for (let i = 0; i < defaults.length; i++) {
      const id = defaults[i];
      if (!resultSet.has(id)) {
        // Find insertion point based on previous panel in defaults
        let insertIndex = result.length;
        for (let j = i - 1; j >= 0; j--) {
          const prevIndex = result.indexOf(defaults[j]);
          if (prevIndex !== -1) {
            insertIndex = prevIndex + 1;
            break;
          }
        }
        result.splice(insertIndex, 0, id);
        resultSet.add(id);
      }
    }

    return result;
  }

  /**
   * Reset panel order, collapsed states, and heights to defaults
   */
  resetLayout(): void {
    this.panelOrder = [...AUTOMOBILE_DEFAULT_PANEL_ORDER];
    this.userPreferences.reset();
    this.cdr.markForCheck();
  }

  // ============================================================================
  // Panel Management
  // ============================================================================

  isPanelPoppedOut = (panelId: string): boolean => {
    return this.popOutManager.isPoppedOut(panelId);
  };

  getChartDataSource(chartId: string): ChartDataSource | undefined {
    return this.domainConfig.chartDataSources?.[chartId];
  }

  popOutPanel(panelId: string, panelType: string): void {
    this.popOutManager.openPopOut(panelId, panelType);
    this.cdr.markForCheck();
  }

  onChartPopOut(chartId: string): void {
    const panelId = `chart-${chartId}`;
    if (this.popOutManager.openPopOut(panelId, 'chart')) {
      const currentPanels = new Set(this.poppedOutPanels$.value);
      currentPanels.add(panelId);
      this.poppedOutPanels$.next(currentPanels);
    }
    this.cdr.markForCheck();
  }

  // ============================================================================
  // Pop-Out Message Handling
  // ============================================================================

  private async handlePopOutMessage(_panelId: string, message: any): Promise<void> {
    switch (message.type) {
      case PopOutMessageType.PANEL_READY:
        const currentState = this.resourceService.getCurrentState();
        const currentCache = this.filterOptionsService.getCache();
        this.popOutManager.broadcastState(currentState, currentCache);
        break;

      case PopOutMessageType.URL_PARAMS_CHANGED:
        if (message.payload?.params) {
          await this.urlStateService.setParams(message.payload.params);
        }
        break;

      case PopOutMessageType.CLEAR_ALL_FILTERS:
        await this.urlStateService.clearParams();
        break;

      case PopOutMessageType.PICKER_SELECTION_CHANGE:
        if (message.payload) {
          await this.onPickerSelectionChangeAndUpdateUrl(message.payload);
        }
        break;

      case PopOutMessageType.FILTER_ADD:
        if (message.payload?.params) {
          await this.urlStateService.setParams({
            ...message.payload.params,
            page: 1
          });
        }
        break;

      case PopOutMessageType.FILTER_REMOVE:
        if (message.payload?.field) {
          await this.urlStateService.setParams({
            [message.payload.field]: null,
            page: 1
          });
        }
        break;

      case PopOutMessageType.HIGHLIGHT_REMOVE:
        if (message.payload) {
          const currentHighlights = this.urlStateService.getParam('highlights');
          if (currentHighlights) {
            const highlightArray = currentHighlights.split(',').filter((h: string) => h !== message.payload);
            await this.urlStateService.setParams({
              highlights: highlightArray.length > 0 ? highlightArray.join(',') : null
            });
          }
        }
        break;

      case PopOutMessageType.CLEAR_HIGHLIGHTS:
        await this.urlStateService.setParams({ highlights: null });
        break;

      case PopOutMessageType.CHART_CLICK:
        if (message.payload) {
          const dataSource = this.domainConfig.chartDataSources?.[message.payload.chartId];
          await this.onStandaloneChartClick(
            { value: message.payload.value, isHighlightMode: message.payload.isHighlightMode },
            dataSource
          );
        }
        break;
    }
  }

  // ============================================================================
  // Event Handlers
  // ============================================================================

  async onUrlParamsChange(params: Params): Promise<void> {
    await this.urlStateService.setParams(params);
  }

  async onClearAllFilters(): Promise<void> {
    await this.urlStateService.clearParams();
  }

  async onStandaloneChartClick(
    event: { value: string; isHighlightMode: boolean },
    dataSource: ChartDataSource | undefined
  ): Promise<void> {
    if (!dataSource) return;

    const newParams = dataSource.toUrlParams(event.value, event.isHighlightMode);
    if (!event.isHighlightMode) {
      newParams['page'] = 1;
    }

    if (Object.keys(newParams).length > 0) {
      await this.urlStateService.setParams(newParams);
    }
  }

  async onPickerSelectionChangeAndUpdateUrl(event: any): Promise<void> {
    // Use urlParam from event if available (from popout), else default to 'modelCombos'
    const paramName = event.urlParam || 'modelCombos';
    await this.urlStateService.setParams({
      [paramName]: event.urlValue || null,
      page: 1
    });
  }
}
