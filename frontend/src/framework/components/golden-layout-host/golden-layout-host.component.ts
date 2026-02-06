import {
  AfterViewInit,
  ApplicationRef,
  ChangeDetectionStrategy,
  Component,
  ComponentRef,
  ElementRef,
  EventEmitter,
  Input,
  OnDestroy,
  Output,
  ViewChild,
  ViewContainerRef
} from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  ComponentContainer,
  GoldenLayout,
  LayoutConfig,
  ResolvedLayoutConfig,
  ResolvedComponentItemConfig,
  RowOrColumnItemConfig,
  StackItemConfig,
  ComponentItemConfig,
  JsonValue
} from 'golden-layout';
import { GoldenLayoutComponentService } from '../../services/golden-layout.service';

/**
 * Map to track component refs by their container
 */
type ComponentRefMap = Map<ComponentContainer, ComponentRef<any>>;

/**
 * GoldenLayout Host Component
 *
 * This component hosts a GoldenLayout instance and manages Angular component
 * lifecycle within the layout. It uses the "Virtual with Application Ref" approach
 * for optimal performance and proper Angular integration.
 *
 * Features:
 * - Dynamic panel registration and creation
 * - Proper Angular change detection integration
 * - Support for saving/loading layouts
 * - Pop-out window support via native GoldenLayout popouts
 *
 * Usage:
 * ```html
 * <app-golden-layout-host
 *   [layoutConfig]="myLayoutConfig"
 *   (layoutChanged)="onLayoutChanged($event)">
 * </app-golden-layout-host>
 * ```
 */
