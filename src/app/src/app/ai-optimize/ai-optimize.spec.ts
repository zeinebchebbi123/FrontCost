import { ComponentFixture, TestBed } from '@angular/core/testing';

import { AiOptimize } from './ai-optimize';

describe('AiOptimize', () => {
  let component: AiOptimize;
  let fixture: ComponentFixture<AiOptimize>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AiOptimize]
    })
    .compileComponents();

    fixture = TestBed.createComponent(AiOptimize);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
