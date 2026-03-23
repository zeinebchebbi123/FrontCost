import { Component, OnInit, OnDestroy, ChangeDetectorRef, NgZone } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { CommonModule, DecimalPipe } from '@angular/common';
import { BaseChartDirective } from 'ng2-charts';

import { Chart, registerables, ChartConfiguration, ChartData } from 'chart.js';
import { VmCostService } from '../../services/vm-cost.service';
Chart.register(...registerables);

// ── Interfaces ─────────────────────────────────────────────────────────────

export interface ForecastPoint {
  month: string;
  month_label: string;
  predicted: number;
  lower: number;
  upper: number;
  model: string;
}

export interface HistoricalPoint {
  month: string;
  total_cost: number;
  month_num: number;
  month_of_year: number;
  quarter: number;
  lag_1: number;
  lag_2: number;
  lag_3: number;
  rolling_3_mean: number;
  rolling_3_std: number;
  mom_change: number;
  mom_pct_change: number;
}

export interface Recommendation {
  id: string;
  titre: string;
  priorite: string;
  description: string;
  economie_mensuelle: number;
  economie_annuelle: number;
  effort: string;
  items_affectes: number;
  etapes: string[];
}

export interface KpiEntry {
  label: string;
  valeur: number;
}

export interface CostIntelligenceData {
  status: string;
  kpis: {
    last_actual: KpiEntry;
    next_forecast: KpiEntry;
    vs_last_month: { delta: number; delta_pct: number };
    monthly_delta: { delta: number; delta_pct: number };
  };
  summary: {
    total_instances: number;
    total_volumes: number;
    billing_months: number;
    best_model: string;
    monthly_cost_estimate: number;
  };
  forecast: ForecastPoint[];
  recommendations: Recommendation[];
  potential_savings: { mensuel: number; annuel: number };
  monthly_saving_potential: number;
  annual_saving_potential: number;
  historical_monthly?: HistoricalPoint[];
}

// ── Priority maps ──────────────────────────────────────────────────────────
const P_COLOR: Record<string, string> = {
  'critique':    '#ef4444',
  'haute':       '#f59e0b',
  'moyenne':     '#eab308',
  'strategique': '#22c55e',
  'basse':       '#22d3ee'
};
const P_BG: Record<string, string> = {
  'critique':    '#3d0a0a',
  'haute':       '#78450a',
  'moyenne':     '#3d3200',
  'strategique': '#0a3d1e',
  'basse':       '#0a4a54'
};
const P_RANK: Record<string, number> = {
  'critique':    0,
  'haute':       1,
  'moyenne':     2,
  'strategique': 3,
  'basse':       4
};

export const FC_COLORS = ['#22d3ee', '#60a5fa', '#a78bfa'];

@Component({
  selector: 'app-cost-intelligence',
  standalone: true,
  imports: [CommonModule, BaseChartDirective, DecimalPipe],
  templateUrl: './cost-intelligence.html',
  styleUrls: ['./cost-intelligence.scss']
})
export class CostIntelligence implements OnInit, OnDestroy {
  data: CostIntelligenceData | null = null;
  loading = true;
  error: string | null = null;
  activeTab: 'overview' | 'forecast' | 'recommendations' | 'raw' = 'overview';
  expandedRecs = new Set<string>();

  readonly fcColors = FC_COLORS;

  readonly tabs = [
    { id: 'overview',        label: 'Vue d\'ensemble' },
    { id: 'forecast',        label: 'Prévisions' },
    { id: 'recommendations', label: 'Recommandations' },
    { id: 'raw',             label: 'Données brutes' }
  ];

  animSavings  = 0;
  animLastCost = 0;
  animNextFc   = 0;
  animDelta    = 0;
  animCritical = 0;

