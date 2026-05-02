// src/app/models/cost-dashboard.models.ts

// ── Mapping from Excel: Listes_des_instances.xlsx ──────────────
export interface InstanceMapping {
  Machine_id: string;
  'Nom-machine': string;
  BU: string;
  Agence: string;
  Demandeur: string;
  Description: string;
}

// ── CloudHealth enriched instance ──────────────────────────────
export interface EnrichedInstance {
  instance_id: string;
  name: string;
  state: string;
  private_ip?: string;
  launch_date?: string;
  vm_monthly_cost: number;
  volumes_cost: number;
  total_cost: number;
  disk_count: number;
  // From Excel mapping
  bu?: string;
  agence?: string;
  demandeur?: string;
  description?: string;
  volumes?: Volume[];
}

export interface Volume {
  volume_id: string;
  name: string;
  state: string;
  size_gb: number;
  type: string;
  iops: number;
  monthly_cost: number;
  encrypted: boolean;
  in_use: boolean;
}

// ── Aggregated views ───────────────────────────────────────────
export interface AgenceSummary {
  agence: string;
  total_instances: number;
  totalOwners: number;
  total_bus: number;
  total_cost: number;
  percentage: number;
  instances?: EnrichedInstance[];
}

export interface OwnerSummary {
  demandeur: string;
  primaryAgence: string;
  primaryBU: string;
  total_instances: number;
  total_agences: number;
  total_bus: number;
  total_cost: number;
  instances?: EnrichedInstance[];
}

export interface BUSummary {
  bu: string;
  total_instances: number;
  totalOwners: number;
  total_agences: number;
  total_cost: number;
  percentage: number;
}

// ── API responses ──────────────────────────────────────────────
export interface InventoryResponse {
  status: string;
  account_id: number;
  vm_count: number;
  data: any[];
}

export interface AccountInfo {
  id: number;
  name: string;
}

// ── CloudHealth Account Map (mirrors config.py ACCOUNT_MAP) ────
export const ACCOUNT_MAP: Record<number, string> = {
  2130303781568: 'fr_soprahrsoftware',
  2130303782065: 'fr_soprahrsoftware2',
  2130303784452: 'fr_soprahrsoftware3',
  2130303784510: 'fr_soprahrsoftware4',
  2130303784596: 'fr_soprahrsoftware5',
  2130303784608: 'fr_soprahrsoftware7',
  2130303785098: 'fr_soprahrsoftware8',
};
