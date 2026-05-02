import { Component, inject, OnInit, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { VmCostService } from '../../services/vm-cost.service';
import { MatCard, MatCardContent, MatCardHeader, MatCardSubtitle, MatCardTitle } from '@angular/material/card';
import { MatProgressSpinner } from '@angular/material/progress-spinner';
import { MatIcon } from '@angular/material/icon';
import { MatButton, MatIconButton } from '@angular/material/button';
import { MatTooltip } from '@angular/material/tooltip';
import { DatePipe, DecimalPipe, NgClass } from '@angular/common';
import { MatDivider } from '@angular/material/list';
import {
  MatCell, MatColumnDef, MatHeaderCell, MatHeaderRow,
  MatHeaderRowDef, MatRow, MatRowDef, MatTable
} from '@angular/material/table';


@Component({
  selector: 'app-ai-optimize',
  imports: [
    MatCard,
    MatCardContent,
    MatProgressSpinner,
    MatIcon,
    MatIconButton,
    MatTooltip,
    NgClass,
    MatCardHeader,
    MatCardTitle,
    MatCardSubtitle,
    MatDivider,
    MatTable,
    MatColumnDef,
    MatHeaderCell,
    MatCell,
    DecimalPipe,
    MatButton,
    DatePipe,
    MatHeaderRow,
    MatRow,
    MatRowDef,
    MatHeaderRowDef
  ],
  templateUrl: './ai-optimize.html',
  styleUrl: './ai-optimize.scss',
  standalone: true
})
export class AiOptimize implements OnInit {
  private route  = inject(ActivatedRoute);
  private router = inject(Router);
  private http   = inject(HttpClient);

  constructor(private vmService: VmCostService) {}

  accountId = signal<number>(0);
  data      = signal<any | null>(null);
  loading   = signal(true);
  error     = signal<string | null>(null);

  mlTableColumns = ['resource_type', 'name', 'action', 'monthly_cost', 'confidence', 'monthly_saving', 'rationale'];
  readonly today = new Date();

  ngOnInit(): void {
    const id = Number(this.route.snapshot.paramMap.get('accountId'));
    this.accountId.set(id);
    this.loadData(id);
  }

  loadData(accountId: number): void {
    this.loading.set(true);
    this.error.set(null);

    this.vmService.getOptimizations(accountId).subscribe({
      next: (res) => {
        console.log('AI Optimize Response:', res);
        this.data.set(res);
        this.loading.set(false);
      },
      error: (err) => {
        this.error.set(err?.error?.detail ?? 'Erreur lors du chargement.');
        this.loading.set(false);
      }
    });
  }

  get allWarnings(): string[] {
    const d = this.data();
    if (!d) return [];
    return [
      ...(d.billing?.warnings          ?? []),
      ...(d.ai_report?.pipeline_warnings ?? []),
      ...(d.warnings                    ?? []),
    ];
  }

  // ── Model comparison helper ───────────────────────────────────────────────
  hasModelComparison(d: any): boolean {
    return (
      d?.model_comparison &&
      d.model_comparison?.models?.length >= 2 &&
      d.months_available >= 2
    );
  }

  // ── Navigation ───────────────────────────────────────────────────────────
  goBack(): void {
    this.router.navigate(['/Souscription_information/', this.accountId()]);
  }

  refresh(): void {
    this.loadData(this.accountId());
  }

  // ── Display helpers ───────────────────────────────────────────────────────

  scoreColor(score: number): string {
    if (score >= 80) return 'score-excellent';
    if (score >= 60) return 'score-good';
    if (score >= 40) return 'score-fair';
    return 'score-poor';
  }

  priorityClass(priority: string): string {
    const map: Record<string, string> = {
      critique:    'priority-critical',
      strategique: 'priority-strategic',
      haute:       'priority-high',
      moyenne:     'priority-medium',
      critical:    'priority-critical',
      high:        'priority-high',
      medium:      'priority-medium',
      low:         'priority-low',
    };
    return map[priority] ?? 'priority-low';
  }

  riskClass(risk: string): string {
    const map: Record<string, string> = {
      none:   'risk-none',
      faible: 'risk-low',
      low:    'risk-low',
      moyen:  'risk-medium',
      medium: 'risk-medium',
      high:   'risk-high',
    };
    return map[risk] ?? 'risk-low';
  }

  confidenceBar(conf: number): number {
    return Math.round((conf ?? 0) * 100);
  }

  momIcon(pct: number): string {
    if (!pct) return 'trending_flat';
    return pct > 0 ? 'trending_up' : pct < 0 ? 'trending_down' : 'trending_flat';
  }

  momClass(pct: number): string {
    if (!pct) return 'trend-flat';
    return pct > 5 ? 'trend-up' : pct < -5 ? 'trend-down' : 'trend-flat';
  }

  actionIcon(action: string): string {
    const map: Record<string, string> = {
      'Résilier':             'delete_forever',
      'Terminate':            'delete_forever',
      'Réduire la taille':    'compress',
      'Downsize':             'compress',
      'Buy Reserved Instance':'bookmark_added',
      'Supprimer':            'delete',
      'Delete':               'delete',
      'Migrer vers gp3':      'upgrade',
      'Migrate to gp3':       'upgrade',
      'Reduce IOPS':          'speed',
      'Keep':                 'check_circle',
    };
    return map[action] ?? 'help_outline';
  }

  actionClass(action: string): string {
    const map: Record<string, string> = {
      'Résilier':             'action-terminate',
      'Terminate':            'action-terminate',
      'Buy Reserved Instance':'action-ri',
      'Réduire la taille':    'action-downsize',
      'Downsize':             'action-downsize',
      'Supprimer':            'action-delete',
      'Delete':               'action-delete',
      'Migrer vers gp3':      'action-migrate',
      'Migrate to gp3':       'action-migrate',
      'Reduce IOPS':          'action-iops',
    };
    return map[action] ?? '';
  }

  // Merge EC2 + EBS ML recs sorted by saving for the unified table
  get topMlRecs(): any[] {
    const d = this.data();
    if (!d) return [];
    return [
      ...(d.ml_optimizer?.ec2_recommendations ?? []),
      ...(d.ml_optimizer?.ebs_recommendations ?? []),
    ]
      .filter((r) => r.monthly_saving > 0)
      .sort((a, b) => b.monthly_saving - a.monthly_saving)
      .slice(0, 20);
  }

  protected exportReport() {}
}