  timelineChartData: ChartData<'line'>               = { labels: [], datasets: [] };
  timelineChartOptions: ChartConfiguration['options'] = {};
  momChartData: ChartData<'bar'>                     = { labels: [], datasets: [] };
  momChartOptions: ChartConfiguration['options']     = {};
  savingsPieData: ChartData<'doughnut'>              = { labels: [], datasets: [] };
  savingsPieOptions: ChartConfiguration['options']   = {};
  savingsBarData: ChartData<'bar'>                   = { labels: [], datasets: [] };
  savingsBarOptions: ChartConfiguration['options']   = {};
  ciChartData: ChartData<'line'>                     = { labels: [], datasets: [] };
  ciChartOptions: ChartConfiguration['options']      = {};

  private _timers: ReturnType<typeof setInterval>[] = [];

  constructor(
    private http: HttpClient,
    private vmCostService: VmCostService,
    private cdr: ChangeDetectorRef,
    private ngZone: NgZone
  ) {}

  ngOnInit(): void {
    this.vmCostService.getDashboardPRED().subscribe({
      next: (responseData: CostIntelligenceData) => {
        this.data    = responseData;
        this.loading = false;
        this.cdr.detectChanges();
        setTimeout(() => {
          this._buildAllCharts();
          this.cdr.detectChanges();
          this._startCounters();
        }, 0);
      },
      error: (err) => {
        console.error('Erreur de chargement :', err);
        this.error   = 'Erreur lors du chargement des données';
        this.loading = false;
        this.cdr.detectChanges();
      }
    });
  }

  ngOnDestroy(): void {
    this._timers.forEach(clearInterval);
  }

  // ── Getters ────────────────────────────────────────────────────────────────

  get recs(): Recommendation[] {
    if (!this.data?.recommendations?.length) return [];
    return [...this.data.recommendations].sort(
      (a, b) => (P_RANK[a.priorite] ?? 9) - (P_RANK[b.priorite] ?? 9)
    );
  }

  get criticalCount()       { return this.recs.filter((r) => r.priorite === 'critique').length; }
  get lastCost()            { return this.data?.kpis?.last_actual?.valeur ?? 0; }
  get costDelta()           { return this.data?.kpis?.monthly_delta?.delta ?? 0; }
  get nextFc()              { return this.data?.kpis?.next_forecast?.valeur ?? this.data?.forecast?.[0]?.predicted ?? 0; }
  get trendUp()             { return this.nextFc > this.lastCost; }
  get totalMonthlySavings() { return this.data?.monthly_saving_potential ?? 0; }
  get annualSavings()       { return this.data?.annual_saving_potential ?? 0; }
  get rawJson()             { return JSON.stringify(this.data, null, 2); }

  // ── Helpers ────────────────────────────────────────────────────────────────

  priorityColor(p: string) { return P_COLOR[p] ?? '#60a5fa'; }
  priorityBg(p: string)    { return P_BG[p]    ?? '#0a1a3d'; }

  priorityLabel(p: string): string {
    const labels: Record<string, string> = {
      'critique':    'Critique',
      'haute':       'Haute',
      'moyenne':     'Moyenne',
      'strategique': 'Stratégique',
      'basse':       'Basse'
    };
    return labels[p] ?? p;
  }

  savingsPct(rec: Recommendation): number {
    const total = this.totalMonthlySavings || 1;
    return Math.min(100, (rec.economie_mensuelle / total) * 100);
  }

  fmtMoney(n: number) { return '$' + Math.round(n).toLocaleString('fr-FR'); }
  fmtK(n: number)     { return n >= 1000 ? `$${(n / 1000).toFixed(1)}k` : `$${Math.round(n)}`; }
  fmtDate(iso: string) {
    if (!iso) return '';
    return new Date(iso).toLocaleDateString('fr-FR', { month: 'short', year: '2-digit' });
  }

  toggleRec(titre: string) {
    this.expandedRecs.has(titre) ? this.expandedRecs.delete(titre) : this.expandedRecs.add(titre);
  }
  isExpanded(titre: string) { return this.expandedRecs.has(titre); }

  // ── Counters ───────────────────────────────────────────────────────────────

