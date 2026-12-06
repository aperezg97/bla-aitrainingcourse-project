import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ListItemsPage } from './list-items-page';

describe('ListItemsPage', () => {
  let component: ListItemsPage;
  let fixture: ComponentFixture<ListItemsPage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ListItemsPage],
    }).compileComponents();

    fixture = TestBed.createComponent(ListItemsPage);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should render content', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('p')?.textContent).toContain('list-items-page works!');
  });
});
