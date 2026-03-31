import { ChangeDetectionStrategy, Component, inject, OnInit, ViewChild } from '@angular/core';
import {
  MatCell, MatCellDef, MatColumnDef, MatHeaderCell, MatHeaderCellDef,
  MatHeaderRow, MatHeaderRowDef, MatRow, MatRowDef, MatTable, MatTableDataSource, MatNoDataRow
} from '@angular/material/table';
import { MatPaginator, MatPaginatorModule } from '@angular/material/paginator';
import { ActivatedRoute, Router } from '@angular/router';
import { VmCostService, VmDto, InventoryResponse } from '../../services/vm-cost.service';
import { Subject, takeUntil } from 'rxjs';
import { ChangeDetectorRef } from '@angular/core';
import { MatIcon } from '@angular/material/icon';
import { MatCard, MatCardContent, MatCardHeader, MatCardSubtitle, MatCardTitle } from '@angular/material/card';
import { MatProgressSpinner } from '@angular/material/progress-spinner';
import { MatButton, MatIconButton } from '@angular/material/button';
import { DecimalPipe, TitleCasePipe } from '@angular/common';
import { MatFormField, MatLabel, MatSuffix } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { MatSelect } from '@angular/material/select';
import { MatOption } from '@angular/material/core';
import { MatTooltip } from '@angular/material/tooltip';

@Component({
  selector: 'app-account-details',
  standalone: true,
  templateUrl: './account-details.html',
  styleUrls: ['./account-details.scss'],
  imports: [
    MatPaginatorModule,
    MatPaginator,
    MatRow,
    MatHeaderRow,
    MatIcon,
    MatCell,
    MatHeaderCell,
    MatColumnDef,
    MatTable,
    MatCardContent,
    MatCard,
    MatCardHeader,
    MatCardTitle,
    MatHeaderRowDef,
    MatRowDef,
    MatHeaderCellDef,
    MatCellDef,
    MatCardSubtitle,
    MatProgressSpinner,
    MatIconButton,
    TitleCasePipe,
    DecimalPipe,
    MatButton,
    MatNoDataRow,
    // Filter bar
    MatFormField,
    MatLabel,
    MatSuffix,
    MatInput,
    MatSelect,
    MatOption,
    MatTooltip
  ]
})
export class AccountDetails implements OnInit {
  accountId!: number;
  loading = false;
  volumes: VmDto[] = [];

  dataSource = new MatTableDataSource<VmDto>([]);

  @ViewChild(MatPaginator) paginator!: MatPaginator;
  totalItems = 0;
  filteredCount = 0;

  // Pagination
  currentPage = 1;
  perPage = 10;

  // Filters
  searchText = '';
  selectedState = 'all';

  displayedColumns = ['name', 'state', 'vm_cost', 'disks_cost', 'encrypted'];

  private destroy$ = new Subject<void>();
  private cdr = inject(ChangeDetectorRef);
  private vmCostService = inject(VmCostService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);

  private pageCache = new Map<number, VmDto[]>();
  protected accountName: string;

  ngOnInit(): void {
    this.route.params.pipe(takeUntil(this.destroy$)).subscribe((params) => {
      this.accountId = +params['id'];

      const accountData = history.state.account;
      if (accountData) {
        this.accountName = accountData.name;
      }

      this.volumes = [];
      this.dataSource.data = [];
      this.searchText = '';
      this.selectedState = 'all';

      this.loadInventory();
    });
  }

  loadInventory(): void {
    this.loading = true;

    const cached = this.pageCache.get(this.accountId);
    if (cached) {
      this.applyData(cached);
      return;
    }

    this.vmCostService.getAccountInventory(this.accountId).subscribe({
      next: (response: InventoryResponse) => {
        const data = response.data || [];
        this.pageCache.set(this.accountId, data);
        this.applyData(data);
      },
      error: (err) => {
        console.error('Failed to load inventory', err);
        this.loading = false;
        this.cdr.detectChanges();
      }
    });
  }

  // ── Filter handlers ────────────────────────────────────────────────────────

  onSearch(event: Event): void {
    this.searchText = (event.target as HTMLInputElement).value;
    this.applyFilters();
  }

  onStateChange(state: string): void {
    this.selectedState = state;
    this.applyFilters();
  }

  resetFilters(): void {
    this.searchText = '';
    this.selectedState = 'all';
    this.applyFilters();
  }

  private applyFilters(): void {
    const search = this.searchText.trim().toLowerCase();
    const state = this.selectedState;

    const filtered = this.volumes.filter((vm) => {
      const matchName = !search || (vm.name || '').toLowerCase().includes(search);
      const matchState = state === 'all' || vm.state === state;
      return matchName && matchState;
    });

    this.dataSource.data = filtered;
    console.log(this.dataSource, 'this.dataSource');
    this.filteredCount = filtered.length;
    this.totalItems = filtered.length;

    // Reset to page 1 after filter
    if (this.paginator) {
      this.paginator.firstPage();
    }

    this.cdr.detectChanges();
  }

  // ── Data ───────────────────────────────────────────────────────────────────

  private applyData(data: VmDto[]): void {
    this.volumes = data;
    this.filteredCount = data.length;
    this.totalItems = data.length;

    this.dataSource = new MatTableDataSource<VmDto>(data);

    queueMicrotask(() => {
      if (this.paginator) this.dataSource.paginator = this.paginator;
    });

    this.loading = false;
    this.cdr.detectChanges();
  }

  goBack(): void {
    this.router.navigate(['/Souscription_information']);
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  goToAiOptimize(): void {
    this.router.navigate(['/ai-optimize', this.accountId]);
  }
}