  private _startCounters(): void {
    if (!this.data) return;
    this._animTo(this.totalMonthlySavings, (v) => (this.animSavings  = v));
    this._animTo(this.lastCost,            (v) => (this.animLastCost = v));
    this._animTo(this.nextFc,              (v) => (this.animNextFc   = v));
    this._animTo(Math.abs(this.costDelta), (v) => (this.animDelta    = v));
    this._animTo(this.criticalCount,       (v) => (this.animCritical = v));
  }

  private _animTo(target: number, setter: (v: number) => void, ms = 900): void {
    this.ngZone.runOutsideAngular(() => {
      let cur = 0;
      const inc = target / 55;
      const t = setInterval(() => {
        cur += inc;
        const done = cur >= target;
        const next = done ? Math.round(target) : Math.round(cur);
        this.ngZone.run(() => setter(next));
        if (done) clearInterval(t);
      }, ms / 55);
      this._timers.push(t);
    });
  }

  // ── Base chart config ──────────────────────────────────────────────────────

  private get _base(): ChartConfiguration['options'] {
    return {
      responsive: true,
      maintainAspectRatio: false,
      animation: { duration: 700 },
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: '#060d18',
          borderColor: '#162438',
          borderWidth: 1,
          titleColor: '#7aa8cc',
          bodyColor: '#c8dff0',
          padding: 10,
          callbacks: {
            label: (ctx) => {
              const raw = ctx.parsed as any;
              const val = typeof raw === 'object' ? (raw.y ?? raw.x) : raw;
              return ` ${ctx.dataset.label} : $${Math.round(val).toLocaleString('fr-FR')}`;
            }
          }
        }
      },
      scales: {
        x: { grid: { color: '#0f1e30' }, ticks: { color: '#4d7a9e', font: { size: 9 } }, border: { display: false } },
        y: {
          grid: { color: '#0f1e30' },
          ticks: { color: '#4d7a9e', font: { size: 9 }, callback: (v) => this.fmtK(+v) },
          border: { display: false }
        }
      }
    };
  }

  // ── Chart builders ─────────────────────────────────────────────────────────

  private _buildAllCharts(): void {
    if (!this.data) return;
    this._buildTimeline();
    this._buildMoM();
    this._buildSavingsPie();
    this._buildSavingsBar();
    this._buildCIChart();   // FIX: built independently, not a shallow copy
  }

  // ── FIX: Bridge logic — only add bridge when historical data exists ─────────
  private _buildTimeline(): void {
    const hist = this.data!.historical_monthly ?? [];
    const fc   = this.data!.forecast ?? [];
    const hLen = hist.length;

    // Bridge = last real value, used to visually connect real → forecast line
    // Only added when we have historical data
    const bridge = hLen > 0 ? Math.round(hist.at(-1)!.total_cost) : null;

    // Labels: all historical months + all forecast months
    const labels = [
      ...hist.map((m) => this.fmtDate(m.month)),
      ...fc.map((f) => f.month_label)
    ];

    // Réel dataset: historical values, then nulls for forecast positions
    const realData = [
      ...hist.map((m) => Math.round(m.total_cost)),
      ...fc.map(() => null as any)
    ];

    // FIX: Forecast/bounds datasets
    // When hist exists: [null × (hLen-1), bridge, fc[0], fc[1], ...]
    //   → line starts at last hist point and continues through forecast
    // When hist is EMPTY: [fc[0], fc[1], fc[2]]
    //   → no bridge needed, forecast fills all labels directly
    const fcPadding = hLen > 0
      ? [...new Array(Math.max(0, hLen - 1)).fill(null), bridge]
      : [];

    this.timelineChartData = {
      labels,
      datasets: [
        {
          label: 'Réel',
          data: realData,
          borderColor: '#f59e0b', backgroundColor: 'rgba(245,158,11,0.13)',
          fill: true, tension: 0.3, pointRadius: 4,
          pointBackgroundColor: '#f59e0b', borderWidth: 2.5, spanGaps: false
        },
        {
          label: 'Prévision',
          data: [...fcPadding, ...fc.map((f) => Math.round(f.predicted))],
          borderColor: '#22d3ee', backgroundColor: 'rgba(34,211,238,0.08)',
          fill: true, tension: 0.3, borderDash: [6, 3],
          pointRadius: 5, pointBackgroundColor: '#22d3ee', borderWidth: 2, spanGaps: false
        },
        {
          label: 'Borne supérieure',
          data: [...fcPadding, ...fc.map((f) => Math.round(f.upper))],
          borderColor: '#ef4444', backgroundColor: 'transparent',
          fill: false, tension: 0.3, borderDash: [2, 5],
          pointRadius: 0, borderWidth: 1, spanGaps: false
        },
        {
          label: 'Borne inférieure',
          data: [...fcPadding, ...fc.map((f) => Math.round(f.lower))],
          borderColor: '#22c55e', backgroundColor: 'transparent',
          fill: false, tension: 0.3, borderDash: [2, 5],
          pointRadius: 0, borderWidth: 1, spanGaps: false
        }
      ]
    };

    this.timelineChartOptions = {
      ...this._base,
      plugins: {
        ...this._base!.plugins,
        legend: {
          display: true,
          labels: { color: '#4d7a9e', font: { size: 10 }, boxWidth: 24, padding: 14 }
        }
      }
    };
  }

  // ── FIX: MoM chart — now uses historical_monthly from API ─────────────────
  private _buildMoM(): void {
    const hist = (this.data!.historical_monthly ?? [])
      .filter((m) => m.mom_pct_change != null && m.mom_pct_change !== 0);

    if (hist.length === 0) {
      // No data — show empty state gracefully
      this.momChartData = { labels: ['Pas de données'], datasets: [{ data: [0], backgroundColor: ['#1e3a4a'] }] };
      this.momChartOptions = { ...this._base };
      return;
    }

    const colors = hist.map((m) =>
      m.mom_pct_change > 0 ? 'rgba(239,68,68,0.82)' : 'rgba(34,197,94,0.82)'
    );

    this.momChartData = {
      labels: hist.map((m) => this.fmtDate(m.month)),
      datasets: [{
        label: 'Var. mensuelle %',
        data: hist.map((m) => +m.mom_pct_change.toFixed(2)),
        backgroundColor: colors,
        borderRadius: 4
      }]
    };

    this.momChartOptions = {
      ...this._base,
      plugins: {
        ...this._base!.plugins,
        tooltip: {
          ...this._base!.plugins!['tooltip'],
          callbacks: { label: (ctx) => ` ${(ctx.parsed as any).y?.toFixed(1)} %` }
        }
      },
      scales: {
        ...this._base!.scales,
        y: {
          ...this._base!.scales!['y'],
          ticks: {
            color: '#4d7a9e',
            font: { size: 9 },
            callback: (v) => `${v} %`
          }
        }
      }
    };
  }

  private _buildSavingsPie(): void {
    const withSavings = this.recs.filter((r) => r.economie_mensuelle > 0);
    const colors      = withSavings.map((r) => this.priorityColor(r.priorite));
    this.savingsPieData = {
      labels: withSavings.map((r) => r.titre.substring(0, 28)),
      datasets: [{
        data: withSavings.map((r) => Math.round(r.economie_mensuelle)),
        backgroundColor: colors.map((c) => c + 'cc'),
        borderColor: colors,
        borderWidth: 1,
        hoverOffset: 8
      }]
    };
    this.savingsPieOptions = {
      responsive: true, maintainAspectRatio: false, animation: { duration: 700 },
      plugins: {
        legend: {
          position: 'right',
          labels: { color: '#7aa8cc', font: { size: 9 }, boxWidth: 10, padding: 10 }
        },
        tooltip: {
          backgroundColor: '#060d18', borderColor: '#162438', borderWidth: 1, bodyColor: '#c8dff0',
          callbacks: {
            label: (ctx) => ` $${Math.round(+(ctx.raw as number)).toLocaleString('fr-FR')}/mois`
          }
        }
      }
    };
  }

  private _buildSavingsBar(): void {
    const sorted = [...this.recs]
      .filter((r) => r.economie_mensuelle > 0)
      .sort((a, b) => b.economie_mensuelle - a.economie_mensuelle);
    const colors = sorted.map((r) => this.priorityColor(r.priorite));
    this.savingsBarData = {
      labels: sorted.map((r) => r.titre.substring(0, 34)),
      datasets: [{
        label: 'Économie mensuelle',
        data: sorted.map((r) => Math.round(r.economie_mensuelle)),
        backgroundColor: colors.map((c) => c + 'dd'),
        borderColor: colors,
        borderWidth: 1,
        borderRadius: 4
      }]
    };
    this.savingsBarOptions = {
      ...this._base,
      indexAxis: 'y' as const,
      scales: {
        x: {
          grid: { color: '#0f1e30' },
          ticks: { color: '#4d7a9e', font: { size: 9 }, callback: (v) => this.fmtK(+v) },
          border: { display: false }
        },
        y: {
          grid: { color: '#0f1e30' },
          ticks: { color: '#94a3b8', font: { size: 9 } },
          border: { display: false }
        }
      }
    };
  }

  // ── FIX: CI chart built independently — shows forecast only with confidence band ──
  private _buildCIChart(): void {
    const hist = this.data!.historical_monthly ?? [];
    const fc   = this.data!.forecast ?? [];
    const hLen = hist.length;
    const bridge = hLen > 0 ? Math.round(hist.at(-1)!.total_cost) : null;

    // CI chart shows the FULL picture: all real history + all forecast with bands
    const allLabels = [
      ...hist.map((m) => this.fmtDate(m.month)),
      ...fc.map((f) => f.month_label)
    ];

    const fcPadding = hLen > 0
      ? [...new Array(Math.max(0, hLen - 1)).fill(null), bridge]
      : [];

    // Confidence band = fill between lower and upper
    this.ciChartData = {
      labels: allLabels,
      datasets: [
        {
          label: 'Réel',
          data: [
            ...hist.map((m) => Math.round(m.total_cost)),
            ...fc.map(() => null as any)
          ],
          borderColor: '#f59e0b', backgroundColor: 'transparent',
          fill: false, tension: 0.3, pointRadius: 3,
          pointBackgroundColor: '#f59e0b', borderWidth: 2, spanGaps: false
        },
        {
          label: 'Prévision',
          data: [...fcPadding, ...fc.map((f) => Math.round(f.predicted))],
          borderColor: '#22d3ee', backgroundColor: 'rgba(34,211,238,0.10)',
          fill: '+1', tension: 0.3, borderDash: [6, 3],   // fill toward upper
          pointRadius: 4, pointBackgroundColor: '#22d3ee', borderWidth: 2, spanGaps: false
        },
        {
          label: 'Borne supérieure',
          data: [...fcPadding, ...fc.map((f) => Math.round(f.upper))],
          borderColor: 'rgba(239,68,68,0.5)', backgroundColor: 'rgba(239,68,68,0.06)',
          fill: false, tension: 0.3, borderDash: [2, 5],
          pointRadius: 0, borderWidth: 1, spanGaps: false
        },
        {
          label: 'Borne inférieure',
          data: [...fcPadding, ...fc.map((f) => Math.round(f.lower))],
          borderColor: 'rgba(34,197,94,0.5)', backgroundColor: 'rgba(34,211,238,0.06)',
          fill: '-1', tension: 0.3, borderDash: [2, 5],   // fill toward forecast
          pointRadius: 0, borderWidth: 1, spanGaps: false
        }
      ]
    };

    this.ciChartOptions = {
      ...this._base,
      plugins: {
        ...this._base!.plugins,
        legend: {
          display: true,
          labels: { color: '#4d7a9e', font: { size: 10 }, boxWidth: 24, padding: 14 }
        }
      }
    };
  }
}
