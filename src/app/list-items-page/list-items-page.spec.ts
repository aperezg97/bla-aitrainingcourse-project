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

  it('should render content', async () => {
    fixture.componentRef.setInput('item', { id: 7, name: 'Widget' });
    await fixture.whenStable();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain('Item ID: 7');
    expect(compiled.textContent).toContain('Item Name: Widget');
    expect(compiled.querySelector('button')?.textContent).toContain('Click Me');
  });

  it('should update the button label on click', async () => {
    vi.spyOn(console, 'log').mockImplementation(() => undefined);
    fixture.componentRef.setInput('item', { id: 7, name: 'Widget' });
    await fixture.whenStable();

    const button = (fixture.nativeElement as HTMLElement).querySelector('button') as HTMLButtonElement;
    button.click();
    await fixture.whenStable();

    expect(button.textContent).toContain('Clicked on Widget');
  });
});
