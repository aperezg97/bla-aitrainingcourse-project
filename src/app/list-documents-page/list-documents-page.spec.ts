import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ListDocumentsPage } from './list-documents-page';

describe('ListDocumentsPage', () => {
  let component: ListDocumentsPage;
  let fixture: ComponentFixture<ListDocumentsPage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ListDocumentsPage],
    }).compileComponents();

    fixture = TestBed.createComponent(ListDocumentsPage);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
