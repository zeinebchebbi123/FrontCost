// Angular import
import { Component, OnInit, output, inject, ChangeDetectorRef } from '@angular/core';
import { Location } from '@angular/common';
import { RouterModule } from '@angular/router';

//theme version
import { environment } from 'src/environments/environment';

// project import
import { NavigationItem } from '../navigation';

import { NavCollapseComponent } from './nav-collapse/nav-collapse.component';
import { NavGroupComponent } from './nav-group/nav-group.component';
import { NavItemComponent } from './nav-item/nav-item.component';

// NgScrollbarModule
import { SharedModule } from 'src/app/theme/shared/shared.module';
import { NavigationService } from '../../../../../src/services/NavigationService';

@Component({
  selector: 'app-nav-content',
  imports: [RouterModule, NavCollapseComponent, NavGroupComponent, NavItemComponent, SharedModule],
  templateUrl: './nav-content.component.html',
  styleUrl: './nav-content.component.scss'
})
export class NavContentComponent implements OnInit {
  private location = inject(Location);
  private cdr = inject(ChangeDetectorRef);
  // public props
  NavCollapsedMob = output();
  SubmenuCollapse = output();

  // version
  title = 'Demo application for version numbering';
  currentApplicationVersion = environment.appVersion;

  navigations: NavigationItem[] = []; // ← Initialize as empty array
  windowWidth: number;

  // Constructor
  constructor(private navigationService: NavigationService) {
    this.windowWidth = window.innerWidth;
  }

  // Life cycle events
  ngOnInit() {
    // Subscribe to dynamic navigation with queueMicrotask to avoid change detection error
    this.navigationService.navigation$.subscribe((items) => {
      queueMicrotask(() => {
        // ← WRAP IN queueMicrotask
        console.log('[NavContent] Received navigation items:', items);
        this.navigations = items;
        this.cdr.detectChanges(); // ← MANUALLY TRIGGER CHANGE DETECTION
      });
    });

    // Load navigation after a small delay
    queueMicrotask(() => {
      // ← WRAP THIS TOO
      this.navigationService.loadNavigation();
    });

    if (this.windowWidth < 1025) {
      setTimeout(() => {
        (document.querySelector('.coded-navbar') as HTMLDivElement).classList.add('menupos-static');
      }, 500);
    }
  }

  fireOutClick() {
    let current_url = this.location.path();
    // eslint-disable-next-line
    // @ts-ignore
    if (this.location['_baseHref']) {
      // eslint-disable-next-line
      // @ts-ignore
      current_url = this.location['_baseHref'] + this.location.path();
    }
    const link = "a.nav-link[ href='" + current_url + "' ]";
    const ele = document.querySelector(link);
    if (ele !== null && ele !== undefined) {
      const parent = ele.parentElement;
      const up_parent = parent?.parentElement?.parentElement;
      const last_parent = up_parent?.parentElement;
      if (parent?.classList.contains('coded-hasmenu')) {
        parent.classList.add('coded-trigger');
        parent.classList.add('active');
      } else if (up_parent?.classList.contains('coded-hasmenu')) {
        up_parent.classList.add('coded-trigger');
        up_parent.classList.add('active');
      } else if (last_parent?.classList.contains('coded-hasmenu')) {
        last_parent.classList.add('coded-trigger');
        last_parent.classList.add('active');
      }
    }
  }
}
