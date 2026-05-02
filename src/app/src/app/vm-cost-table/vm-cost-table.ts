import { Component, OnInit, AfterViewInit, ViewChild, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatTableDataSource, MatTableModule } from '@angular/material/table';
import { MatSort, MatSortModule } from '@angular/material/sort';
import { MatPaginator, MatPaginatorModule } from '@angular/material/paginator';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { VmCostService, VmData, VmApiResponse } from '../../services/vm-cost.service';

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
    MatSelectModule
  ],
  templateUrl: './vm-cost-table.html',
  styleUrl: './vm-cost-table.css'
})
export class VmCostTable implements OnInit, AfterViewInit {
  displayedColumns: string[] = ['name', 'instance_id', 'state', 'vm_cost', 'disk_count', 'total_disks_cost'];

  dataSource = new MatTableDataSource<VmData>([]);
  expandedElement: VmData | null = null;
  totalItems = 0;
  currentPage = 1;
  perPage = 5000;
  isLoading = true;

  searchText = '';
  stateFilter: 'all' | 'running' | 'stopped' = 'all';

  @ViewChild(MatPaginator) paginator!: MatPaginator;
  @ViewChild(MatSort) sort!: MatSort;

  constructor(
    private vmCostService: VmCostService,
    private cdr: ChangeDetectorRef
  ) {
    this.dataSource.filterPredicate = (vm, rawFilter) => {
      if (!rawFilter) return true;
      const { q, state } = JSON.parse(rawFilter) as { q: string; state: 'all' | 'running' | 'stopped' };
      const query = (q ?? '').toLowerCase();
      const matchesText =
        !query ||
        vm.name.toLowerCase().includes(query) ||
        vm.instance_id.toLowerCase().includes(query) ||
        vm.state.toLowerCase().includes(query) ||
        String(vm.vm_cost).includes(query) ||
        String(vm.disk_count).includes(query) ||
        String(vm.disks_cost).includes(query);
      const matchesState = state === 'all' || vm.state === state;
      return matchesText && matchesState;
    };
  }

  ngOnInit(): void {
    this.loadData(1, this.perPage);
  }

  ngAfterViewInit(): void {
    this.dataSource.sort = this.sort;

    this.paginator.page.subscribe((event) => {
      this.loadData(event.pageIndex + 1, event.pageSize);
    });
  }

  loadData(page: number, perPage: number): void {
    this.isLoading = true;
    this.currentPage = page;
    this.perPage = perPage;
    this.cdr.detectChanges(); // ← affiche le spinner immédiatement

    this.vmCostService.getVms(page, perPage).subscribe({
      next: (response: VmApiResponse) => {
        this.dataSource.data = Array.isArray(response.data) ? response.data : [];

        const safeCount = Number.isFinite(response.count) ? response.count : 0;
        this.totalItems = response.has_more ? page * perPage + 1 : (page - 1) * perPage + safeCount;

        this.isLoading = false;
        this.applyFilters();
        this.cdr.detectChanges(); // ← met à jour la vue après les données
      },
      error: (err) => {
        console.error('Erreur de chargement des VMs :', err);
        this.isLoading = false;
        this.cdr.detectChanges();
      }
    });
  }

  applyFilters(): void {
    this.dataSource.filter = JSON.stringify({
      q: this.searchText,
      state: this.stateFilter
    });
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
    return this.dataSource.data.reduce((sum, vm) => sum + vm.vm_cost, 0);
  }

  getTotalDiskCost(): number {
    return this.dataSource.data.reduce((sum, vm) => sum + vm.disks_cost, 0);
  }
}