@Component({
  selector: 'app-golden-layout-host',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="golden-layout-host" #goldenLayoutHost>
      <ng-container #componentContainer></ng-container>
    </div>
  `,
  styles: [`
    :host {
      display: block;
      width: 100%;
      height: 100%;
    }

    .golden-layout-host {
      width: 100%;
      height: 100%;
      position: relative;
    }
  `],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class GoldenLayoutHostComponent implements AfterViewInit, OnDestroy {
  @ViewChild('goldenLayoutHost', { static: true }) hostElement!: ElementRef<HTMLElement>;
  @ViewChild('componentContainer', { read: ViewContainerRef, static: true }) componentContainer!: ViewContainerRef;

  @Input({ required: true }) layoutConfig!: LayoutConfig;
  @Output() layoutChanged = new EventEmitter<ResolvedLayoutConfig>();
  @Output() stateChanged = new EventEmitter<ResolvedLayoutConfig>();

  private goldenLayout!: GoldenLayout;
  private componentRefMap: ComponentRefMap = new Map();
  private isDestroyed = false;
  private hostBoundingClientRect!: DOMRect;

  constructor(
    private componentService: GoldenLayoutComponentService,
    private appRef: ApplicationRef
  ) {}

  ngAfterViewInit(): void {
    if (!this.layoutConfig) {
      console.warn('GoldenLayoutHost: No layout config provided');
      return;
    }

    this.initializeGoldenLayout();
  }

  ngOnDestroy(): void {
    this.isDestroyed = true;
    this.destroyAllComponents();
    if (this.goldenLayout) {
      this.goldenLayout.destroy();
    }
  }

  /**
   * Get the GoldenLayout instance for external access
   */
  getGoldenLayout(): GoldenLayout {
    return this.goldenLayout;
  }

  /**
   * Save the current layout configuration
   */
  saveLayout(): ResolvedLayoutConfig {
    return this.goldenLayout.saveLayout();
  }

  /**
   * Load a new layout configuration
   */
  loadLayout(config: LayoutConfig): void {
    this.destroyAllComponents();
    this.goldenLayout.loadLayout(config);
  }

  /**
   * Add a new component to the layout
   */
  addComponent(
    componentTypeName: string,
    title: string,
    componentState?: JsonValue,
    locationSelector?: RowOrColumnItemConfig | StackItemConfig
  ): void {
    const itemConfig: ComponentItemConfig = {
      type: 'component',
      componentType: componentTypeName,
      title,
      componentState
    };

    if (locationSelector) {
      // Add to specific location
      this.goldenLayout.addItemAtLocation(itemConfig, [{ typeId: 0 }]);
    } else {
      // Add to root
      this.goldenLayout.addItem(itemConfig);
    }
  }

  private initializeGoldenLayout(): void {
    const hostElement = this.hostElement.nativeElement;

    this.goldenLayout = new GoldenLayout(
      hostElement,
      this.handleBindComponent.bind(this),
      this.handleUnbindComponent.bind(this)
    );

    // Set up virtual component rendering
    this.goldenLayout.resizeWithContainerAutomatically = true;

    // Listen for state changes
    this.goldenLayout.on('stateChanged', () => {
      if (!this.isDestroyed) {
        const config = this.goldenLayout.saveLayout();
        this.stateChanged.emit(config);
      }
    });

    // Load the initial layout
    this.goldenLayout.loadLayout(this.layoutConfig);

    // Update host bounding rect for virtual positioning
    this.updateHostBoundingRect();
  }

  private handleBindComponent(
    container: ComponentContainer,
    itemConfig: ResolvedComponentItemConfig
  ): ComponentContainer.BindableComponent {
    const componentTypeName = itemConfig.componentType;

    if (typeof componentTypeName !== 'string') {
      throw new Error('GoldenLayout: componentType must be a string');
    }

    // Create the Angular component
    const componentRef = this.componentService.createComponent(
      componentTypeName,
      container,
      itemConfig.componentState
    );

    if (!componentRef) {
      throw new Error(`GoldenLayout: Failed to create component '${componentTypeName}'`);
    }

    // Store reference for cleanup
    this.componentRefMap.set(container, componentRef);

    // Attach the component view to Angular's application ref
    this.appRef.attachView(componentRef.hostView);

    // Get the root element
    const element = componentRef.location.nativeElement as HTMLElement;

    // Set up virtual component positioning
    container.virtualRectingRequiredEvent = (container, width, height) => {
      this.handleVirtualRectingRequired(container, componentRef, width, height);
    };

    container.virtualVisibilityChangeRequiredEvent = (container, visible) => {
      this.handleVirtualVisibilityChange(componentRef, visible);
    };

    container.virtualZIndexChangeRequiredEvent = (container, logicalZIndex, defaultZIndex) => {
      this.handleVirtualZIndexChange(componentRef, defaultZIndex);
    };

    // Append element to the host
    this.hostElement.nativeElement.appendChild(element);

    // Apply initial positioning
    this.updateHostBoundingRect();
    this.positionComponent(container, componentRef);

    return {
      component: componentRef.instance,
      virtual: true
    };
  }

  private handleUnbindComponent(container: ComponentContainer): void {
    const componentRef = this.componentRefMap.get(container);
    if (componentRef) {
      // Remove from DOM
      const element = componentRef.location.nativeElement as HTMLElement;
      element.remove();

      // Detach from Angular
      this.appRef.detachView(componentRef.hostView);
      componentRef.destroy();

      // Remove from map
      this.componentRefMap.delete(container);
    }
  }

  private handleVirtualRectingRequired(
    container: ComponentContainer,
    componentRef: ComponentRef<any>,
    width: number,
    height: number
  ): void {
    this.positionComponent(container, componentRef);
  }

  private handleVirtualVisibilityChange(
    componentRef: ComponentRef<any>,
    visible: boolean
  ): void {
    const element = componentRef.location.nativeElement as HTMLElement;
    element.style.display = visible ? '' : 'none';
  }

  private handleVirtualZIndexChange(
    componentRef: ComponentRef<any>,
    zIndex: string
  ): void {
    const element = componentRef.location.nativeElement as HTMLElement;
    element.style.zIndex = zIndex;
  }

  private positionComponent(
    container: ComponentContainer,
    componentRef: ComponentRef<any>
  ): void {
    const element = componentRef.location.nativeElement as HTMLElement;
    const containerBounds = container.element.getBoundingClientRect();

    // Calculate position relative to host
    const left = containerBounds.left - this.hostBoundingClientRect.left;
    const top = containerBounds.top - this.hostBoundingClientRect.top;

    element.style.position = 'absolute';
    element.style.left = `${left}px`;
    element.style.top = `${top}px`;
    element.style.width = `${containerBounds.width}px`;
    element.style.height = `${containerBounds.height}px`;
  }

  private updateHostBoundingRect(): void {
    this.hostBoundingClientRect = this.hostElement.nativeElement.getBoundingClientRect();
  }

  private destroyAllComponents(): void {
    this.componentRefMap.forEach((componentRef, container) => {
      const element = componentRef.location.nativeElement as HTMLElement;
      element.remove();
      this.appRef.detachView(componentRef.hostView);
      componentRef.destroy();
    });
    this.componentRefMap.clear();
  }
}
