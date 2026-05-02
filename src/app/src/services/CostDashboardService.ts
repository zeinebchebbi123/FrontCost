// src/app/services/cost-dashboard.service.ts
import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map, catchError, of, tap, throwError, timeout } from 'rxjs';
import { environment } from '../../../environments/environment';

// ── Response interfaces ─────────────────────────────────────────
export interface KPIs {
  total_instances: number;
  total_cost: number;
  total_owners: number;
  total_agences: number;
  total_bus: number;
  stopped_instances: number;
  running_instances: number;
}

export interface AgenceSummary {
  agence: string;
  total_instances: number;
  total_owners: number;
  total_bus: number;
  total_cost: number;
  stopped_instances: number;
  running_instances: number;
  percentage: number;
}

export interface OwnerSummary {
  demandeur: string;
  primary_agence: string;
  primary_bu: string;
  total_instances: number;
  total_agences: number;
  total_bus: number;
  total_cost: number;
  stopped_instances: number;
  percentage: number;
}

export interface BUSummary {
  bu: string;
  total_instances: number;
  total_owners: number;
  total_agences: number;
  total_cost: number;
  stopped_instances: number;
  running_instances: number;
  percentage: number;
}

export interface EnrichedInstance {
  instance_id: string;
  name: string;
  state: string;
  private_ip?: string;
  launch_date?: string;
  vpc_id?: string;
  vm_monthly_cost: number;
  volumes_cost: number;
  total_cost: number;
  disk_count: number;
  agence: string;
  bu: string;
  demandeur: string;
  nom_machine: string;
  description: string;
  volumes: any[];
}

export interface DrillDownResponse {
  status: string;
  summary: {
    total_instances: number;
    total_cost: number;
    total_owners?: number;
    total_bus?: number;
    stopped_instances: number;
    running_instances?: number;
  };
  data: EnrichedInstance[];
}

@Injectable({ providedIn: 'root' })
export class CostDashboardService {
  // ── Same baseUrl pattern as VmCostService ──
  private readonly baseUrl = environment.apiBaseUrl.replace(/\/$/, '');

  // ── Caches ────────────────────────────────────────────────────
  private overviewCache: { kpis: KPIs; mapping_coverage: any } | null = null;
  private agencesCache: AgenceSummary[] | null = null;
  private ownersCache: OwnerSummary[] | null = null;
  private busCache: BUSummary[] | null = null;
  private agenceDetailCache = new Map<string, DrillDownResponse>();
  private ownerDetailCache = new Map<string, DrillDownResponse>();

  constructor(private http: HttpClient) {}

  // ── getOverview ───────────────────────────────────────────────
  getOverview(forceRefresh = false): Observable<{ kpis: KPIs; mapping_coverage: any }> {
    if (!forceRefresh && this.overviewCache !== null) {
      return of(this.overviewCache);
    }

    return this.http.get<any>(`${this.baseUrl}/dashboard/overview`).pipe(
      timeout(60_000),
      map((res) => ({ kpis: res.kpis, mapping_coverage: res.mapping_coverage })),
      tap((data) => (this.overviewCache = data)),
      catchError((err) => {
        console.error('[Dashboard] overview error:', err);
        if (err.name === 'TimeoutError') {
          return throwError(() => new Error('Request timed out. Is FastAPI running?'));
        }
        return throwError(() => err);
      })
    );
  }

  // ── getAgences ────────────────────────────────────────────────
  getAgences(forceRefresh = false): Observable<AgenceSummary[]> {
    if (!forceRefresh && this.agencesCache !== null) {
      return of(this.agencesCache);
    }

    return this.http.get<any>(`${this.baseUrl}/dashboard/agences`).pipe(
      timeout(60_000),
      map((res) => res.data as AgenceSummary[]),
      tap((data) => (this.agencesCache = data)),
      catchError((err) => {
        console.error('[Dashboard] agences error:', err);
        return of([]);
      })
    );
  }

