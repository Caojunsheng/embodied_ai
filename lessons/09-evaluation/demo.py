"""按任务汇总，验证每一类测试的覆盖范围。"""
import json
from pathlib import Path
from statistics import mean

rows = json.loads((Path(__file__).resolve().parents[2] / 'embodied/results.json').read_text())
assert len(rows) == 33
for task, n in [('single', 1), ('stack', 2), ('bridge', 3)]:
    group = [r for r in rows if r['task'] == task]
    assert len(group) == 11 and {r['seed'] for r in group} == set(range(11))
    assert all(len(r['errors_mm']) == n for r in group)
    errors = [max(r['errors_mm']) for r in group]
    passed = sum(r['ok'] for r in group)
    print(f'{task:7} {passed}/{len(group)}  每次最大误差均值 {mean(errors):.3f} mm  最坏 {max(errors):.2f} mm')
