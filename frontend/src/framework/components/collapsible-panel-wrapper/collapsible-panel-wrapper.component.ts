import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  EventEmitter,
  Input,
  OnDestroy,
  OnInit,
  Output
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { CdkDragHandle } from '@angular/cdk/drag-drop';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { ButtonModule } from 'primeng/button';
import { TooltipModule } from 'primeng/tooltip';
import { UserPreferencesService } from '../../services/user-preferences.service';

/**
 * Collapsible Panel Wrapper Component (Trial 004 v2.0)
 *
 * Wraps panel content to provide collapse/expand and resize functionality with CDK drag-drop support.
 * Used in a vertical panel stack where:
 * - Panels can be collapsed to just their header (freeing vertical space)
 * - Panels can be resized by dragging the bottom edge
 * - Panels can be reordered via drag-drop (drag handle on left)
 * - Panels can be popped out to separate windows
 *
 * Enhancements in v2.0:
 * - Resize handle at bottom of panel for height adjustment
 * - Height persistence via UserPreferencesService
 * - Minimum height constraint
 */
@Component({
  selector: 'app-collapsible-panel-wrapper',
  standalone: true,
  template: `
    <div
      class="collapsible-panel"
      [class.collapsed]="isCollapsed"
      [style.height.px]="isCollapsed ? null : currentHeight">

      <!-- Panel Header with Drag Handle -->
      <div class="panel-header">
        <!-- Drag Handle (left side) -->
        <div class="drag-handle" cdkDragHandle pTooltip="Drag to reorder" tooltipPosition="right">
          <i class="pi pi-bars"></i>
        </div>

        <span class="panel-title">{{ title }}</span>

        <div class="panel-actions">
          <button
            pButton
            type="button"
            [icon]="isCollapsed ? 'pi pi-chevron-down' : 'pi pi-chevron-up'"
            class="p-button-sm p-button-text panel-btn"
            (click)="toggleCollapse()"
            [pTooltip]="isCollapsed ? 'Expand' : 'Collapse'"
            tooltipPosition="left">
          </button>
          @if (showPopOut && !isPoppedOut) {
            <button
              pButton
              type="button"
              icon="pi pi-external-link"
              class="p-button-sm p-button-text panel-btn"
              (click)="onPopOut()"
              pTooltip="Pop out to separate window"
              tooltipPosition="left">
            </button>
          }
        </div>
      </div>

      <!-- Panel Content (hidden when collapsed) -->
      @if (!isCollapsed) {
        <div class="panel-content">
          @if (!isPoppedOut) {
            <ng-content></ng-content>
          } @else {
            <div class="popout-placeholder">
              <i class="pi pi-external-link"></i>
              <span>{{ title }} is open in a separate window</span>
            </div>
          }
        </div>

        <!-- Resize Handle -->
        <div
          class="resize-handle"
          (mousedown)="startResize($event)"
          pTooltip="Drag to resize"
          tooltipPosition="bottom">
        </div>
      }
    </div>
  `,
  styles: [`
    .collapsible-panel {
      display: flex;
      flex-direction: column;
      background: #252526;
      border-radius: 4px;
      overflow: hidden;
      border: 1px solid #3c3c3c;
      min-height: fit-content;

      &.collapsed {
        /* When collapsed, panel is just the header */
        height: auto !important;
      }
    }

    .panel-header {
      display: flex;
      align-items: center;
      padding: 0.5rem 0.75rem;
      background: #2d2d2d;
      border-bottom: 1px solid #3c3c3c;
      flex-shrink: 0;
      gap: 0.5rem;
    }

    .drag-handle {
      cursor: grab;
      padding: 0.25rem;
      opacity: 0.5;
      transition: opacity 0.2s;
      display: flex;
      align-items: center;

      &:hover {
        opacity: 1;
      }

      &:active {
        cursor: grabbing;
      }

      i {
        font-size: 0.875rem;
        color: #888;
      }
    }

    .panel-title {
      flex: 1;
      font-size: 0.875rem;
      font-weight: 600;
      color: #ffffff;
    }

    .panel-actions {
      display: flex;
      gap: 0.25rem;
      align-items: center;
    }

    .panel-btn {
      opacity: 0.7;
      transition: opacity 0.2s;
      color: #ffffff !important;
      background: transparent !important;
      border: none !important;
      padding: 0.25rem !important;
      width: 24px !important;
      height: 24px !important;

      &:hover {
        opacity: 1;
        background: rgba(255, 255, 255, 0.1) !important;
      }

      ::ng-deep i {
        font-size: 0.875rem;
      }
    }

    .panel-content {
      flex: 1;
      overflow: auto;
      padding: 0.5rem;
      min-height: 50px;
    }

    .resize-handle {
      height: 6px;
      background: transparent;
      cursor: ns-resize;
      transition: background 0.2s;
      flex-shrink: 0;

      &:hover {
        background: var(--primary-color, #007bff);
        opacity: 0.5;
      }

      &:active {
        background: var(--primary-color, #007bff);
        opacity: 0.7;
      }
    }

    .popout-placeholder {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 0.75rem;
      padding: 2rem 1rem;
      background-color: #1e1e1e;
      border: 2px dashed #3c3c3c;
      border-radius: 4px;
      color: #888;
      font-style: italic;

      i {
        font-size: 1.25rem;
        color: #e8a317;
      }

      span {
        font-size: 0.875rem;
      }
    }
  `],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, CdkDragHandle, ButtonModule, TooltipModule]
})
export class CollapsiblePanelWrapperComponent implements OnInit, OnDestroy {
  @Input({ required: true }) panelId!: string;
  @Input({ required: true }) title!: string;
  @Input() showPopOut = true;
  @Input() isPoppedOut = false;
  @Input() defaultCollapsed = false;
  @Input() defaultHeight = 200;
  @Input() minHeight = 50;

