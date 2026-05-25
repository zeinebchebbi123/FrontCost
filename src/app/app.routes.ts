import { Routes } from '@angular/router';
import { AdminComponent } from '../app/theme/layout/admin/admin.component';
import { GuestComponent } from '../app/theme/layout/guest/guest.component';
import { Login } from '././src/app/login/login';

export const routes: Routes = [
  {
    path: '',
    redirectTo: 'login',
    pathMatch: 'full'
  },
  {
    path: 'login',
    component: GuestComponent,
    children: [{ path: '', component: Login }]
  },
  {
    path: '',
    component: AdminComponent,
    children: [
      {
        path: 'default',
        loadComponent: () => import('./src/app/components/dashboard/dashboard.component').then((c) => c.DashboardComponent)
      },
      {
        path: 'virtual_machine',
        loadComponent: () => import('./src/app/cost-intelligence/cost-intelligence').then((c) => c.CostIntelligence)
      },
      {
        path: 'Virtual_machine',
        loadComponent: () => import('./src/app/cost-intelligence/cost-intelligence').then((c) => c.CostIntelligence)
      },
      {
        path: 'virtual_machine_cost',
        loadComponent: () => import('./src/app/vm-cost-table/vm-cost-table').then((c) => c.VmCostTable)
      },
      {
        path: 'Virtual_machine_cost',
        loadComponent: () => import('./src/app/vm-cost-table/vm-cost-table').then((c) => c.VmCostTable)
      },
      {
        path: 'ai-optimize/:accountId',
        loadComponent: () => import('./src/app/ai-optimize/ai-optimize').then((c) => c.AiOptimize)
      },
      {
        path: 'souscription_information',
        loadComponent: () => import('./src/app/accounts-list/accounts-list').then((c) => c.AccountsList)
      },
      {
        path: 'Souscription_information',
        loadComponent: () => import('./src/app/accounts-list/accounts-list').then((c) => c.AccountsList)
      },
      {
        path: 'souscription_information/:id',
        loadComponent: () => import('./src/app/account-details/account-details').then((c) => c.AccountDetailsComponent)
      },
      {
        path: 'Souscription_information/:id',
        loadComponent: () => import('./src/app/account-details/account-details').then((c) => c.AccountDetailsComponent)
      }
    ]
  },
  { path: '**', redirectTo: 'login' }
];
