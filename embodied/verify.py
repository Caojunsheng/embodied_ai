import json,sys
from sim import Sim,load
m=load()
tests=[]
for task in ['single','stack','bridge']:
    for seed in range(0,11):
        span=96 if not seed else 84+seed*3
        r=Sim(m,seed).run(task,seed%2!=0,span)
        row=dict(task=task,seed=seed,span=span,reverse=seed%2!=0,ok=r['ok'],errors_mm=r['errors'],error=r['error'])
        tests.append(row)
        if not r['ok']: print(row)
        if r['ok']:
            for i in range(len(r['goals'])):
                assert any(f[4][i]==2 and f[1][(11+i)*7+2]>.12 for f in r['frames'])
print(len(tests),sum(t['ok'] for t in tests),max(max(t['errors_mm']) for t in tests))
open('results.json','w').write(json.dumps(tests,ensure_ascii=False,indent=2))
