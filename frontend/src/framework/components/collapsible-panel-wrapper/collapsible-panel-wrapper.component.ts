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
import { Subject } from 'rxjs';
import { take, takeUntil } from 'rxjs/operators';
import { ButtonModule } from 'primeng/button';
import { TooltipModule } from 'primeng/tooltip';
import { UserPreferencesService } from '../../services/user-preferences.service';

/**
 * Collapsible Panel Wrapper Component
 *
 * Wraps panel content to provide collapse/expand functionality within GoldenLayout.
 * This enables the hybrid approach where GoldenLayout manages layout positioning
 * while this component provides individual panel collapse/expand and pop-out controls.
 */
@Component({
  selector: 'app-collapsible-panel-wrapper',
  standalone: true,
  template: `
    <div class="collapsible-panel" [class.collapsed]="isCollapsed">
      <!-- Panel Header -->
      <div class="panel-header">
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

      <!-- Panel Content (always rendered, hidden when collapsed via CSS) -->
      <div class="panel-content" [class.hidden]="isCollapsed">
        @if (!isPoppedOut) {
          <ng-content></ng-content>
        } @else {
          <div class="popout-placeholder">
            <i class="pi pi-external-link"></i>
            <span>{{ title }} is open in a separate window</span>
          </div>
        }
      </div>
    </div>
  `,
  styles: [`
    .collapsible-panel {
      display: flex;
      flex-direction: column;
      height: 100%;
      background: #252526;
      border-radius: 4px;
      overflow: hidden;

      &.collapsed {
        height: auto;
      }
    }

    .panel-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 0.5rem 0.75rem;
      background: #2d2d2d;
      border-bottom: 1px solid #3c3c3c;
      flex-shrink: 0;
    }

    .panel-title {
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

      &.hidden {
        display: none;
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
      height: 100%;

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
  imports: [CommonModule, ButtonModule, TooltipModule]
})
export class CollapsiblePanelWrapperComponent implements OnInit, OnDestroy {
  @Input({ required: true }) panelId!: string;
  @Input({ required: true }) title!: string;
  @Input() showPopOut = true;
  @Input() isPoppedOut = false;
  @Input() defaultCollapsed = false;

  @Output() popOutClick = new EventEmitter<string>();
  @Output() collapseChange = new EventEmitter<{ panelId: string; collapsed: boolean }>();

  isCollapsed = false;

  private destroy$ = new Subject<void>();

  constructor(
    private userPreferences: UserPreferencesService,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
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

  private saveCollapseState(): void {
    // Get current collapsed panels once (take(1) prevents infinite loop)
    this.userPreferences.getCollapsedPanels()
      .pipe(take(1))
      .subscribe(current => {
        const collapsedSet = new Set(current || []);
        if (this.isCollapsed) {
          collapsedSet.add(this.panelId);
        } else {
          collapsedSet.delete(this.panelId);
        }
        this.userPreferences.saveCollapsedPanels(Array.from(collapsedSet));
      });
  }
}
