// src/app/components/dashboard/dashboard.component.ts

import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { CostDashboardService } from '../../../services/CostDashboardService';
import { AgenceViewComponent } from '../agence-view/agence-view.component';
import { OwnerViewComponent } from '../owner-view/owner-view.component';
import { BuViewComponent } from '../bu-view/bu-view.component';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, FormsModule, AgenceViewComponent, OwnerViewComponent, BuViewComponent],
  templateUrl: './dashboard.component.html',
  styleUrls: ['./dashboard.component.css']
})
export class DashboardComponent implements OnInit {
  activeView: 'agence' | 'bu' | 'owner' = 'agence';
  loading = true;
  error = '';

  kpis: any = {
    total_instances: 0,
    totalCost: 0,
    totalOwners: 0,
    total_agences: 0,
    total_bus: 0,
    stoppedInstances: 0,
    runningInstances: 0
  };

  constructor(
    public dashboardService: CostDashboardService,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.loadData();
    this.cdr.markForCheck();
  }
  mappingCoverage;
  // dashboard.component.ts
  loadData(): void {
    this.loading = true;
    this.error = '';
    this.dashboardService.getOverview().subscribe({
      next: (res) => {
        const k = res.kpis;
        this.kpis = {
          total_instances: k.total_instances ?? 0,
          totalCost: k.total_cost ?? 0,
          totalOwners: k.total_owners ?? 0,
          total_agences: k.total_agences ?? 0,
          total_bus: k.total_bus ?? 0,
          stoppedInstances: k.stopped_instances ?? 0,
          runningInstances: k.running_instances ?? 0
        };
        this.mappingCoverage = res.mapping_coverage;
        this.loading = false;
        this.cdr.markForCheck();
      },
      error: (err) => {
        this.error = 'Impossible de charger les données.';
        this.loading = false;
        this.cdr.markForCheck();
      }
    });
  }
  setView(view) {
    this.activeView = view;
  }

  fmtMoney(value: number): string {
    return new Intl.NumberFormat('fr-FR', {
      style: 'currency',
      currency: 'EUR',
      maximumFractionDigits: 0
    }).format(value);
  }
}
