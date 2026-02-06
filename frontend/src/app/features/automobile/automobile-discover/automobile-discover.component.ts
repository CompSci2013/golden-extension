import {
  AfterViewInit,
  ApplicationRef,
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  ComponentRef,
  createComponent,
  ElementRef,
  EnvironmentInjector,
  Inject,
  Injector,
  OnDestroy,
  OnInit,
  ViewChild
} from '@angular/core';
import { Params } from '@angular/router';
import { CommonModule } from '@angular/common';
import { MessageService } from 'primeng/api';
import { BehaviorSubject, Subject } from 'rxjs';
import { debounceTime, takeUntil } from 'rxjs/operators';
import {
  GoldenLayout,
  LayoutConfig,
  ResolvedComponentItemConfig,
  ComponentContainer,
  ItemType
} from 'golden-layout';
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
import { StatisticsPanel2Component } from '../../../../framework/components/statistics-panel-2/statistics-panel-2.component';
import { DockviewStatisticsPanelComponent } from '../../../../framework/components/dockview-statistics-panel/dockview-statistics-panel.component';
import { BasePickerComponent } from '../../../../framework/components/base-picker/base-picker.component';
import { BaseChartComponent, ChartDataSource } from '../../../../framework/components/base-chart/base-chart.component';
import { DynamicResultsTableComponent } from '../../../../framework/components/dynamic-results-table/dynamic-results-table.component';
import { QueryControlComponent } from '../../../../framework/components/query-control/query-control.component';
import { TooltipModule } from 'primeng/tooltip';
import { ButtonModule } from 'primeng/button';
import { CollapsiblePanelWrapperComponent } from '../../../../framework/components/collapsible-panel-wrapper/collapsible-panel-wrapper.component';

/**
 * Panel configuration for the collapsible wrapper
 */
interface PanelConfig {
  panelId: string;
  title: string;
  panelType: string;
  showPopOut: boolean;
  defaultCollapsed: boolean;
}

/**
 * GoldenLayout panel component type names
 */
const GL_COMPONENT_TYPES = {
  QUERY_CONTROL: 'gl-query-control',
  PICKER: 'gl-picker',
  STATISTICS: 'gl-statistics',
  DOCKVIEW_STATISTICS: 'gl-dockview-statistics',
  CHART: 'gl-chart',
  RESULTS_TABLE: 'gl-results-table'
} as const;

/**
 * Stored reference for a GoldenLayout panel
 */
interface PanelRef {
  element: HTMLElement;
  wrapperRef?: ComponentRef<CollapsiblePanelWrapperComponent>;
  contentRef?: ComponentRef<any>;
  destroy: () => void;
}

/**
 * Automobile Discover Component
 *
 * Main discovery page for the Automobile domain using GoldenLayout for
 * flexible panel arrangement. Provides:
 * - Manufacturer-Model picker for hierarchical filtering
 * - Statistics panels with charts
 * - Drag-and-drop panel layout via GoldenLayout
 * - Pop-out support for multi-monitor workflows
 *
 * Uses standalone component pattern (Angular 14+).
 */
