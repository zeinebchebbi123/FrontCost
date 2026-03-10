import { ComponentFixture, TestBed } from '@angular/core/testing';

import { CostIntelligence } from './cost-intelligence';

describe('CostIntelligence', () => {
  let component: CostIntelligence;
  let fixture: ComponentFixture<CostIntelligence>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CostIntelligence]
    })
    .compileComponents();

    fixture = TestBed.createComponent(CostIntelligence);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
