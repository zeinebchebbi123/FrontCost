import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  MatCell,
  MatCellDef,
  MatColumnDef,
  MatHeaderCell,
  MatHeaderCellDef,
  MatHeaderRow,
  MatHeaderRowDef,
  MatNoDataRow,
  MatRow,
  MatRowDef,
  MatTable
} from '@angular/material/table';
import { MatButton, MatIconButton } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { MatCard, MatCardContent, MatCardHeader, MatCardSubtitle, MatCardTitle } from '@angular/material/card';
import { MatFormField, MatLabel } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { MatProgressSpinner } from '@angular/material/progress-spinner';
import { MatChip } from '@angular/material/chips';
import { MatTooltip } from '@angular/material/tooltip';
import { VmCostService } from '../../services/vm-cost.service';
import { MatSort } from '@angular/material/sort';
import { MatOption, MatSelect } from '@angular/material/select';
import { Router } from '@angular/router';

// Interface definitions
interface AccountStatus {
  level: string;
  last_update: string;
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

interface AccountsResponse {
  status: string;
  data: AwsAccount[];
  count?: number;
  has_more?: boolean;
}

@Component({
  selector: 'app-accounts-list',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatNoDataRow,
    MatButton,
    MatIcon,
    MatCard,
    MatCardContent,
    MatFormField,
    MatLabel,
    MatInput,
    MatIconButton,
    MatProgressSpinner,
    MatTable,
    MatColumnDef,
    MatHeaderCell,
    MatHeaderCellDef,
    MatCell,
    MatCellDef,
    MatChip,
    MatTooltip,
    MatHeaderRowDef,
    MatHeaderRow,
    MatRow,
    MatRowDef,
    MatSort,
    MatSelect,
    MatOption,
    MatCardHeader,
    MatCardTitle,
    MatCardSubtitle
  ],
  templateUrl: './accounts-list.html',
  styleUrl: './accounts-list.scss'
})
export class AccountsList implements OnInit {
  accounts: AwsAccount[] = [];
  filteredAccounts: AwsAccount[] = [];
  loading = false; // used for spinner / UI state
  error = '';
  searchTerm = '';

  displayedColumns: string[] = ['amazon_name', 'name', 'status', 'owner_id', 'type', 'region', 'cluster_name', 'vpc_only', 'updated_at'];

  // Simple derived metrics for the header cards
  totalAccounts = 0;
  vpcOnlyCount = 0;
  recentUpdatesCount = 0;
  errorCount = 0;

  constructor(
    private router: Router,
    private vmCostService: VmCostService,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    // Load once when the component is created
    this.loadAccounts();
  }

  loadAccounts(): void {
    this.loading = true;

    this.vmCostService.getAccounts().subscribe({
      next: (response) => {
        // Wrap ALL updates in queueMicrotask
        queueMicrotask(() => {
          this.accounts = response.data || [];
          this.filteredAccounts = [...this.accounts];
          this.totalAccounts = this.accounts?.length || 0;
          this.cdr.detectChanges();
          this.loading = false;
        });
      },
      error: () => {
        queueMicrotask(() => {
          this.error = 'Failed to load accounts.';
          this.loading = false;
        });
      }
    });
  }

  onSearch(): void {
    if (!this.searchTerm.trim()) {
      this.filteredAccounts = this.accounts;
      return;
    }

    const term = this.searchTerm.toLowerCase();
    this.filteredAccounts = this.accounts.filter(
      (account) =>
        account.name.toLowerCase().includes(term) ||
        account.amazon_name.toLowerCase().includes(term) ||
        account.owner_id.includes(term) ||
        account.cluster_name?.toLowerCase().includes(term)
    );
  }

  getStatusClass(level: string): string {
    switch (level?.toLowerCase()) {
      case 'green':
        return 'status-green';
      case 'yellow':
        return 'status-yellow';
      case 'red':
        return 'status-red';
      default:
        return 'status-gray';
    }
  }

  getStatusIcon(level: string): string {
    switch (level?.toLowerCase()) {
      case 'green':
        return 'check_circle';
      case 'yellow':
        return 'warning';
      case 'red':
        return 'error';
      default:
        return 'help_outline';
    }
  }

  formatDate(dateString: string): string {
    if (!dateString) return 'N/A';
    try {
      const date = new Date(dateString);
      if (isNaN(date.getTime())) {
        return 'Invalid date';
      }
      return date.toLocaleDateString() + ' ' + date.toLocaleTimeString();
    } catch (error) {
      console.error('Error formatting date:', error);
      return 'Invalid date';
    }
  }

  refresh(): void {
    this.searchTerm = '';
    this.loadAccounts();
  }
  onAccountClick(account: AwsAccount): void {
    // Navigate to account details page with account ID
    this.router.navigate(['/Souscription_information', account.id], {
      state: { account } // Pass account data for display
    });
  }
  trackByAccountId(index: number, account: AwsAccount): number {
    return account.id;
  }
}
