import { ComponentFixture, TestBed } from '@angular/core/testing';

import { VmCostTable } from './vm-cost-table';

describe('VmCostTable', () => {
  let component: VmCostTable;
  let fixture: ComponentFixture<VmCostTable>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [VmCostTable]
    })
    .compileComponents();

    fixture = TestBed.createComponent(VmCostTable);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
