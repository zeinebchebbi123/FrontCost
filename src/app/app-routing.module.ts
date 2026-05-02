import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { AdminComponent } from './theme/layout/admin/admin.component';
import { GuestComponent } from './theme/layout/guest/guest.component';

const routes: Routes = [
  {
    path: '',
    component: AdminComponent,
    children: [
      {
        path: '',
        redirectTo: '/default',
        pathMatch: 'full'
      },
      {
        path: 'default',
        loadComponent: () => import('./src/app/components/dashboard/dashboard.component').then((c) => c.DashboardComponent)
      },
      // Fallback for links pointing to `/typography` in the free template
      // (this template does not ship with a Typography page).
      // Redirect any `/typography` navigation to the default dashboard.
      {
        path: 'typography',
        redirectTo: '/default',
        pathMatch: 'full'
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
        path: 'Virtual_machine',
        loadComponent: () => import('./src/app/cost-intelligence/cost-intelligence').then((c) => c.CostIntelligence)
      },

      {
        path: 'Souscription_information',
        loadComponent: () => import('./src/app/accounts-list/accounts-list').then((c) => c.AccountsList)
      },
      {
        path: 'Souscription_information/:id',
        loadComponent: () => import('./src/app/account-details/account-details').then((c) => c.AccountDetails)
      },
      {
        path: 'sample-page',
        loadComponent: () => import('./demo/other/sample-page/sample-page.component').then((c) => c.SamplePageComponent)
      }
    ]
  },
  {
    path: '',
    component: GuestComponent,
    children: [
      {
        path: 'login',
        loadComponent: () => import('./demo/pages/authentication/login/login.component').then((c) => c.LoginComponent)
      },
      {
        path: 'register',
        loadComponent: () => import('./demo/pages/authentication/register/register.component').then((c) => c.RegisterComponent)
      }
    ]
  }
];

@NgModule({
  imports: [RouterModule.forRoot(routes)],
  exports: [RouterModule]
})
export class AppRoutingModule {}
