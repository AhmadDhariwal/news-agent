import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { httpResource } from '@angular/common/http';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { Detail } from '../../core/types';
import { safe } from '../../core/reader';
import { Spread } from '../../shared/spread';

@Component({
  imports:[RouterLink,Spread],changeDetection:ChangeDetectionStrategy.OnPush,
  templateUrl:'story.html'
})
export class StoryPage {
  safe=safe;
  params=toSignal(inject(ActivatedRoute).paramMap);
  story=httpResource<Detail>(()=>'/api/stories/'+encodeURIComponent(this.params()?.get('id')??''));
}
