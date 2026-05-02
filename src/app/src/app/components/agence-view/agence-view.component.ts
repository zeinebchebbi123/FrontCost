import { ChangeDetectorRef, Component, OnInit, AfterViewInit, OnDestroy, ViewChild, ElementRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { CostDashboardService } from '../../../services/CostDashboardService';
import { AgenceSummary, EnrichedInstance } from '../../../models/cost-dashboard.models';
import { Chart, ScatterController, LinearScale, PointElement, Tooltip } from 'chart.js';

Chart.register(ScatterController, LinearScale, PointElement, Tooltip);

@Component({
  selector: 'app-agence-view',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './agence-view.component.html',
  styleUrls: ['./agence-view.component.css']
})
export class AgenceViewComponent implements OnInit, AfterViewInit, OnDestroy {
  @ViewChild('scatterCanvas') canvasRef!: ElementRef<HTMLCanvasElement>;

  private chart: Chart | null = null;
  private viewReady = false;

  agences: any = [];
  filteredAgences: AgenceSummary[] = [];
  search = '';
  sortCol = 'total_instances';
  sortDir: 'asc' | 'desc' = 'desc';
  selectedAgence: AgenceSummary | null = null;
  selectedInstances: EnrichedInstance[] = [];
  instanceSearch = '';
  instanceSortCol = 'total_cost';
  instanceSortDir: 'asc' | 'desc' = 'desc';
  private allInstances: EnrichedInstance[] = [];
  loadingDetail = false;

  colors = [
    '#00e5ff',
    '#fbbf24',
    '#34d399',
    '#a78bfa',
    '#60a5fa',
    '#f472b6',
    '#fb923c',
    '#f43f5e',
    '#6ee7b7',
    '#c084fc',
    '#93c5fd',
    '#fcd34d'
  ];

  constructor(
    private dashboardService: CostDashboardService,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.dashboardService.getAgences().subscribe({
      next: (data) => {
        Promise.resolve().then(() => {
          this.agences = data.map((a: any) => ({
            agence: a.agence,
            total_instances: a.total_instances,
            totalOwners: a.total_owners,
            total_bus: a.total_bus,
            total_cost: a.total_cost,
            stoppedInstances: a.stopped_instances,
            runningInstances: a.running_instances,
            percentage: a.percentage
          }));
          this.applyFilter();
          this.cdr.markForCheck();
          if (this.viewReady) this.buildChart();
        });
      },
      error: (err) => console.error(err)
    });
  }

  ngAfterViewInit(): void {
    this.viewReady = true;
    if (this.agences.length) this.buildChart();
  }

  ngOnDestroy(): void {
    this.chart?.destroy();
  }

  applyFilter(): void {
    const q = this.instanceSearch.toLowerCase();
    this.selectedInstances = this.allInstances
      .filter(
        (i) =>
          !q || i.name.toLowerCase().includes(q) || i.instance_id.toLowerCase().includes(q) || (i.demandeur || '').toLowerCase().includes(q)
      )
      .sort((a, b) => {
        const va = (a as any)[this.instanceSortCol] ?? 0;
        const vb = (b as any)[this.instanceSortCol] ?? 0;
        return this.instanceSortDir === 'desc' ? vb - va : va - vb;
      });
    this.filteredAgences = this.agences
      .filter((a: any) => !q || a.agence.toLowerCase().includes(q))
      .sort((a: any, b: any) => this.compare(a, b));
  }

  toggleSort(col: string): void {
    if (this.sortCol === col) this.sortDir = this.sortDir === 'desc' ? 'asc' : 'desc';
    else {
      this.sortCol = col;
      this.sortDir = 'desc';
    }
    this.applyFilter();
  }

  private compare(a: any, b: any): number {
    const va = a[this.sortCol] ?? 0;
    const vb = b[this.sortCol] ?? 0;
    if (typeof va === 'string') return this.sortDir === 'desc' ? vb.localeCompare(va) : va.localeCompare(vb);
    return this.sortDir === 'desc' ? vb - va : va - vb;
  }

  selectAgence(agence: any): void {
    this.selectedAgence = agence;
    this.selectedInstances = [];
    this.instanceSearch = '';
    this.loadingDetail = true;
    this.dashboardService.getAgenceDetail(agence.agence).subscribe({
      next: (res) => {
        Promise.resolve().then(() => {
          this.allInstances = res.data;
          this.selectedInstances = res.data;
          this.applyInstanceFilter();
          this.loadingDetail = false;
          this.cdr.markForCheck();
        });
      },
      error: () => {
        this.loadingDetail = false;
      }
    });
  }

  backToList(): void {
    this.selectedAgence = null;
    this.selectedInstances = [];
    this.allInstances = [];
  }

  applyInstanceFilter(): void {
    const q = this.instanceSearch.toLowerCase();
    this.selectedInstances = this.allInstances
      .filter(
        (i) =>
          !q || i.name.toLowerCase().includes(q) || i.instance_id.toLowerCase().includes(q) || (i.demandeur || '').toLowerCase().includes(q)
      )
      .sort((a, b) => {
        const va = (a as any)[this.instanceSortCol] ?? 0;
        const vb = (b as any)[this.instanceSortCol] ?? 0;
        return this.instanceSortDir === 'desc' ? vb - va : va - vb;
      });
  }

  toggleInstanceSort(col: string): void {
    if (this.instanceSortCol === col) this.instanceSortDir = this.instanceSortDir === 'desc' ? 'asc' : 'desc';
    else {
      this.instanceSortCol = col;
      this.instanceSortDir = 'desc';
    }
    this.applyInstanceFilter();
  }

  maxInstances(): number {
    return Math.max(...this.agences.map((a: any) => a.total_instances), 1);
  }

  fmtMoney(value: number): string {
    return new Intl.NumberFormat('fr-FR', {
      style: 'currency',
      currency: 'EUR',
      maximumFractionDigits: 0
    }).format(value);
  }

  sortIcon(col: string): string {
    if (this.sortCol !== col) return '▼';
    return this.sortDir === 'asc' ? '▲' : '▼';
  }

  avgCpi(): number {
    const list = this.agences.filter((a: any) => a.agence !== 'Non assignée');
    if (!list.length) return 0;
    return list.reduce((s: number, d: any) => s + d.total_cost / d.total_instances, 0) / list.length;
  }

  private buildChart(): void {
    this.chart?.destroy();

    const avg = this.avgCpi();
    const list = this.agences.filter((a: any) => a.agence !== 'Non assignée');
    if (!list.length) return;

    const minX = Math.min(...list.map((d: any) => d.total_instances)) - 20;
    const maxX = Math.max(...list.map((d: any) => d.total_instances)) + 20;

    const pointColor = (d: any) => {
      const cpi = d.total_cost / d.total_instances;
      if (cpi > avg * 1.15) return { bg: '#f87171cc', border: '#f87171' };
      if (cpi < avg * 0.85) return { bg: '#22c55ecc', border: '#22c55e' };
      return { bg: '#60a5facc', border: '#60a5fa' };
    };

    const labelPlugin = {
      id: 'agenceLabels',
      afterDatasetsDraw: (chart: Chart) => {
        const ctx = chart.ctx;
        const meta = chart.getDatasetMeta(0);
        ctx.save();
        ctx.font = '11px "Space Mono", monospace';
        ctx.fillStyle = '#8892a8';
        ctx.textAlign = 'left';
        (meta.data as any[]).forEach((pt, i) => {
          ctx.fillText(list[i].agence, pt.x + 10, pt.y + 4);
        });
        ctx.restore();
      }
    };

    this.chart = new Chart(this.canvasRef.nativeElement, {
      type: 'scatter',
      plugins: [labelPlugin],
      data: {
        datasets: [
          {
            label: 'Agence',
            data: list.map((d: any) => ({ x: d.total_instances, y: d.total_cost })),
            backgroundColor: list.map((d: any) => pointColor(d).bg),
            borderColor: list.map((d: any) => pointColor(d).border),
            borderWidth: 1.5,
            pointRadius: 8,
            pointHoverRadius: 11
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            filter: (item) => item.datasetIndex === 0,
            callbacks: {
              label: (item) => {
                const d = list[item.dataIndex];
                const cpi = d.total_cost / d.total_instances;
                const diff = (((cpi - avg) / avg) * 100).toFixed(1);
                return [
                  ` ${d.agence}`,
                  ` ${d.total_instances} instances  ${this.fmtMoney(d.total_cost)}`,
                  ` ${cpi.toFixed(2)} €/inst. (${+diff > 0 ? '+' : ''}${diff}% vs moy.)`
                ];
              }
            }
          }
        },
        scales: {
          x: {
            title: { display: true, text: 'Instances', color: '#8892a8', font: { size: 11 } },
            min: minX,
            max: maxX,
            grid: {
              color: 'rgba(148, 163, 184, 0.12)',
              lineWidth: 1
            },
            ticks: { color: '#8892a8' }
          },
          y: {
            title: { display: true, text: 'Coût mensuel (€)', color: '#8892a8', font: { size: 11 } },
            grid: {
              color: 'rgba(148, 163, 184, 0.12)',
              lineWidth: 1
            },
            ticks: { color: '#8892a8', callback: (v: any) => (v / 1000).toFixed(1) + 'k€' },
            min: 2500
          }
        },
        layout: { padding: { right: 80 } }
      }
    });
  }
}
