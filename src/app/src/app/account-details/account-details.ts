import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnDestroy, OnInit, ViewChild, inject } from '@angular/core';

import { CommonModule, CurrencyPipe, DecimalPipe, TitleCasePipe } from '@angular/common';

import { ActivatedRoute, Router } from '@angular/router';

import { Subject, takeUntil } from 'rxjs';

import { HttpClient } from '@angular/common/http';

import {
  MatTable,
  MatTableDataSource,
  MatColumnDef,
  MatHeaderCellDef,
  MatHeaderCell,
  MatCellDef,
  MatCell,
  MatHeaderRowDef,
  MatHeaderRow,
  MatRowDef,
  MatRow,
  MatNoDataRow
} from '@angular/material/table';

import { MatPaginator, MatPaginatorModule, PageEvent } from '@angular/material/paginator';

import { MatIconModule } from '@angular/material/icon';

import { MatCard, MatCardContent } from '@angular/material/card';

import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

import { MatButtonModule, MatIconButton } from '@angular/material/button';

import { MatFormField, MatLabel, MatSuffix } from '@angular/material/form-field';

import { MatInput } from '@angular/material/input';

import { MatSelect } from '@angular/material/select';

import { MatOption } from '@angular/material/core';

import { MatTooltip } from '@angular/material/tooltip';

import { InventoryResponse, VmCostService, VmDto } from '../../services/vm-cost.service';

/* ───────────────────────────────────────────── */
/* TYPES */
/* ───────────────────────────────────────────── */

interface NarrativeRow {
  key: string;
  value: string;
  highlight: boolean;
  positive: boolean;
  negative: boolean;
}

interface NarrativeSection {
  emoji: string;
  label: string;
  rows: NarrativeRow[];
}

interface ParsedNarrative {
  title: string;
  period: string;
  sections: NarrativeSection[];
  generatedAt: string;
}

interface CurrentMonth {
  label: string;
  year_month: string;
  vm_cost: number;
  disk_cost: number;
  total_cost: number;
  vm_count: number;
  disk_count: number;
  snapshot_date: string | null;
}

interface PreviousMonth {
  label: string;
  year_month: string;
  total_cost: number | null;
  vm_cost: number | null;
  disk_cost: number | null;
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

/* ───────────────────────────────────────────── */
/* HELPERS */
/* ───────────────────────────────────────────── */

function stripTree(line: string): string {
  return line.replace(/^[│├└┌─\s]+/, '').trim();
}

function isSectionHeader(line: string): boolean {
  return /[├└┌]──/.test(line);
}

function parseSectionHeader(line: string): {
  emoji: string;
  label: string;
} {
  const clean = stripTree(line);

  const emojiMatch = clean.match(/^([\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}📊💬✅🎯⚠️🏆]+)/u);

  const emoji = emojiMatch ? emojiMatch[1] : '';

  const label = clean.replace(emoji, '').trim();

  return { emoji, label };
}

function parseDataLine(raw: string): NarrativeRow | null {
  const line = stripTree(raw);

  if (!line) return null;

  const parts = line.split(/\s{2,}/);

  let key: string;
  let value: string;

  if (parts.length >= 2) {
    key = parts[0].trim();
    value = parts.slice(1).join('  ').trim();
  } else {
    key = line;
    value = '';
  }

  const positive = /↓|✓|\(✓\)/.test(value) || value.startsWith('−') || value.startsWith('-');

  const negative = /↑|⚠/.test(value);

  const highlight = /ce mois|total|variation/i.test(key);

  return {
    key,
    value,
    highlight,
    positive: positive && !negative,
    negative
  };
}

/* ───────────────────────────────────────────── */
/* COMPONENT */
/* ───────────────────────────────────────────── */

