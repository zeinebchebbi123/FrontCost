// src/app/components/owner-view/owner-view.component.ts

import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { CostDashboardService } from '../../../services/CostDashboardService';
import { OwnerSummary, EnrichedInstance } from '../../../models/cost-dashboard.models';

@Component({
  selector: 'app-owner-view',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './owner-view.component.html',
  styleUrls: ['./owner-view.component.css']
})
export class OwnerViewComponent implements OnInit {
  owners: any = [];
  filteredOwners: OwnerSummary[] = [];
  search = '';
  sortCol = 'total_instances';
  sortDir: 'asc' | 'desc' = 'desc';
  expandedOwner: string | null = null;

  // Drill-down
  selectedOwner: OwnerSummary | null = null;
  selectedInstances: EnrichedInstance[] = [];

  constructor(
    private dashboardService: CostDashboardService,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.dashboardService.getOwners(50).subscribe({
      next: (data) => {
        // Use Promise.resolve to push update to NEXT microtask,
        // after Angular's current check cycle finishes
        Promise.resolve().then(() => {
          this.owners = data;
          this.applyFilter();
          this.cdr.markForCheck(); // ← now safe to call
        });
      },
      error: (err) => {
        console.error(err);
      }
    });
  }

  applyFilter(): void {
    const q = this.search.toLowerCase();
    this.filteredOwners = this.owners
      .filter(
        (o) =>
          !q ||
          o.demandeur.toLowerCase().includes(q) ||
          o.primary_agence.toLowerCase().includes(q) || // ← snake_case
          o.primary_bu.toLowerCase().includes(q) // ← snake_case
      )
      .sort((a, b) => {
        const va = (a as any)[this.sortCol] ?? 0;
        const vb = (b as any)[this.sortCol] ?? 0;
        if (typeof va === 'string') return this.sortDir === 'desc' ? vb.localeCompare(va) : va.localeCompare(vb);
        return this.sortDir === 'desc' ? vb - va : va - vb;
      });
    this.cdr.markForCheck();
  }

  toggleSort(col: string): void {
    if (this.sortCol === col) this.sortDir = this.sortDir === 'desc' ? 'asc' : 'desc';
    else {
      this.sortCol = col;
      this.sortDir = 'desc';
    }
    this.applyFilter();
  }

  toggleExpand(demandeur: string): void {
    this.expandedOwner = this.expandedOwner === demandeur ? null : demandeur;
  }

  private allInstances: EnrichedInstance[] = [];
  loadingDetail = false;

  selectOwner(owner: OwnerSummary): void {
    this.selectedOwner = owner;
    this.selectedInstances = [];
    this.loadingDetail = true;

    this.dashboardService.getOwnerDetail(owner.demandeur).subscribe({
      next: (res) => {
        this.allInstances = res.data; // ← directement .data
        this.selectedInstances = res.data;
        this.loadingDetail = false;
        this.cdr.markForCheck();
      },
      error: () => {
        this.loadingDetail = false;
      }
    });
  }

  backToList(): void {
    this.selectedOwner = null;
    this.selectedInstances = [];
    this.allInstances = [];
  }
  fmtMoney(value: number): string {
    return new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(value);
  }

  sortIcon(col: string): string {
    if (this.sortCol !== col) return '▼';
    return this.sortDir === 'asc' ? '▲' : '▼';
  }
}
