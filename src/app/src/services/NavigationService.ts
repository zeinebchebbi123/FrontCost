// src/app/services/navigation.service.ts
import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';
import { VmCostService } from './vm-cost.service';
import { NavigationItem } from '../../theme/layout/admin/navigation/navigation';

@Injectable({
  providedIn: 'root'
})
export class NavigationService {
  private navigationSubject = new BehaviorSubject<NavigationItem[]>([]);
  public navigation$ = this.navigationSubject.asObservable();

  constructor(private vmCostService: VmCostService) {
    // Optional: load navigation immediately on service creation
    this.loadNavigation();
  }

  loadNavigation(): void {
    // Base navigation structure
    const baseNavigation: NavigationItem[] = [
      {
        id: 'dashboard',
        title: 'Dashboard',
        type: 'group',
        icon: 'icon-navigation',
        children: [
          {
            id: 'default',
            title: 'Dashboard',
            type: 'item',
            classes: 'nav-item',
            url: '/default',
            icon: 'ti ti-dashboard',
            breadcrumbs: false
          }
        ]
      },
      {
        id: 'virtual_machine_cost',
        title: 'Virtual Machine Cost',
        type: 'item',
        classes: 'nav-item',
        url: '/Virtual_machine_cost',
        icon: 'ti ti-money'
      },
      {
        id: 'Virtual_machine',
        title: 'Les coûts estimés',
        type: 'item',
        classes: 'nav-item',
        url: '/Virtual_machine',
        icon: 'ti ti-money'
      },
      {
        id: 'Souscription_information',
        title: 'Souscription',
        type: 'collapse',
        classes: 'nav-item',
        url: '/Souscription_information',
        icon: 'ti ti-building',
        children: []
      }
    ];

    // Emit initial (empty or base) navigation
    this.navigationSubject.next([...baseNavigation]); // ← FIX 1: pass value

    // Load accounts and update navigation
    this.vmCostService.getAccounts().subscribe({
      next: (response) => {
        const accounts = response.data || [];
        const accountChildren = this.buildAccountChildren(accounts);

        // Update the "Souscription Information" item with account children
        const updatedNavigation: NavigationItem[] = baseNavigation.map((item) => {
          if (item.id === 'Souscription_information') {
            return {
              ...item,
              children: [
                ...accountChildren
                // Uncomment if you want an "All Accounts" entry
                // {
                //   id: 'all_accounts',
                //   title: 'All Accounts',
                //   type: 'item',
                //   classes: 'nav-item',
                //   url: '/Souscription_information',
                //   icon: 'ti ti-list',
                //   breadcrumbs: false
                // },
              ]
            };
          }
          return item;
        });

        // Emit the updated navigation
        this.navigationSubject.next(updatedNavigation); // ← FIX 2: pass value
      },
      error: (err) => {
        console.error('Error loading navigation:', err);
        // Optional: emit base navigation on error so sidebar doesn't stay empty
        this.navigationSubject.next([...baseNavigation]);
      }
    });
  }

  private buildAccountChildren(accounts: any[]): NavigationItem[] {
    return accounts.map(
      (account): NavigationItem => ({
        id: `account_${account.id}`,
        title: account.amazon_name || account.name || `Account ${account.id}`,
        type: 'item',
        classes: 'nav-item',
        url: `/Souscription_information/${account.id}`,
        breadcrumbs: false
      })
    );
  }
}
