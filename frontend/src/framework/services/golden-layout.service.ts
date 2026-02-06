import { Injectable, Type, Injector, ComponentRef, createComponent, EnvironmentInjector } from '@angular/core';
import { ComponentContainer, JsonValue } from 'golden-layout';

/**
 * Injection token for GoldenLayout ComponentContainer
 * Components can inject this to access their container
 */
export const GOLDEN_LAYOUT_CONTAINER = 'GoldenLayoutContainer';

/**
 * Injection token for GoldenLayout component state
 */
export const GOLDEN_LAYOUT_COMPONENT_STATE = 'GoldenLayoutComponentState';

/**
 * Interface for components that can receive GoldenLayout container
 */
export interface GoldenLayoutComponent {
  container?: ComponentContainer;
  componentState?: JsonValue;
}

/**
 * Registration info for a GoldenLayout component type
 */
interface ComponentTypeRegistration {
  componentType: Type<any>;
}

/**
 * Service for registering and creating Angular components within GoldenLayout.
 *
 * This service acts as a bridge between GoldenLayout's component system and
 * Angular's dependency injection and component creation mechanisms.
 *
 * Usage:
 * 1. Register component types in your module/component initialization
 * 2. GoldenLayout will call createComponent when panels are created
 * 3. Components can inject GOLDEN_LAYOUT_CONTAINER to access their container
 */
@Injectable({
  providedIn: 'root'
})
export class GoldenLayoutComponentService {
  private componentTypeMap = new Map<string, ComponentTypeRegistration>();

  constructor(
    private injector: Injector,
    private environmentInjector: EnvironmentInjector
  ) {}

  /**
   * Register a component type that can be used in GoldenLayout
   * @param name Unique name for this component type (used in layout config)
   * @param componentType The Angular component class
   */
  registerComponentType(name: string, componentType: Type<any>): void {
    this.componentTypeMap.set(name, { componentType });
  }

  /**
   * Get all registered component type names
   */
  getRegisteredComponentTypeNames(): string[] {
    return Array.from(this.componentTypeMap.keys());
  }

  /**
   * Check if a component type is registered
   */
  isComponentTypeRegistered(name: string): boolean {
    return this.componentTypeMap.has(name);
  }

  /**
   * Create a component instance for GoldenLayout
   * Called by GoldenLayout when a panel needs to be created
   *
   * @param container The GoldenLayout ComponentContainer
   * @param componentState Optional state passed to the component
   * @returns ComponentRef for the created component
   */
  createComponent(
    componentTypeName: string,
    container: ComponentContainer,
    componentState?: JsonValue
  ): ComponentRef<any> | undefined {
    const registration = this.componentTypeMap.get(componentTypeName);
    if (!registration) {
      console.error(`GoldenLayout: Component type '${componentTypeName}' not registered`);
      return undefined;
    }

    // Create a custom injector that provides the container and state
    const providers = [
      { provide: GOLDEN_LAYOUT_CONTAINER, useValue: container },
      { provide: GOLDEN_LAYOUT_COMPONENT_STATE, useValue: componentState }
    ];

    const componentRef = createComponent(registration.componentType, {
      environmentInjector: this.environmentInjector,
      elementInjector: Injector.create({
        providers,
        parent: this.injector
      })
    });

    // If the component has container/componentState properties, set them directly
    const instance = componentRef.instance as GoldenLayoutComponent;
    if (instance) {
      instance.container = container;
      instance.componentState = componentState;
    }

    return componentRef;
  }
}