@Component({
  selector: 'app-automobile-discover',
  standalone: true,
  templateUrl: './automobile-discover.component.html',
  styleUrls: ['./automobile-discover.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [ResourceManagementService, PopOutManagerService],
  imports: [
    CommonModule,
    ButtonModule,
    TooltipModule,
    BasePickerComponent,
    StatisticsPanel2Component,
    DockviewStatisticsPanelComponent,
    BaseChartComponent,
    DynamicResultsTableComponent,
    QueryControlComponent,
    CollapsiblePanelWrapperComponent
  ]
})
export class AutomobileDiscoverComponent<TFilters = any, TData = any, TStatistics = any>
  implements OnInit, AfterViewInit, OnDestroy {

  @ViewChild('goldenLayoutContainer', { static: true }) goldenLayoutContainer!: ElementRef<HTMLElement>;

  domainConfig: DomainConfig<TFilters, TData, TStatistics>;

  // Unique picker config ID for this page instance
  readonly pickerConfigId = 'automobile-discover-manufacturer-model-picker';

  private destroy$ = new Subject<void>();
  private readonly gridId = 'automobile-discover';

  // GoldenLayout instance
  private goldenLayout!: GoldenLayout;
  private panelRefMap = new Map<ComponentContainer, PanelRef>();
  private hostBoundingClientRect!: DOMRect;
  private layoutSave$ = new Subject<void>();

  // Track popped out panels with observable for child component reactivity
  private poppedOutPanels$ = new BehaviorSubject<Set<string>>(new Set());

  // Panel configurations for collapsible wrappers
  private readonly panelConfigs: { [key: string]: PanelConfig } = {
    [GL_COMPONENT_TYPES.QUERY_CONTROL]: {
      panelId: 'query-control',
      title: 'Query Control',
      panelType: 'query-control',
      showPopOut: true,
      defaultCollapsed: false
    },
    [GL_COMPONENT_TYPES.PICKER]: {
      panelId: 'manufacturer-model-picker',
      title: 'Manufacturer-Model Picker',
      panelType: 'picker',
      showPopOut: true,
      defaultCollapsed: true
    },
    [GL_COMPONENT_TYPES.STATISTICS]: {
      panelId: 'statistics-1',
      title: 'Statistics',
      panelType: 'statistics-2',
      showPopOut: true,
      defaultCollapsed: false
    },
    [GL_COMPONENT_TYPES.DOCKVIEW_STATISTICS]: {
      panelId: 'dockview-statistics',
      title: 'Dockview Statistics',
      panelType: 'dockview-statistics',
      showPopOut: true,
      defaultCollapsed: false
    },
    [GL_COMPONENT_TYPES.CHART]: {
      panelId: 'chart',
      title: 'Chart',
      panelType: 'chart',
      showPopOut: true,
      defaultCollapsed: false
    },
    [GL_COMPONENT_TYPES.RESULTS_TABLE]: {
      panelId: 'results-table',
      title: 'Results Table',
      panelType: 'basic-results',
      showPopOut: true,
      defaultCollapsed: false
    }
  };

  constructor(
    @Inject(DOMAIN_CONFIG) domainConfig: DomainConfig<any, any, any>,
    public resourceService: ResourceManagementService<TFilters, TData, TStatistics>,
    private pickerRegistry: PickerConfigRegistry,
    private injector: Injector,
    private environmentInjector: EnvironmentInjector,
    private appRef: ApplicationRef,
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
    // Register picker configs with unique ID for this page
    const pickerConfigs = createAutomobilePickerConfigs(this.injector, 'automobile-discover');
    this.pickerRegistry.registerMultiple(pickerConfigs);

    this.popOutManager.initialize(this.gridId);

    this.popOutManager.messages$
      .pipe(takeUntil(this.destroy$))
      .subscribe(({ panelId, message }) => {
        this.handlePopOutMessage(panelId, message);
      });

    this.popOutManager.closed$
      .pipe(takeUntil(this.destroy$))
      .subscribe((panelId) => {
        // Update the observable to notify child components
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

    this.resourceService.state$
      .pipe(takeUntil(this.destroy$))
      .subscribe(state => {
        // Include filter options cache for URL-First compliance in popouts
        const filterOptionsCache = this.filterOptionsService.getCache();
        this.popOutManager.broadcastState(state, filterOptionsCache);
      });

    // Subscribe to filter options cache changes to sync new cache entries to popouts
    this.filterOptionsService.getCache$()
      .pipe(takeUntil(this.destroy$))
      .subscribe(cache => {
        if (this.popOutManager.getPoppedOutPanels().length > 0) {
          const state = this.resourceService.getCurrentState();
          this.popOutManager.broadcastState(state, cache);
        }
      });
  }

  ngAfterViewInit(): void {
    this.initializeGoldenLayout();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();

    // Destroy all panel refs
    this.panelRefMap.forEach((panelRef) => {
      panelRef.destroy();
    });
    this.panelRefMap.clear();

    if (this.goldenLayout) {
      this.goldenLayout.destroy();
    }
  }

  /**
   * Initialize GoldenLayout with the default layout configuration
   */
  private initializeGoldenLayout(): void {
    const hostElement = this.goldenLayoutContainer.nativeElement;

    // Create GoldenLayout instance
    this.goldenLayout = new GoldenLayout(
      hostElement,
      this.handleBindComponent.bind(this),
      this.handleUnbindComponent.bind(this)
    );

    // Configure GoldenLayout
    this.goldenLayout.resizeWithContainerAutomatically = true;

    // Debounce layout saves to prevent saving during rapid changes (like dragging)
    this.layoutSave$
      .pipe(
        debounceTime(500), // Wait 500ms after last change before saving
        takeUntil(this.destroy$)
      )
      .subscribe(() => {
        try {
          // Don't save while a panel is maximized - the layout structure is temporary
          if (this.goldenLayout.maximisedStack) {
            return;
          }

          const config = this.goldenLayout.saveLayout();
          // Only save if we have a valid root with content
          if (config && config.root && config.root.content && config.root.content.length > 0) {
            this.userPreferences.saveGoldenLayoutConfig(config);
          }
        } catch (e) {
          console.warn('Failed to save GoldenLayout config:', e);
        }
      });

    // Listen for state changes to persist layout (debounced)
    this.goldenLayout.on('stateChanged', () => {
      this.layoutSave$.next();
    });

    // Load saved layout or use default
    // Wrap in try-catch to handle corrupted saved layouts
    let layoutConfig = this.getDefaultLayoutConfig();
    try {
      const savedLayout = this.userPreferences.loadGoldenLayoutConfig();
      if (savedLayout && savedLayout.root) {
        layoutConfig = savedLayout;
      }
    } catch (e) {
      console.warn('Failed to load saved GoldenLayout config, using default:', e);
      this.userPreferences.clearGoldenLayoutConfig();
    }

    try {
      this.goldenLayout.loadLayout(layoutConfig);
    } catch (e) {
      console.error('Failed to load GoldenLayout config, clearing and retrying with default:', e);
      this.userPreferences.clearGoldenLayoutConfig();
      this.goldenLayout.loadLayout(this.getDefaultLayoutConfig());
    }

    // Update host bounding rect for virtual positioning
    this.updateHostBoundingRect();
  }

  /**
   * Handle GoldenLayout bind component event
   */
  private handleBindComponent(
    container: ComponentContainer,
    itemConfig: ResolvedComponentItemConfig
  ): ComponentContainer.BindableComponent {
    const componentTypeName = itemConfig.componentType as string;
    const componentState = itemConfig.componentState as any;

    // Create the panel with Angular component
    const panelRef = this.createPanel(componentTypeName, componentState);

    // Store reference for cleanup
    this.panelRefMap.set(container, panelRef);

    // Set up virtual component positioning
    container.virtualRectingRequiredEvent = () => {
      this.updateHostBoundingRect();
      this.positionElement(container, panelRef.element);
    };

    container.virtualVisibilityChangeRequiredEvent = (_, visible) => {
      panelRef.element.style.display = visible ? '' : 'none';
    };

    container.virtualZIndexChangeRequiredEvent = (_, _logicalZIndex, defaultZIndex) => {
      panelRef.element.style.zIndex = defaultZIndex;
    };

    // Append element to the host
    this.goldenLayoutContainer.nativeElement.appendChild(panelRef.element);

    // Apply initial positioning
    this.updateHostBoundingRect();
    this.positionElement(container, panelRef.element);

    return {
      component: panelRef.contentRef?.instance,
      virtual: true
    };
  }

  /**
   * Handle GoldenLayout unbind component event
   */
  private handleUnbindComponent(container: ComponentContainer): void {
    const panelRef = this.panelRefMap.get(container);
    if (panelRef) {
      panelRef.destroy();
      this.panelRefMap.delete(container);
    }
  }

  /**
   * Create a panel with Angular component wrapped in CollapsiblePanelWrapper
   */
  private createPanel(componentType: string, componentState: any): PanelRef {
    const container = document.createElement('div');
    container.className = 'gl-panel-wrapper';
    container.style.cssText = 'position: absolute; overflow: hidden; background: #252526;';

    // Get panel configuration
    const config = this.panelConfigs[componentType];
    if (!config) {
      console.warn(`Unknown component type: ${componentType}`);
      const placeholder = document.createElement('div');
      placeholder.textContent = `Unknown component: ${componentType}`;
      container.appendChild(placeholder);
      return {
        element: container,
        destroy: () => container.remove()
      };
    }

    // For chart panels, use the chartId from state to create unique panel IDs
    let panelId = config.panelId;
    let title = config.title;
    if (componentType === GL_COMPONENT_TYPES.CHART && componentState?.chartId) {
      panelId = `chart-${componentState.chartId}`;
      title = componentState.chartId === 'body-class' ? 'Vehicles by Body Class' : 'Vehicles by Year';
    }

    // Create the collapsible wrapper component
    const wrapperRef = createComponent(CollapsiblePanelWrapperComponent, {
      environmentInjector: this.environmentInjector,
      elementInjector: this.injector
    });

    // Set wrapper inputs
    wrapperRef.setInput('panelId', panelId);
    wrapperRef.setInput('title', title);
    wrapperRef.setInput('showPopOut', config.showPopOut);
    wrapperRef.setInput('defaultCollapsed', config.defaultCollapsed);
    wrapperRef.setInput('isPoppedOut', this.isPanelPoppedOut(panelId));

    // Subscribe to wrapper outputs
    wrapperRef.instance.popOutClick
      .pipe(takeUntil(this.destroy$))
      .subscribe((id: string) => this.popOutPanel(id, config.panelType));

    // Create the content component
    let contentRef: ComponentRef<any> | undefined;

    switch (componentType) {
      case GL_COMPONENT_TYPES.QUERY_CONTROL:
        contentRef = this.createQueryControlComponent();
        break;

      case GL_COMPONENT_TYPES.PICKER:
        contentRef = this.createPickerComponent();
        break;

      case GL_COMPONENT_TYPES.STATISTICS:
        contentRef = this.createStatisticsComponent(componentState);
        break;

      case GL_COMPONENT_TYPES.DOCKVIEW_STATISTICS:
        contentRef = this.createDockviewStatisticsComponent(componentState);
        break;

      case GL_COMPONENT_TYPES.CHART:
        contentRef = this.createChartComponent(componentState);
        break;

      case GL_COMPONENT_TYPES.RESULTS_TABLE:
        contentRef = this.createResultsTableComponent();
        break;
    }

    // Attach wrapper to Angular's application ref
    this.appRef.attachView(wrapperRef.hostView);

    // Get the wrapper element
    const wrapperElement = wrapperRef.location.nativeElement as HTMLElement;
    wrapperElement.style.cssText = 'height: 100%; width: 100%; display: flex; flex-direction: column;';

    // If we have content, project it into the wrapper's ng-content
    if (contentRef) {
      this.appRef.attachView(contentRef.hostView);
      const contentElement = contentRef.location.nativeElement as HTMLElement;

      // Find the panel-content div inside the wrapper and append content to it
      // We need to wait for the wrapper to be rendered, so we use a small timeout
      setTimeout(() => {
        const panelContent = wrapperElement.querySelector('.panel-content');
        if (panelContent) {
          panelContent.appendChild(contentElement);
        } else {
          // Fallback: append directly to wrapper
          wrapperElement.appendChild(contentElement);
        }
      }, 0);
    }

    container.appendChild(wrapperElement);

    return {
      element: container,
      wrapperRef,
      contentRef,
      destroy: () => {
        container.remove();
        if (contentRef) {
          this.appRef.detachView(contentRef.hostView);
          contentRef.destroy();
        }
        this.appRef.detachView(wrapperRef.hostView);
        wrapperRef.destroy();
      }
    };
  }

  /**
   * Create Query Control component
   */
  private createQueryControlComponent(): ComponentRef<QueryControlComponent> {
    const componentRef = createComponent(QueryControlComponent, {
      environmentInjector: this.environmentInjector,
      elementInjector: this.injector
    });

    // Set inputs
    componentRef.setInput('domainConfig', this.domainConfig);

    // Subscribe to outputs
    componentRef.instance.urlParamsChange
      .pipe(takeUntil(this.destroy$))
      .subscribe((params: Params) => this.onUrlParamsChange(params));

    componentRef.instance.clearAllFilters
      .pipe(takeUntil(this.destroy$))
      .subscribe(() => this.onClearAllFilters());

    return componentRef;
  }

  /**
   * Create Picker component
   */
  private createPickerComponent(): ComponentRef<BasePickerComponent<any>> {
    const componentRef = createComponent(BasePickerComponent, {
      environmentInjector: this.environmentInjector,
      elementInjector: this.injector
    });

    // Set inputs
    componentRef.setInput('configId', this.pickerConfigId);

    // Subscribe to outputs
    componentRef.instance.selectionChange
      .pipe(takeUntil(this.destroy$))
      .subscribe((event: any) => this.onPickerSelectionChangeAndUpdateUrl(event));

    return componentRef;
  }

  /**
   * Create Statistics component
   */
  private createStatisticsComponent(state: any): ComponentRef<StatisticsPanel2Component> {
    const componentRef = createComponent(StatisticsPanel2Component, {
      environmentInjector: this.environmentInjector,
      elementInjector: this.injector
    });

    const chartIds = state?.chartIds || ['manufacturer', 'top-models'];

    // Set inputs
    componentRef.setInput('domainConfig', this.domainConfig);
    componentRef.setInput('chartIds', chartIds);
    componentRef.setInput('isPanelPoppedOut', this.isPanelPoppedOut.bind(this));
    componentRef.setInput('poppedOutPanels$', this.poppedOutPanels$.asObservable());

    // Subscribe to outputs
    componentRef.instance.chartPopOut
      .pipe(takeUntil(this.destroy$))
      .subscribe((chartId: string) => this.onChartPopOut(chartId));

    return componentRef;
  }

  /**
   * Create Dockview Statistics component
   */
  private createDockviewStatisticsComponent(state: any): ComponentRef<DockviewStatisticsPanelComponent> {
    const componentRef = createComponent(DockviewStatisticsPanelComponent, {
      environmentInjector: this.environmentInjector,
      elementInjector: this.injector
    });

    const chartIds = state?.chartIds || ['manufacturer', 'top-models'];

    // Set inputs
    componentRef.setInput('domainConfig', this.domainConfig);
    componentRef.setInput('chartIds', chartIds);
    componentRef.setInput('isPanelPoppedOut', this.isPanelPoppedOut.bind(this));
    componentRef.setInput('poppedOutPanels$', this.poppedOutPanels$.asObservable());

    // Subscribe to outputs
    componentRef.instance.chartPopOut
      .pipe(takeUntil(this.destroy$))
      .subscribe((chartId: string) => this.onDockviewChartPopOut(chartId));

    return componentRef;
  }

  /**
   * Create Chart component
   */
  private createChartComponent(state: any): ComponentRef<BaseChartComponent> | undefined {
    const chartId = state?.chartId || 'body-class';
    const dataSource = this.getChartDataSource(chartId);

    if (!dataSource) {
      console.warn(`Chart data source not found: ${chartId}`);
      return undefined;
    }

    const componentRef = createComponent(BaseChartComponent, {
      environmentInjector: this.environmentInjector,
      elementInjector: this.injector
    });

    // Set inputs
    componentRef.setInput('dataSource', dataSource);

    // Subscribe to statistics and highlights observables
    this.resourceService.statistics$
      .pipe(takeUntil(this.destroy$))
      .subscribe(stats => {
        componentRef.setInput('statistics', stats);
      });

    this.resourceService.highlights$
      .pipe(takeUntil(this.destroy$))
      .subscribe(highlights => {
        componentRef.setInput('highlights', highlights);
      });

    // Subscribe to outputs
    componentRef.instance.chartClick
      .pipe(takeUntil(this.destroy$))
      .subscribe((event: any) => this.onStandaloneChartClick(event, dataSource));

    return componentRef;
  }

  /**
   * Create Results Table component
   */
  private createResultsTableComponent(): ComponentRef<DynamicResultsTableComponent> {
    const componentRef = createComponent(DynamicResultsTableComponent, {
      environmentInjector: this.environmentInjector,
      elementInjector: this.injector
    });

    // Set inputs
    componentRef.setInput('domainConfig', this.domainConfig);

    return componentRef;
  }

  /**
   * Position an element within its GoldenLayout container
   */
  private positionElement(container: ComponentContainer, element: HTMLElement): void {
    const containerBounds = container.element.getBoundingClientRect();

    // Calculate position relative to host, accounting for scroll
    const hostElement = this.goldenLayoutContainer.nativeElement;
    const left = containerBounds.left - this.hostBoundingClientRect.left + hostElement.scrollLeft;
    const top = containerBounds.top - this.hostBoundingClientRect.top + hostElement.scrollTop;

    element.style.left = `${left}px`;
    element.style.top = `${top}px`;
    element.style.width = `${containerBounds.width}px`;
    element.style.height = `${containerBounds.height}px`;
  }

  /**
   * Update the host bounding rect for positioning calculations
   */
  private updateHostBoundingRect(): void {
    this.hostBoundingClientRect = this.goldenLayoutContainer.nativeElement.getBoundingClientRect();
  }

  /**
   * Get the default layout configuration for GoldenLayout
   */
  private getDefaultLayoutConfig(): LayoutConfig {
    return {
      root: {
        type: ItemType.column,
        content: [
          {
            type: ItemType.row,
            content: [
              {
                type: 'component',
                componentType: GL_COMPONENT_TYPES.QUERY_CONTROL,
                title: 'Query Control',
                isClosable: false
              }
            ],
            height: 15
          },
          {
            type: ItemType.row,
            content: [
              {
                type: ItemType.stack,
                content: [
                  {
                    type: 'component',
                    componentType: GL_COMPONENT_TYPES.STATISTICS,
                    title: 'Statistics',
                    componentState: { chartIds: ['manufacturer', 'top-models'] }
                  },
                  {
                    type: 'component',
                    componentType: GL_COMPONENT_TYPES.DOCKVIEW_STATISTICS,
                    title: 'Dockview Statistics',
                    componentState: { chartIds: ['manufacturer', 'top-models'] }
                  }
                ],
                width: 50
              },
              {
                type: ItemType.column,
                content: [
                  {
                    type: 'component',
                    componentType: GL_COMPONENT_TYPES.CHART,
                    title: 'Vehicles by Body Class',
                    componentState: { chartId: 'body-class' }
                  },
                  {
                    type: 'component',
                    componentType: GL_COMPONENT_TYPES.CHART,
                    title: 'Vehicles by Year',
                    componentState: { chartId: 'year' }
                  }
                ],
                width: 50
              }
            ],
            height: 45
          },
          {
            type: ItemType.row,
            content: [
              {
                type: 'component',
                componentType: GL_COMPONENT_TYPES.PICKER,
                title: 'Manufacturer-Model Picker',
                width: 30
              },
              {
                type: 'component',
                componentType: GL_COMPONENT_TYPES.RESULTS_TABLE,
                title: 'Results Table',
                width: 70
              }
            ],
            height: 40
          }
        ]
      },
      header: {
        popout: false, // Disable built-in popout, we use our own PopOutManagerService
        maximise: false // Disable maximize - has issues with virtual component positioning
      }
    };
  }

  // ============================================================================
  // Panel Management (kept for popout compatibility)
  // ============================================================================

  isPanelPoppedOut(panelId: string): boolean {
    return this.popOutManager.isPoppedOut(panelId);
  }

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
      // Update the observable to notify child components
      const currentPanels = new Set(this.poppedOutPanels$.value);
      currentPanels.add(panelId);
      this.poppedOutPanels$.next(currentPanels);
    }
    this.cdr.markForCheck();
  }

  onDockviewChartPopOut(chartId: string): void {
    const panelId = `dockview-chart-${chartId}`;
    if (this.popOutManager.openPopOut(panelId, 'chart')) {
      // Update the observable to notify child components
      const currentPanels = new Set(this.poppedOutPanels$.value);
      currentPanels.add(panelId);
      this.poppedOutPanels$.next(currentPanels);
    }
    this.cdr.markForCheck();
  }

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
    const paramName = 'modelCombos';
    await this.urlStateService.setParams({
      [paramName]: event.urlValue || null,
      page: 1
    });
  }

  /**
   * Reset layout to default configuration
   */
  resetLayout(): void {
    this.userPreferences.clearGoldenLayoutConfig();
    this.goldenLayout.loadLayout(this.getDefaultLayoutConfig());
  }
}
