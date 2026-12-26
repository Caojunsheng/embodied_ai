"""从教学快照构造行为克隆样本，不训练模型。"""
from pathlib import Path
import json

runs = json.loads((Path(__file__).resolve().parents[1] / '01-feedback/runs.json').read_text())
samples = []
for episode, run in enumerate(runs):
    if not run['passed']:
        continue
    # 只取第一次提起后的观测，标签从记录的后续行为人工标注。
    s = run['steps'][3]
    next_step = run['steps'][4]
    label = '张爪重试' if next_step['opening_mm'] > 60 else '搬运'
    samples.append({'episode': episode, 'contacts': s['contacts'],
                    'opening_mm': s['opening_mm'], 'action': label})
assert [s['action'] for s in samples] == ['搬运', '张爪重试']
print(json.dumps(samples, ensure_ascii=False, indent=2))