  @Output() popOutClick = new EventEmitter<string>();
  @Output() collapseChange = new EventEmitter<{ panelId: string; collapsed: boolean }>();
  @Output() heightChange = new EventEmitter<number>();

  isCollapsed = false;
  currentHeight = 200;

  private destroy$ = new Subject<void>();
  private isResizing = false;

  constructor(
    private userPreferences: UserPreferencesService,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    // Initialize height from default
    this.currentHeight = this.defaultHeight;

    // Load saved collapsed state
    this.userPreferences.getCollapsedPanels()
      .pipe(takeUntil(this.destroy$))
      .subscribe(collapsedPanels => {
        if (collapsedPanels) {
          this.isCollapsed = collapsedPanels.includes(this.panelId);
        } else {
          this.isCollapsed = this.defaultCollapsed;
        }
        this.cdr.markForCheck();
      });

    // Load saved panel height
    this.userPreferences.getPanelHeights()
      .pipe(takeUntil(this.destroy$))
      .subscribe(heights => {
        if (heights && heights[this.panelId]) {
          this.currentHeight = heights[this.panelId];
        } else {
          this.currentHeight = this.defaultHeight;
        }
        this.cdr.markForCheck();
      });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  toggleCollapse(): void {
    this.isCollapsed = !this.isCollapsed;
    this.collapseChange.emit({ panelId: this.panelId, collapsed: this.isCollapsed });
    this.saveCollapseState();
    this.cdr.markForCheck();
  }

  onPopOut(): void {
    this.popOutClick.emit(this.panelId);
  }

  /**
   * Start resize operation on mousedown
   */
  startResize(event: MouseEvent): void {
    event.preventDefault();
    event.stopPropagation();

    this.isResizing = true;
    const startY = event.clientY;
    const startHeight = this.currentHeight;

    const onMouseMove = (e: MouseEvent) => {
      if (!this.isResizing) return;

      const deltaY = e.clientY - startY;
      const newHeight = Math.max(this.minHeight, startHeight + deltaY);
      this.currentHeight = newHeight;
      this.cdr.detectChanges();
    };

    const onMouseUp = () => {
      if (!this.isResizing) return;

      this.isResizing = false;
      document.removeEventListener('mousemove', onMouseMove);
      document.removeEventListener('mouseup', onMouseUp);

      // Save the new height
      this.saveHeight();
      this.heightChange.emit(this.currentHeight);

      // Dispatch custom event for child components (e.g., Dockview, Plotly charts) to resize
      window.dispatchEvent(new CustomEvent('panel-resize'));
    };

    document.addEventListener('mousemove', onMouseMove);
    document.addEventListener('mouseup', onMouseUp);
  }

  /**
   * Save collapse state using synchronous getter to avoid infinite loop
   */
  private saveCollapseState(): void {
    const current = this.userPreferences.getCurrentCollapsedPanels();
    const collapsedSet = new Set(current || []);

    if (this.isCollapsed) {
      collapsedSet.add(this.panelId);
    } else {
      collapsedSet.delete(this.panelId);
    }

    this.userPreferences.saveCollapsedPanels(Array.from(collapsedSet));
  }

  /**
   * Save panel height using synchronous getter to avoid infinite loop
   */
  private saveHeight(): void {
    this.userPreferences.savePanelHeight(this.panelId, this.currentHeight);
  }
}
