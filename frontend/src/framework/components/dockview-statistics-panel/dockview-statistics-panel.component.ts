/**
 * Dockview Statistics Panel Component
 *
 * Renders statistical charts inside a Dockview container with
 * draggable, resizable, and tabbable panels.
 *
 * Framework Component
 */

import {
  AfterViewInit,
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  ElementRef,
  EventEmitter,
  HostListener,
  Input,
  NgZone,
  OnDestroy,
  OnInit,
  Output,
  ViewChild,
  ViewChildren,
  ViewEncapsulation,
  QueryList
} from '@angular/core';
import { Observable, Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';

import { createDockview, DockviewApi, IContentRenderer, themeDark } from 'dockview-core';
import { DomainConfig } from '../../models/domain-config.interface';
import { PopOutMessageType } from '../../models/popout.interface';
import { PopOutContextService } from '../../services/popout-context.service';
import { ResourceManagementService } from '../../services/resource-management.service';
import { UrlStateService } from '../../services/url-state.service';
import { DomainConfigRegistry } from '../../services/domain-config-registry.service';
import { ChartDataSource, BaseChartComponent } from '../base-chart/base-chart.component';

/**
 * Dockview Statistics Panel Component
 *
 * Renders charts in a dockview container with tabbed/split panel support.
 *
 * @example
 * ```html
 * <app-dockview-statistics-panel
 *   [domainConfig]="domainConfig"
 *   [chartIds]="['manufacturer', 'top-models']">
 * </app-dockview-statistics-panel>
 * ```
 */
@Component({
  selector: 'app-dockview-statistics-panel',
  standalone: true,
  templateUrl: './dockview-statistics-panel.component.html',
  styleUrls: ['./dockview-statistics-panel.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  imports: [BaseChartComponent]
})
export class DockviewStatisticsPanelComponent implements OnInit, AfterViewInit, OnDestroy {

  private readonly destroy$ = new Subject<void>();
  private dockviewApi: DockviewApi | null = null;

  @ViewChild('dockviewContainer', { static: true })
  dockviewContainer!: ElementRef<HTMLDivElement>;

  @ViewChildren('chartElement')
  chartElements!: QueryList<ElementRef<HTMLDivElement>>;

  // ============================================================================
  // Inputs
  // ============================================================================

  @Input({ required: true }) domainConfig!: DomainConfig<any, any, any>;

  /**
   * Chart IDs to display in dockview panels
   */
  @Input() chartIds: string[] = ['manufacturer', 'top-models'];

  /**
   * Function to check if a panel is popped out.
   * Uses dockview-chart- prefix for chart panel IDs.
   */
  @Input() isPanelPoppedOut: (panelId: string) => boolean = () => false;

  /**
   * Observable of popped out panel IDs for reactive updates
   * When this emits, we trigger change detection to update the view
   */
  @Input() poppedOutPanels$?: Observable<Set<string>>;

  // ============================================================================
  // Outputs
  // ============================================================================

  @Output() chartClicked = new EventEmitter<{
    event: { value: string; isHighlightMode: boolean };
    dataSource: ChartDataSource;
  }>();

  @Output() chartPopOut = new EventEmitter<string>();

  // ============================================================================
  // State
  // ============================================================================

  /**
   * Current statistics from resource service
   */
  statistics: any = null;

  /**
   * Current highlights from resource service
   */
  highlights: any = {};

  /**
   * Map of chartId to title
   */
  chartTitles: Map<string, string> = new Map();

  /**
   * Map of chartId to DOM element for Dockview panel creation
   */
  private chartElementsMap: Map<string, HTMLElement> = new Map();

  constructor(
    private readonly resourceService: ResourceManagementService<any, any, any>,
    private readonly urlState: UrlStateService,
    private readonly popOutContext: PopOutContextService,
    private readonly cdr: ChangeDetectorRef,
    private readonly ngZone: NgZone,
    private readonly domainRegistry: DomainConfigRegistry
  ) {}

  // ============================================================================
  // Lifecycle
  // ============================================================================

  ngOnInit(): void {
    // If domainConfig not provided via @Input (e.g., in popout), get from registry
    if (!this.domainConfig) {
      this.domainConfig = this.domainRegistry.getActive();
    }

    console.log('[DockviewStats] ngOnInit - domainConfig:', this.domainConfig);
    console.log('[DockviewStats] ngOnInit - chartDataSources:', this.domainConfig.chartDataSources);
    console.log('[DockviewStats] ngOnInit - chartIds:', this.chartIds);

    // Initialize chart titles
    this.chartIds.forEach(chartId => {
      const dataSource = this.domainConfig.chartDataSources?.[chartId];
      console.log('[DockviewStats] Chart', chartId, 'dataSource:', dataSource);
      if (dataSource) {
        this.chartTitles.set(chartId, dataSource.getTitle());
      }
    });

    // Subscribe to statistics updates
    this.resourceService.statistics$
      .pipe(takeUntil(this.destroy$))
      .subscribe(stats => {
        this.statistics = stats;
        this.cdr.markForCheck();
      });

    // Subscribe to highlights updates
    this.resourceService.highlights$
      .pipe(takeUntil(this.destroy$))
      .subscribe(highlights => {
        this.highlights = highlights;
        this.cdr.markForCheck();
      });

    // Subscribe to popped out panels changes to update Dockview layout
    if (this.poppedOutPanels$) {
      this.poppedOutPanels$
        .pipe(takeUntil(this.destroy$))
        .subscribe(() => {
          this.updateDockviewPanels();
          this.cdr.markForCheck();
        });
    }
  }

  ngAfterViewInit(): void {
    // Give Angular time to render chart components
    // Using a longer delay to ensure charts are fully initialized
    setTimeout(() => {
      this.initializeDockview();
    }, 100);
  }

  /**
   * Handle custom panel-resize events dispatched when CollapsiblePanelWrapper is resized
   * Recalculates Dockview layout to fill new container dimensions
   */
  @HostListener('window:panel-resize')
  onPanelResize(): void {
    if (this.dockviewApi) {
      const container = this.dockviewContainer.nativeElement;
      const rect = container.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        this.dockviewApi.layout(rect.width, rect.height);
      }
    }
  }

  /**
   * Handle window resize events
   */
  @HostListener('window:resize')
  onWindowResize(): void {
    this.onPanelResize();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();

    // Dispose dockview
    if (this.dockviewApi) {
      this.dockviewApi.dispose();
    }
  }

  // ============================================================================
  // Dockview Setup
  // ============================================================================

  private initializeDockview(): void {
    const container = this.dockviewContainer.nativeElement;

    console.log('[DockviewStats] Initializing dockview');
    console.log('[DockviewStats] Container:', container);
    console.log('[DockviewStats] chartIds:', this.chartIds);
    console.log('[DockviewStats] chartElements count:', this.chartElements?.length);

    // Build chart elements map (stored at class level for reuse)
    this.chartElementsMap.clear();
    this.chartElements.forEach(el => {
      const chartId = el.nativeElement.getAttribute('data-chart-id');
      console.log('[DockviewStats] Found chart element:', chartId);
      if (chartId) {
        this.chartElementsMap.set(chartId, el.nativeElement);
      }
    });

    // Create dockview instance
    // Note: disableFloatingGroups prevents conflicts with our custom PopOutManagerService
    // See popout-considerations.md for details
    this.dockviewApi = createDockview(container, {
      disableFloatingGroups: true,
      theme: themeDark,
      createComponent: (options): IContentRenderer => {
        const chartId = options.id;
        const chartElement = this.chartElementsMap.get(chartId);

        // Create a wrapper element for the panel content
        const wrapper = document.createElement('div');
        wrapper.className = 'dockview-chart-content';
        wrapper.style.width = '100%';
        wrapper.style.height = '100%';
        wrapper.style.overflow = 'hidden';

        // Move the chart element into the wrapper
        if (chartElement) {
          chartElement.style.display = 'block';
          wrapper.appendChild(chartElement);
        }

        return {
          element: wrapper,
          init: () => {},
          dispose: () => {
            // Move chart element back to hidden container on dispose
            if (chartElement) {
              const hiddenContainer = document.querySelector('.charts-hidden-container');
              if (hiddenContainer) {
                hiddenContainer.appendChild(chartElement);
                chartElement.style.display = 'none';
              }
            }
          }
        };
      }
    });

    // Add panels for charts that are not popped out
    this.addVisiblePanels();

    // Force layout calculation after panels are added
    const rect = container.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      this.dockviewApi!.layout(rect.width, rect.height);
    }

    this.cdr.markForCheck();

    // Dispatch panel-resize event after layout settles so Plotly charts resize
    setTimeout(() => {
      window.dispatchEvent(new CustomEvent('panel-resize'));
    }, 150);
  }

  /**
   * Add Dockview panels for charts that are not currently popped out
   */
  private addVisiblePanels(): void {
    if (!this.dockviewApi) return;

    const visibleCharts = this.chartIds.filter(id => !this.isChartPoppedOut(id));
    let firstPanelId: string | null = null;

    visibleCharts.forEach((chartId, index) => {
      const title = this.chartTitles.get(chartId) || chartId;

      if (index === 0) {
        // First panel - add normally
        this.dockviewApi!.addPanel({
          id: chartId,
          title: title,
          component: 'chart'
        });
        firstPanelId = chartId;
      } else if (firstPanelId) {
        // Subsequent panels - add to the right of the first panel
        this.dockviewApi!.addPanel({
          id: chartId,
          title: title,
          component: 'chart',
          position: {
            referencePanel: firstPanelId,
            direction: 'right'
          }
        });
      }
    });
  }

  /**
   * Update Dockview panels when popout state changes
   * Removes panels for popped-out charts, adds panels for returned charts
   */
  private updateDockviewPanels(): void {
    if (!this.dockviewApi) return;

    const container = this.dockviewContainer.nativeElement;

    // Get current panels in Dockview
    const currentPanelIds = new Set<string>();
    this.dockviewApi.panels.forEach(panel => {
      currentPanelIds.add(panel.id);
    });

    // Determine which charts should be visible
    const visibleChartIds = this.chartIds.filter(id => !this.isChartPoppedOut(id));
    const visibleSet = new Set(visibleChartIds);

    // Remove panels that are now popped out
    currentPanelIds.forEach(panelId => {
      if (!visibleSet.has(panelId)) {
        const panel = this.dockviewApi!.getPanel(panelId);
        if (panel) {
          this.dockviewApi!.removePanel(panel);
        }
      }
    });

    // Add panels that have returned from popout
    visibleChartIds.forEach((chartId, index) => {
      if (!currentPanelIds.has(chartId)) {
        const title = this.chartTitles.get(chartId) || chartId;
        const existingPanels = this.dockviewApi!.panels;

        if (existingPanels.length === 0) {
          // No panels exist, add as first panel
          this.dockviewApi!.addPanel({
            id: chartId,
            title: title,
            component: 'chart'
          });
        } else {
          // Add to the right of the last existing panel
          const lastPanel = existingPanels[existingPanels.length - 1];
          this.dockviewApi!.addPanel({
            id: chartId,
            title: title,
            component: 'chart',
            position: {
              referencePanel: lastPanel.id,
              direction: 'right'
            }
          });
        }
      }
    });

    // Force layout recalculation
    const rect = container.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      this.dockviewApi.layout(rect.width, rect.height);
    }

    // Dispatch panel-resize event after layout settles so Plotly charts resize
    setTimeout(() => {
      window.dispatchEvent(new CustomEvent('panel-resize'));
    }, 50);
  }

  // ============================================================================
  // Event Handlers
  // ============================================================================

  /**
   * Handle chart click
   */
  onChartClick(event: { value: string; isHighlightMode: boolean }, chartId: string): void {
    const dataSource = this.domainConfig.chartDataSources?.[chartId];
    if (!dataSource) return;

    // Delegate URL param generation to the data source
    const newParams = dataSource.toUrlParams(event.value, event.isHighlightMode);

    // Update URL (either directly or via pop-out message)
    if (this.popOutContext.isInPopOut()) {
      this.popOutContext.sendMessage({
        type: PopOutMessageType.URL_PARAMS_CHANGED,
        payload: { params: newParams },
        timestamp: Date.now()
      });
    } else {
      this.urlState.setParams(newParams);
    }
  }

  /**
   * Handle chart pop-out request
   */
  onChartPopOut(chartId: string): void {
    this.chartPopOut.emit(chartId);
  }

  /**
   * Get data source for a chart ID
   */
  getDataSource(chartId: string): ChartDataSource | undefined {
    return this.domainConfig.chartDataSources?.[chartId];
  }

  /**
   * Check if a chart is popped out (uses chart- prefix to match automobile-discover)
   */
  isChartPoppedOut(chartId: string): boolean {
    return this.isPanelPoppedOut(`chart-${chartId}`);
  }
}
