// src/app/vm-cost-table/vm-cost-table.ts
import {
  Component,
  OnInit,
  AfterViewInit,
  ViewChild,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import {
  MatTableDataSource,
  MatTableModule,
} from '@angular/material/table';
import {
  MatSort,
  MatSortModule,
} from '@angular/material/sort';
import {
  MatPaginator,
  MatPaginatorModule,
} from '@angular/material/paginator';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';

import {
  VmCostService,
  VmData,
  VmApiResponse,
} from '../../services/vm-cost.service';

@Component({
  selector: 'app-vm-cost-table',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatTableModule,
    MatPaginatorModule,
    MatCardModule,
    MatIconModule,
    MatSortModule,
    MatButtonModule,
    MatProgressSpinnerModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
  ],
  templateUrl: './vm-cost-table.html',
  styleUrl: './vm-cost-table.css',
})
export class VmCostTable implements OnInit, AfterViewInit {
  displayedColumns: string[] = [
    'name',
    'instance_id',
    'state',
    'vm_monthly_cost',
    'disk_count',
    'total_disk_cost',
  ];

  dataSource = new MatTableDataSource<VmData>([]);
  expandedElement: VmData | null = null;
  totalItems = 0;

  // Pagination
  currentPage = 1;
  perPage = 10;
  isLoading = true;
  hasMore = true;

  // Filters
  searchText = '';
  stateFilter: 'all' | 'running' | 'stopped' = 'all';

  @ViewChild(MatPaginator) paginator!: MatPaginator;
  @ViewChild(MatSort) sort!: MatSort;

  constructor(private vmCostService: VmCostService) {
    // Custom filter predicate for client-side filtering
    this.dataSource.filterPredicate = (vm, rawFilter) => {
      if (!rawFilter) {
        return true;
      }

      const { q, state } = JSON.parse(rawFilter) as {
        q: string;
        state: 'all' | 'running' | 'stopped';
      };

      const query = (q ?? '').toLowerCase();

      const matchesText =
        !query ||
        vm.name.toLowerCase().includes(query) ||
        vm.instance_id.toLowerCase().includes(query) ||
        vm.state.toLowerCase().includes(query) ||
        String(vm.vm_monthly_cost).includes(query) ||
        String(vm.disk_count).includes(query) ||
        String(vm.total_disk_cost).includes(query);

      const matchesState = state === 'all' || vm.state === state;

      return matchesText && matchesState;
    };
  }

  ngOnInit(): void {
    // Initial load without toggling the loading flag during
    // the first change detection cycle to avoid
    // ExpressionChangedAfterItHasBeenCheckedError.
    this.loadData(1, 200, false);
  }

  ngAfterViewInit(): void {
    // Enable sorting
    this.dataSource.sort = this.sort;

    // Listen to paginator page changes
    this.paginator.page.subscribe((event) => {
      const page = event.pageIndex + 1;
      const pageSize = event.pageSize;
      this.loadData(page, pageSize);
    });
  }

  loadData(page: number, perPage: number, showLoading: boolean = true): void {
    if (showLoading) {
      this.isLoading = true;
    }
    this.currentPage = page;
    this.perPage = perPage;

    this.vmCostService.getVms(page, perPage).subscribe({
      next: (response: VmApiResponse) => {

        setTimeout(() => {
          this.dataSource.data = Array.isArray(response.data) ? response.data : [];
          console.log(this.dataSource, 'this.dataSource');
          const safePage = Number.isFinite(page) && page > 0 ? page : 1;
          const safePerPage = Number.isFinite(perPage) && perPage > 0 ? perPage : this.perPage;
          const safeCount = typeof response.count === 'number' && Number.isFinite(response.count) ? response.count : 0;

          let total = 0;
          if (response.has_more) {
            total = safePage * safePerPage + 1;
          } else {
            total = (safePage - 1) * safePerPage + safeCount;
          }

          this.totalItems = Number.isFinite(total) && total >= 0 ? total : 0;

          this.isLoading = false;
          this.applyFilters();
        });
      },
      error: (err) => {
        console.error('Error loading VM data', err);
        this.isLoading = false;
        alert('Failed to load data from backend. Check console for details.');
      },
    });
  }

  applyFilters(): void {
    const filter = {
      q: this.searchText,
      state: this.stateFilter,
    };
    this.dataSource.filter = JSON.stringify(filter);
  }

  clearFilters(): void {
    this.searchText = '';
    this.stateFilter = 'all';
    this.applyFilters();
  }

  toggleRow(element: VmData): void {
    this.expandedElement = this.expandedElement === element ? null : element;
  }

  getTotalVmCost(): number {
    return this.dataSource.data.reduce(
      (sum, vm) => sum + vm.vm_monthly_cost,
      0,
    );
  }

  getTotalDiskCost(): number {
    return this.dataSource.data.reduce(
      (sum, vm) => sum + vm.total_disk_cost,
      0,
    );
  }
}
