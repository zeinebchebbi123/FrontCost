import { ChangeDetectionStrategy, ChangeDetectorRef, Component, inject, OnDestroy, OnInit, ViewChild } from '@angular/core';
import {
  MatCell,
  MatCellDef,
  MatColumnDef,
  MatHeaderCell,
  MatHeaderCellDef,
  MatHeaderRow,
  MatHeaderRowDef,
  MatRow,
  MatRowDef,
  MatTable,
  MatTableDataSource,
  MatNoDataRow
} from '@angular/material/table';
import { MatPaginator, MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { ActivatedRoute, Router } from '@angular/router';
import { VmCostService, VmDto, InventoryResponse } from '../../services/vm-cost.service';
import { Subject, takeUntil } from 'rxjs';
import { HttpClient } from '@angular/common/http';
import { MatIcon } from '@angular/material/icon';
import { MatCard, MatCardContent, MatCardHeader, MatCardSubtitle, MatCardTitle } from '@angular/material/card';
import { MatProgressSpinner } from '@angular/material/progress-spinner';
import { MatButton, MatIconButton } from '@angular/material/button';
import { CurrencyPipe, DecimalPipe, NgFor, TitleCasePipe } from '@angular/common';
import { MatFormField, MatLabel, MatSuffix } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { MatSelect } from '@angular/material/select';
import { MatOption } from '@angular/material/core';
import { MatTooltip } from '@angular/material/tooltip';

// ── Monthly costs API shape ───────────────────────────────────────────────────

interface CurrentMonth {
  label: string;
  year_month: string;
  vm_cost: number; // ← EC2 compute
  disks_cost: number; // ← EBS storage
  total_cost: number;
  vm_count: number; // ← nb instances
  disk_count: number; // ← nb volumes
  snapshot_date: string | null;
}

interface PreviousMonth {
  label: string;
  year_month: string;
  total_cost: number | null;
  vm_cost: number | null;
 disks_cost: number | null;
  is_estimated: boolean;
  note?: string;
  snapshot_date: string | null;
}

interface MonthlyCosts {
  status: string;
  account_id: number;
  current_month: CurrentMonth;
  previous_month: PreviousMonth;
  variation: {
    delta: number;
    delta_pct: number;
    trend: 'up' | 'down' | 'stable' | 'unknown';
  };
  currency: string;
}

@Component({
  selector: 'app-account-details',
  standalone: true,
  templateUrl: './account-details.html',
  styleUrls: ['./account-details.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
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
    CurrencyPipe,
    MatButton,
    MatNoDataRow,
    MatFormField,
    MatLabel,
    MatSuffix,
    MatInput,
    MatSelect,
    MatOption,
    MatTooltip
  ]
})
export class AccountDetails implements OnInit, OnDestroy {
  // ── Identity ──────────────────────────────────────────────────
  accountId!: number;
  protected accountName = '';

  // ── Table ─────────────────────────────────────────────────────
  loading = false;
  volumes: VmDto[] = [];
  dataSource = new MatTableDataSource<VmDto>([]);
  displayedColumns = ['name', 'state', 'vm_cost', 'disk_count', 'disks_cost', 'encrypted'];

  @ViewChild(MatPaginator) paginator!: MatPaginator;
  totalItems = 0;
  filteredCount = 0;
  currentPage = 1;
  perPage = 10;

  // ── Filters ───────────────────────────────────────────────────
  searchText = '';
  selectedState = 'all';

  // ── Sort ──────────────────────────────────────────────────────
  sortField = 'name';
  sortAsc = true;

  // ── Monthly costs ─────────────────────────────────────────────
  monthlyCosts: MonthlyCosts | null = null;
  costsLoading = false;
  costsError = false;

  // ── Internals ─────────────────────────────────────────────────
  private readonly API = 'http://localhost:8000';
  private destroy$ = new Subject<void>();
  private pageCache = new Map<number, VmDto[]>();

  private cdr = inject(ChangeDetectorRef);
  private vmCostService = inject(VmCostService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private http = inject(HttpClient);

  // ── Lifecycle ─────────────────────────────────────────────────

  ngOnInit(): void {
    this.route.params.pipe(takeUntil(this.destroy$)).subscribe((params) => {
      this.accountId = +params['id'];

      const accountData = history.state.account;
      if (accountData) this.accountName = accountData.name;

      // Reset on account switch
      this.volumes = [];
      this.dataSource = new MatTableDataSource<VmDto>([]);
      this.searchText = '';
      this.selectedState = 'all';
      this.sortField = 'name';
      this.sortAsc = true;
      this.monthlyCosts = null;
      this.costsError = false;

      this.loadInventory();
      this.loadMonthlyCosts();
    });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  // ── Data loading ──────────────────────────────────────────────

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

  loadMonthlyCosts(): void {
    this.costsLoading = true;
    this.costsError = false;

    this.vmCostService.getPreviousCost(this.accountId).subscribe({
      next: (data: MonthlyCosts) => {
        this.monthlyCosts = data;
        this.costsLoading = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Failed to load monthly costs', err);
        this.costsError = true;
        this.costsLoading = false;
        this.cdr.detectChanges();
      }
    });
  }

  // ── Filter handlers ───────────────────────────────────────────

  onSearch(event: Event): void {
    this.searchText = (event.target as HTMLInputElement).value;
    this.currentPage = 1;
    this.applyFiltersAndSort();
  }

  onStateChange(state: string): void {
    this.selectedState = state;
    this.currentPage = 1;
    this.applyFiltersAndSort();
  }

  onSortFieldChange(field: string): void {
    this.sortField = field;
    this.currentPage = 1;
    this.applyFiltersAndSort();
  }

  toggleSortDir(): void {
    this.sortAsc = !this.sortAsc;
    this.currentPage = 1;
    this.applyFiltersAndSort();
  }

  resetFilters(): void {
    this.searchText = '';
    this.selectedState = 'all';
    this.sortField = 'name';
    this.sortAsc = true;
    this.currentPage = 1;
    this.applyFiltersAndSort();
  }

  onPageChange(event: PageEvent): void {
    this.currentPage = event.pageIndex + 1;
    this.perPage = event.pageSize;
    this.applyFiltersAndSort();
  }

  // ── Core filter + sort + paginate ─────────────────────────────

  private applyFiltersAndSort(): void {
    const search = this.searchText.trim().toLowerCase();
    const state = this.selectedState;

    let data = this.volumes.filter((vm) => {
      const matchName = !search || (vm.name || '').toLowerCase().includes(search);
      const matchState = state === 'all' || vm.state === state;
      return matchName && matchState;
    });

    data = [...data].sort((a, b) => {
      const av = (a as any)[this.sortField] ?? '';
      const bv = (b as any)[this.sortField] ?? '';
      if (typeof av === 'number' && typeof bv === 'number') {
        return this.sortAsc ? av - bv : bv - av;
      }
      const cmp = String(av).localeCompare(String(bv));
      return this.sortAsc ? cmp : -cmp;
    });

    this.filteredCount = data.length;
    this.totalItems = data.length;

    const start = (this.currentPage - 1) * this.perPage;
    this.dataSource.data = data.slice(start, start + this.perPage);

    if (this.paginator && this.currentPage === 1) this.paginator.firstPage();
    this.cdr.detectChanges();
  }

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

  // ── Computed helpers ──────────────────────────────────────────

  /** Variation vs mois précédent, null si données insuffisantes */
  get variationPct(): number | null {
    const v = this.monthlyCosts?.variation;
    if (!v || v.trend === 'unknown') return null;
    return v.delta_pct;
  }

  get trendArrow(): string {
    const t = this.monthlyCosts?.variation?.trend;
    return t === 'up' ? '▲' : t === 'down' ? '▼' : '—';
  }

  get trendSign(): string {
    return this.monthlyCosts?.variation?.trend === 'up' ? '+' : '';
  }

  /** Pourcentage EC2 sur le total du mois courant */
  get ec2Pct(): number {
    const c = this.monthlyCosts?.current_month;
    if (!c || !c.total_cost) return 0;
    return Math.round((c.vm_cost / c.total_cost) * 100);
  }

  /** Pourcentage EBS sur le total du mois courant */
  get ebsPct(): number {
    const c = this.monthlyCosts?.current_month;
    if (!c || !c.total_cost) return 0;
    return Math.round((c.disks_cost / c.total_cost) * 100);
  }

  // ── Navigation ────────────────────────────────────────────────

  goToAiOptimize(): void {
    this.router.navigate(['/ai-optimize', this.accountId]);
  }

  goBack(): void {
    this.router.navigate(['/Souscription_information']);
  }
}