@Component({
  selector: 'app-account-details',
  standalone: true,

  templateUrl: './account-details.html',
  styleUrls: ['./account-details.scss'],

  changeDetection: ChangeDetectionStrategy.OnPush,

  imports: [
    CommonModule,

    MatPaginatorModule,
    MatPaginator,

    MatRow,
    MatHeaderRow,

    MatTable,
    MatColumnDef,

    MatHeaderCellDef,
    MatHeaderCell,

    MatCellDef,
    MatCell,

    MatHeaderRowDef,
    MatRowDef,

    MatNoDataRow,

    MatIconModule,

    MatCard,
    MatCardContent,

    MatProgressSpinnerModule,

    MatButtonModule,
    MatIconButton,

    CurrencyPipe,
    DecimalPipe,
    TitleCasePipe,

    MatFormField,
    MatLabel,
    MatSuffix,

    MatInput,
    MatSelect,
    MatOption,

    MatTooltip
  ]
})
export class AccountDetailsComponent implements OnInit, OnDestroy {
  /* ───────────────────────────────────────── */
  /* STATE */
  /* ───────────────────────────────────────── */

  accountId!: number;

  protected accountName = '';

  loading = false;

  volumes: VmDto[] = [];

  dataSource = new MatTableDataSource<VmDto>([]);

  displayedColumns = ['name', 'state', 'vm_cost', 'disk_count', 'disks_cost', 'encrypted'];

  @ViewChild(MatPaginator)
  paginator!: MatPaginator;

  totalItems = 0;

  filteredCount = 0;

  currentPage = 1;

  perPage = 10;

  narrative: string | null = null;

  parsed: ParsedNarrative | null = null;

  anomaly: any = null;

  anomalyStatus: 'normal' | 'anomaly' | 'loading' = 'loading';

  searchText = '';

  selectedState = 'all';

  sortField = 'name';

  sortAsc = true;

  monthlyCosts: MonthlyCosts | null = null;

  costsLoading = false;

  costsError = false;

  /* ───────────────────────────────────────── */
  /* INTERNALS */
  /* ───────────────────────────────────────── */

  private destroy$ = new Subject<void>();

  private pageCache = new Map<number, VmDto[]>();

  private readonly API = 'http://localhost:8000';

  private cdr = inject(ChangeDetectorRef);

  private vmCostService = inject(VmCostService);

  private route = inject(ActivatedRoute);

  private router = inject(Router);

  private http = inject(HttpClient);

  /* ───────────────────────────────────────── */
  /* LIFECYCLE */
  /* ───────────────────────────────────────── */

  ngOnInit(): void {
    this.route.params.pipe(takeUntil(this.destroy$)).subscribe((params) => {
      this.accountId = +params['id'];

      const accountData = history.state.account;

      if (accountData) {
        this.accountName = accountData.name;
      }

      this.resetState();

      this.loadInventory();

      this.loadMonthlyCosts();

      this.loadAnomaly();

      this.loadNarrative();
    });
  }

  ngOnDestroy(): void {
    this.destroy$.next();

    this.destroy$.complete();
  }

  /* ───────────────────────────────────────── */
  /* RESET */
  /* ───────────────────────────────────────── */

  private resetState(): void {
    this.volumes = [];

    this.dataSource = new MatTableDataSource<VmDto>([]);

    this.searchText = '';

    this.selectedState = 'all';

    this.sortField = 'name';

    this.sortAsc = true;

    this.monthlyCosts = null;

    this.costsError = false;
  }

  /* ───────────────────────────────────────── */
  /* LOADERS */
  /* ───────────────────────────────────────── */

  loadNarrative(): void {
    this.vmCostService.getMonthlyNarrative(this.accountId).subscribe((res: any) => {
      this.narrative = res.narrative;
      console.log(this.narrative);
      this.parsed = this.parseNarrative(res.narrative || '');

      this.cdr.detectChanges();
    });
  }

