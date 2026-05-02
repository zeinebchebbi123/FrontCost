// src/app/components/bu-view/bu-view.component.ts

import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { CostDashboardService } from '../../../services/CostDashboardService';
import { BUSummary } from '../../../models/cost-dashboard.models';

@Component({
  selector: 'app-bu-view',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './bu-view.component.html',
  styleUrls: ['./bu-view.component.css']
})
export class BuViewComponent implements OnInit {
  buList: any = [];
  colors = ['#00e5ff', '#fbbf24', '#34d399', '#a78bfa', '#60a5fa', '#f472b6', '#fb923c', '#f43f5e', '#6ee7b7', '#c084fc'];

  constructor(
    private dashboardService: CostDashboardService,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.dashboardService.getBUs().subscribe((data) => {
      this.buList = data;
      this.cdr.markForCheck();
    });
  }
  maxInstances(): number {
    return Math.max(...this.buList.map((b) => b.total_instances), 1);
  }

  fmtMoney(value: number): string {
    return new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(value);
  }
}
