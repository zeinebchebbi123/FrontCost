import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { catchError, Observable, of, tap, throwError, timeout } from 'rxjs';
import { environment } from '../../../environments/environment';
import { CostIntelligenceData } from '../app/cost-intelligence/cost-intelligence';

/** ====== API MODELS ====== */

export interface VolumeDto {
  volume_id: string;
  name: string;
  state: string;
  size_gb: number;
  type: string;
  iops: number;
  device: string;
  attach_date: string | null;
  encrypted: boolean;
  in_use: boolean;
  monthly_cost: number;
}

export interface VmDto {
  instance_id: string;
  name: string;
  state: string;
  private_ip: string | null;
  launch_date: string;
  vm_cost: number;
  disks_cost: number;
  volumes: VolumeDto[];
}

export interface InventoryResponse {
  status: 'success';
  account_id: number;
  vm_count: number;
  data: VmDto[];
}

interface AccountsResponse {
  status: string;
  data: AwsAccount[];
}

interface AwsAccount {
  id: number;
  name: string;
  amazon_name: string;
  owner_id: string;
  account_type: string;
  vpc_only: boolean;
  cluster_name: string;
  region: string;
  created_at: string;
  updated_at: string;
  status: AccountStatus;
}

interface AccountStatus {
  level: string;
  last_update: string;
}

export interface Disk {
  volume_id: string;
  size_gb: number;
  type: string;
  iops: number;
  monthly_cost: number;
}

export interface VmData {
  instance_id: string;
  name: string;
  state: string;
  vm_cost: number;
  disk_count: number;
  disks_cost: number;
  disks: Disk[];
}

export interface VmApiResponse {
  data: VmData[];
  has_more: boolean;
  count: number;
}

@Injectable({ providedIn: 'root' })
export class VmCostService {
  private readonly baseUrl = environment.apiBaseUrl.replace(/\/$/, '');

  // ── Caches ────────────────────────────────────────────────────────────────
  private inventoryCache = new Map<number, VmDto[]>();
  private optimizCache = new Map<number, any>();
  private previousCostCache = new Map<number, any>();
  private vmsCache = new Map<string, VmApiResponse>(); // key = "page_perPage"
  private accountsCache: AccountsResponse | null = null;
  private dashboardCache: CostIntelligenceData | null = null;

  constructor(private http: HttpClient) {}

  // ── getAccountInventory ───────────────────────────────────────────────────

  getAccountInventory(accountId: number, forceRefresh = false): Observable<InventoryResponse> {
    if (!forceRefresh && this.inventoryCache.has(accountId)) {
      const cached = this.inventoryCache.get(accountId)!;
      return of({ status: 'success' as const, account_id: accountId, vm_count: cached.length, data: cached });
    }

    return this.http
      .get<InventoryResponse>(`${this.baseUrl}/accounts/${accountId}/vms-disks`)
      .pipe(tap((res) => this.inventoryCache.set(accountId, res.data)));
  }

  // ── getDashboardPRED ──────────────────────────────────────────────────────

  getDashboardPRED(forceRefresh = false): Observable<CostIntelligenceData> {
    if (!forceRefresh && this.dashboardCache !== null) {
      return of(this.dashboardCache);
    }

    return this.http.get<CostIntelligenceData>(`${this.baseUrl}/accounts/cost-intelligence`).pipe(
      timeout(1_500_000),
      tap((data) => (this.dashboardCache = data)),
      catchError((err) => {
        if (err.name === 'TimeoutError') {
          return throwError(() => new Error('Request timed out. Is FastAPI running?'));
        }
        return throwError(() => err);
      })
    );
  }

  // ── getAccounts ───────────────────────────────────────────────────────────

  getAccounts(forceRefresh = false): Observable<AccountsResponse> {
    if (!forceRefresh && this.accountsCache !== null) {
      return of(this.accountsCache);
    }

    return this.http.get<AccountsResponse>(`${this.baseUrl}/accounts`).pipe(tap((res) => (this.accountsCache = res)));
  }

  // ── getVms ────────────────────────────────────────────────────────────────

  getVms(page: number, perPage: number, forceRefresh = false): Observable<VmApiResponse> {
    const cacheKey = `${page}_${perPage}`;

    if (!forceRefresh && this.vmsCache.has(cacheKey)) {
      return of(this.vmsCache.get(cacheKey)!);
    }

    return this.http
      .get<VmApiResponse>(`${this.baseUrl}/vms-with-disks?page=${page}&per_page=${perPage}`)
      .pipe(tap((res) => this.vmsCache.set(cacheKey, res)));
  }

  // ── getOptimizations ──────────────────────────────────────────────────────

  getOptimizations(accountId: number, forceRefresh = false): Observable<any> {
    if (!forceRefresh && this.optimizCache.has(accountId)) {
      return of(this.optimizCache.get(accountId)!);
    }

    return this.http
      .get<any>(`${this.baseUrl}/accounts/${accountId}/ai-optimize`)
      .pipe(tap((res) => this.optimizCache.set(accountId, res)));
  }

  // ── checkAnomalie ───────────────────────────────────────────────────────

  checkAnomaly(accountId: number): Observable<any> {
    return this.http.get<any>(`${this.baseUrl}/accounts/${accountId}/anomaly-check`).pipe();
  }
  getMonthlyNarrative(accountId: number): Observable<any> {
    return this.http.get<any>(`${this.baseUrl}/accounts/${accountId}/monthly-narrative`).pipe();
  }
  // ── getPreviousCost ───────────────────────────────────────────────────────

  getPreviousCost(accountId: number, forceRefresh = false): Observable<any> {
    if (!forceRefresh && this.previousCostCache.has(accountId)) {
      return of(this.previousCostCache.get(accountId)!);
    }

    return this.http
      .get<any>(`${this.baseUrl}/accounts/${accountId}/monthly-costs`)
      .pipe(tap((res) => this.previousCostCache.set(accountId, res)));
  }

  // ── clearCache ────────────────────────────────────────────────────────────

  /**
   * Pass an accountId to bust only per-account caches for that account.
   * Call with no argument to nuke everything.
   */
  clearCache(accountId?: number): void {
    if (accountId !== undefined) {
      this.inventoryCache.delete(accountId);
      this.optimizCache.delete(accountId);
      this.previousCostCache.delete(accountId);
      // vms cache is not account-scoped, leave it alone
    } else {
      this.inventoryCache.clear();
      this.optimizCache.clear();
      this.previousCostCache.clear();
      this.vmsCache.clear();
      this.accountsCache = null;
      this.dashboardCache = null;
    }
  }
  // ── AUTH: LOGIN ───────────────────────────────────────────

  login(username: string, password: string): Observable<any> {
    return this.http
      .post<any>(`${this.baseUrl.replace('/api', '')}/login`, {
        username,
        password
      })
      .pipe(
        tap((res) => {
          localStorage.setItem('token', res.access_token);

          // ✅ decode JWT to get role
          const payload = JSON.parse(atob(res.access_token.split('.')[1]));
          localStorage.setItem('role', payload.role);
          localStorage.setItem('username', payload.sub);
        })
      );
  }
  logout(): void {
    localStorage.removeItem('token');
    localStorage.removeItem('role');
    localStorage.removeItem('username');

    this.clearCache();
  }
  // ── AUTH HELPERS ───────────────────────────────────────────

  isLoggedIn(): boolean {
    return !!localStorage.getItem('token');
  }

  isAdmin(): boolean {
    return localStorage.getItem('role') === 'admin';
  }

  getRole(): string | null {
    return localStorage.getItem('role');
  }

  getToken(): string | null {
    return localStorage.getItem('token');
  }
}