  loadAnomaly(): void {
    this.vmCostService.checkAnomaly(this.accountId).subscribe((res: any) => {
      if (res.status === 'anomaly_detected') {
        this.anomaly = res.anomaly;

        this.anomalyStatus = 'anomaly';
      } else {
        this.anomalyStatus = 'normal';
      }

      this.cdr.detectChanges();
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
        console.error(err);

        this.costsError = true;

        this.costsLoading = false;

        this.cdr.detectChanges();
      }
    });
  }

  /* ───────────────────────────────────────── */
  /* FILTERS */
  /* ───────────────────────────────────────── */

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

  /* ───────────────────────────────────────── */
  /* FILTER + SORT */
  /* ───────────────────────────────────────── */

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

    if (this.paginator && this.currentPage === 1) {
      this.paginator.firstPage();
    }

    this.cdr.detectChanges();
  }

  private applyData(data: VmDto[]): void {
    this.volumes = data;

    this.filteredCount = data.length;

    this.totalItems = data.length;

    this.dataSource = new MatTableDataSource<VmDto>(data);

    queueMicrotask(() => {
      if (this.paginator) {
        this.dataSource.paginator = this.paginator;
      }
    });

    this.loading = false;

    this.cdr.detectChanges();
  }

  /* ───────────────────────────────────────── */
  /* NARRATIVE PARSER */
  /* ───────────────────────────────────────── */

  private parseNarrative(text: string): ParsedNarrative {
    const lines = text
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);

    let title = '';
    let period = '';
    let generatedAt = new Date().toLocaleString();

    const sections: NarrativeSection[] = [];

    let currentSection: NarrativeSection | null = null;

    for (const line of lines) {
      // ✅ TITLE
      if (line.startsWith('Monthly Report')) {
        title = line;
        continue;
      }

      // ✅ PERIOD
      if (line.startsWith('Period:')) {
        period = line.replace('Period:', '').trim();
        continue;
      }

      // ✅ SECTION HEADERS
      if (line === 'Overview:') {
        currentSection = {
          emoji: '📊',
          label: 'Overview',
          rows: []
        };
        sections.push(currentSection);
        continue;
      }

      if (line === 'Top Optimization Opportunities:') {
        currentSection = {
          emoji: '🎯',
          label: 'Optimizations',
          rows: []
        };
        sections.push(currentSection);
        continue;
      }

      if (line.startsWith('Total potential savings')) {
        currentSection = {
          emoji: '💰',
          label: 'Savings Summary',
          rows: []
        };
        sections.push(currentSection);

        currentSection.rows.push({
          key: 'Total Savings',
          value: line.split(':')[1]?.trim() || '',
          positive: true,
          negative: false,
          highlight: true
        });

        continue;
      }

      // ✅ DATA LINES
      if (line.startsWith('-') && currentSection) {
        const content = line.replace('-', '').trim();

        // Case 1: "- Current cost: 1000 €"
        if (content.includes(':')) {
          const [key, value] = content.split(':');

          currentSection.rows.push({
            key: key.trim(),
            value: value.trim(),
            positive: value.includes('+') || value.includes('€'),
            negative: value.includes('-'),
            highlight: false
          });
        } else {
          // Case 2: "- Supprimer les volumes..."
          currentSection.rows.push({
            key: content,
            value: '',
            highlight: true,
            positive: false,
            negative: false
          });
        }
      }

      // ✅ SUB-LINES (→ Saving: ...)
      if (line.startsWith('→') && currentSection) {
        const value = line.replace('→', '').trim();

        const lastRow = currentSection.rows[currentSection.rows.length - 1];
        if (lastRow) {
          lastRow.value = value;
          lastRow.positive = true;
        }
      }
    }

    return {
      title,
      period,
      sections,
      generatedAt
    };
  }

  /* ───────────────────────────────────────── */
  /* COMPUTED */
  /* ───────────────────────────────────────── */

  get variationPct(): number | null {
    const v = this.monthlyCosts?.variation;

    if (!v || v.trend === 'unknown') {
      return null;
    }

    return v.delta_pct;
  }

  get trendArrow(): string {
    const t = this.monthlyCosts?.variation?.trend;

    return t === 'up' ? '▲' : t === 'down' ? '▼' : '—';
  }

  get trendSign(): string {
    return this.monthlyCosts?.variation?.trend === 'up' ? '+' : '';
  }

  get ec2Pct(): number {
    const c = this.monthlyCosts?.current_month;

    if (!c || !c.total_cost) return 0;

    return Math.round((c.vm_cost / c.total_cost) * 100);
  }

  get ebsPct(): number {
    const c = this.monthlyCosts?.current_month;

    if (!c || !c.total_cost) return 0;

    return Math.round((c.disk_cost / c.total_cost) * 100);
  }

  /* ───────────────────────────────────────── */
  /* NAVIGATION */
  /* ───────────────────────────────────────── */

  goToAiOptimize(): void {
    this.router.navigate(['/ai-optimize', this.accountId]);
  }

  goBack(): void {
    this.router.navigate(['/Souscription_information']);
  }
}
