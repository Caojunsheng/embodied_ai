"""Run all nine teaching examples without API credentials or a running server."""
from pathlib import Path
import json
import os
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
os.chdir(ROOT)
os.environ['OPENBLAS_NUM_THREADS'] = '1'
os.environ.pop('DEEPSEEK_API_KEY', None)
os.environ.pop('OPENAI_API_KEY', None)
out = ROOT / 'outputs'
out.mkdir(exist_ok=True)
lessons = sorted(Path('lessons').glob('[0-9][0-9]-*'))
assert [d.name[:2] for d in lessons] == [f'{i:02}' for i in range(1, 10)]
for i, folder in enumerate(lessons, 1):
    print('---', folder.name, flush=True)
    if i == 1:
        result = subprocess.check_output([sys.executable, folder / 'lesson.py'])
        rows = json.loads(result)
        (out / 'lesson01.json').write_bytes(result)
        assert [v['passed'] for v in rows] == [True, False, True]
        assert rows[1]['steps'][3]['contacts'] == 0
        assert rows[2]['steps'][8]['contacts'] == 2
        print('Final position errors (mm)', [v['error_mm'] for v in rows])
    elif i == 2:
        subprocess.run([sys.executable, folder / 'demo.py'], check=True)
        subprocess.run([sys.executable, folder / 'gate.py'], check=True)
        result = subprocess.check_output([sys.executable, folder / 'experiment.py'])
        (out / 'lesson02.json').write_bytes(result)
        print('Steps per device test', [r['steps'] for r in json.loads(result)])
    elif i == 7:
        subprocess.run(['node', folder / 'demo.mjs'], check=True)
        subprocess.run(['node', 'blocklab/test_provider.mjs'], check=True)
        subprocess.run(['node', 'blocklab/test_studio.mjs'], check=True)
        subprocess.run(['node', 'blocklab/test_arm.mjs'], check=True)
    else:
        subprocess.run([sys.executable, folder / 'demo.py'], check=True)
print('All lesson checks passed.')
