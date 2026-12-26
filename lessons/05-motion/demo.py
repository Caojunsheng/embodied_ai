"""求解两个末端目标，并检查简化点模型的一条路径。"""
from pathlib import Path
import sys
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / 'embodied'))
from sim import Sim, load

robot = Sim(load())
start = np.array([.386, -.215, .150])
end = np.array([.446, 0, .150])
for point in [start, end]:
    q = robot.solve(point, robot.q)
    error = np.linalg.norm(robot.tcp(robot.ik) - point) * 1000
    print('关节角 [rad]', q.round(3), '末端误差 [mm]', round(error, 4))
    assert error < .1

# 这里只计算工具中心到一个虚拟球的距离，未修改仿真场景。
center = (start + end) / 2
radius = .035


def clearance(a, b):
    delta = b - a
    t = np.clip((center - a) @ delta / (delta @ delta), 0, 1)
    return np.linalg.norm(a + t * delta - center) - radius


via = center + [0, 0, .11]
direct = clearance(start, end)
detour = min(clearance(start, via), clearance(via, end))
print('直达、绕行的最小间隙 [mm]', np.round(np.array([direct, detour])*1000, 2))
assert direct < 0 < detour