  // ── getAgenceDetail ───────────────────────────────────────────
  getAgenceDetail(
    agenceName: string,
    sortBy = 'total_cost',
    sortDir = 'desc',
    search = '',
    forceRefresh = false
  ): Observable<DrillDownResponse> {
    const cacheKey = `${agenceName}_${sortBy}_${sortDir}_${search}`;

    if (!forceRefresh && this.agenceDetailCache.has(cacheKey)) {
      return of(this.agenceDetailCache.get(cacheKey)!);
    }

    const params: any = { sort_by: sortBy, sort_dir: sortDir };
    if (search) params.search = search;

    return this.http.get<DrillDownResponse>(`${this.baseUrl}/dashboard/agence/${encodeURIComponent(agenceName)}`, { params }).pipe(
      timeout(60_000),
      tap((data) => this.agenceDetailCache.set(cacheKey, data)),
      catchError((err) => {
        console.error('[Dashboard] agence detail error:', err);
        return of({
          status: 'error',
          summary: { total_instances: 0, total_cost: 0, stopped_instances: 0 },
          data: [] as EnrichedInstance[]
        });
      })
    );
  }

  // ── getOwners ─────────────────────────────────────────────────
  getOwners(limit = 50, forceRefresh = false): Observable<OwnerSummary[]> {
    if (!forceRefresh && this.ownersCache !== null) {
      return of(this.ownersCache);
    }

    return this.http.get<any>(`${this.baseUrl}/dashboard/owners`, { params: { limit } }).pipe(
      timeout(60_000),
      map((res) => res.data as OwnerSummary[]),
      tap((data) => (this.ownersCache = data)),
      catchError((err) => {
        console.error('[Dashboard] owners error:', err);
        return of([]);
      })
    );
  }

  // ── getOwnerDetail ────────────────────────────────────────────
  getOwnerDetail(demandeurName: string, sortBy = 'total_cost', sortDir = 'desc', forceRefresh = false): Observable<DrillDownResponse> {
    const cacheKey = `${demandeurName}_${sortBy}_${sortDir}`;

    if (!forceRefresh && this.ownerDetailCache.has(cacheKey)) {
      return of(this.ownerDetailCache.get(cacheKey)!);
    }

    return this.http
      .get<DrillDownResponse>(`${this.baseUrl}/dashboard/owner/${encodeURIComponent(demandeurName)}`, {
        params: { sort_by: sortBy, sort_dir: sortDir }
      })
      .pipe(
        timeout(60_000),
        tap((data) => this.ownerDetailCache.set(cacheKey, data)),
        catchError((err) => {
          console.error('[Dashboard] owner detail error:', err);
          return of({
            status: 'error',
            summary: { total_instances: 0, total_cost: 0, stopped_instances: 0 },
            data: [] as EnrichedInstance[]
          });
        })
      );
  }

  // ── getBUs ────────────────────────────────────────────────────
  getBUs(forceRefresh = false): Observable<BUSummary[]> {
    if (!forceRefresh && this.busCache !== null) {
      return of(this.busCache);
    }

    return this.http.get<any>(`${this.baseUrl}/dashboard/bus`).pipe(
      timeout(60_000),
      map((res) => res.data as BUSummary[]),
      tap((data) => (this.busCache = data)),
      catchError((err) => {
        console.error('[Dashboard] BUs error:', err);
        return of([]);
      })
    );
  }

  // ── getMappingStats ───────────────────────────────────────────
  getMappingStats(): Observable<any> {
    return this.http.get<any>(`${this.baseUrl}/instance-mapping/stats`);
  }

  // ── clearCache ────────────────────────────────────────────────
  clearCache(): void {
    this.overviewCache = null;
    this.agencesCache = null;
    this.ownersCache = null;
    this.busCache = null;
    this.agenceDetailCache.clear();
    this.ownerDetailCache.clear();
  }
}
