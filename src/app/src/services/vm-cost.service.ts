import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { catchError, Observable, of, tap, throwError, timeout } from 'rxjs';
import { environment } from '../../../environments/environment';
import { CostIntelligenceData } from '../app/cost-intelligence/cost-intelligence';

/** ====== API MODELS (aligned with the backend /api/accounts/{id}/inventory) ====== */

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

  // Cache: accountId → VmDto[]
  private inventoryCache = new Map<number, VmDto[]>();

  // Cache: single entry for the dashboard prediction
  private dashboardCache: CostIntelligenceData | null = null;

  constructor(private http: HttpClient) {}

  getAccountInventory(accountId: number, forceRefresh = false): Observable<InventoryResponse> {
    if (!forceRefresh && this.inventoryCache.has(accountId)) {
      const cached = this.inventoryCache.get(accountId)!;
      return of({
        status: 'success' as const,
        account_id: accountId,
        vm_count: cached.length,
        data: cached
      });
    }

    const url = `${this.baseUrl}/accounts/${accountId}/vms-disks`;

    return this.http.get<InventoryResponse>(url).pipe(tap((res) => this.inventoryCache.set(accountId, res.data)));
  }

  getDashboardPRED(forceRefresh = false): Observable<CostIntelligenceData> {
    if (!forceRefresh && this.dashboardCache !== null) {
      return of(this.dashboardCache);
    }

    const url = `${this.baseUrl}/accounts/cost-intelligence`;

    return this.http.get<CostIntelligenceData>(url).pipe(
      timeout(1500000),
      tap((data) => (this.dashboardCache = data)),
      catchError((err) => {
        if (err.name === 'TimeoutError') {
          return throwError(() => new Error('Request timed out. Is FastAPI running?'));
        }
        return throwError(() => err);
      })
    );
  }

  /** Call this to manually bust the cache (e.g. after a user-triggered refresh) */
  clearCache(accountId?: number): void {
    if (accountId !== undefined) {
      this.inventoryCache.delete(accountId);
    } else {
      this.inventoryCache.clear();
      this.dashboardCache = null;
    }
  }

  getAccounts(): Observable<AccountsResponse> {
    return this.http.get<AccountsResponse>(`${this.baseUrl}/accounts`);
  }

  getVms(page: number, perPage: number): Observable<VmApiResponse> {
    const url = `${this.baseUrl}/vms-with-disks?page=${page}&per_page=${perPage}`;
    return this.http.get<VmApiResponse>(url);
  }

  getOptimizations(accountId: number): Observable<any> {
    return this.http.get<any>(`${this.baseUrl}/accounts/${accountId}/ai-optimize`);
  }
}
