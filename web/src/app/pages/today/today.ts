import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { httpResource } from '@angular/common/http';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { Home } from '../../core/types';
import { Reader } from '../../core/reader';
import { Spread } from '../../shared/spread';

@Component({
  imports:[RouterLink,Spread],changeDetection:ChangeDetectionStrategy.OnPush,
  templateUrl:'today.html'
})
export class Today {
  reader=inject(Reader);
  router=inject(Router);
  params=toSignal(inject(ActivatedRoute).queryParamMap);
  home=httpResource<Home>(()=>{
    const id=this.params()?.get('edition');
    return id===null || id===undefined ? '/api/home':'/api/home?edition='+encodeURIComponent(id);
  });
  groups=computed(()=>{
    const rows=this.home.value()?.stories.slice(1)??[];
    return ['Pakistan','World','Business','Technology','Sport','Entertainment'].map((name,i)=>({
      name,ur:['پاکستان','دنیا','کاروبار','ٹیکنالوجی','کھیل','تفریح'][i],
      items:rows.filter(s=>s.category===name.toLowerCase())
    }));
  });
  select(edition:string){
    this.router.navigate([],{queryParams:{edition:edition||null},queryParamsHandling:'merge'});
  }
}
