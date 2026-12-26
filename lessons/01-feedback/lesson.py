"""第一课：同一个搬运任务，在第一次观测出错时比较两种策略。

只用于本项目的 MuJoCo 模拟器。教学中省略旋转，夹爪始终朝下。
仓库根目录运行 embodied/.venv/bin/python lessons/01-feedback/lesson.py
"""
from typing import NamedTuple, Protocol


class Observation(NamedTuple):
    cube: tuple[float, float, float]  # 底座坐标系，毫米，方块中心
    contacts: int                    # 接触方块的手指数量


class Robot(Protocol):
    def observe(self) -> Observation: ...
    def move(self, xyz_mm, width_mm): ...  # 教学简化：等待动作结束后返回


GOAL = (446, 0, 20)


def transport(robot: Robot, check_lift: bool):
    """先读这段任务逻辑。它不需要知道关节数量、驱动型号或 MuJoCo 的函数。"""
    for attempt in range(2):
        x, y, z = robot.observe().cube
        robot.move((x, y, 150), 75)    # 张爪，接近
        robot.move((x, y, z + 1), 75)  # 下降
        robot.move((x, y, z + 1), 17)  # 指令开度 17 mm，实际开度取决于接触
        robot.move((x, y, 150), 17)    # 提起
        obs = robot.observe()
        lifted = obs.contacts == 2 and obs.cube[2] > 120
        if not check_lift or lifted:
            break
        robot.move((x, y, 150), 75)    # 本例已在空中，松开并重新观测
    else:
        return '两次抓取未通过，停止'

    gx, gy, gz = GOAL
    robot.move((gx, gy, 150), 17)
    robot.move((gx, gy, gz + 3), 17)
    robot.move((gx, gy, gz + 3), 75)
    robot.move((gx, gy, 150), 75)
    return '动作结束，等待验收'


class MuJoCoAdapter:
    """再看适配层。将毫米转换成仿真器的米，封装夹爪和接触读数。"""
    def __init__(self, model, first_error_mm):
        from sim import Sim
        self.sim = Sim(model)
        self.first_error_mm = first_error_mm
        self.steps = []

    def observe(self):
        x, y, z = self.sim.part(0) * 1000
        # 仅首次定位偏移，后续恢复准确观测。模拟器中的方块没有移动。
        y += self.first_error_mm
        self.first_error_mm = 0
        return Observation((x, y, z), self.sim.contact(0))

    def move(self, xyz_mm, width_mm):
        target = [v / 1000 for v in xyz_mm]
        self.sim.move('教学动作', target, width_mm / 1000, 1.48, .44)
        self.record()

    def record(self):
        s = self.sim
        self.steps.append(dict(
            seconds=round(float(s.d.time), 2),
            tcp_mm=(s.tcp(s.d) * 1000).round(2).tolist(),
            cube_mm=(s.part(0) * 1000).round(2).tolist(),
            contacts=s.contact(0),
            opening_mm=round(float(s.d.qpos[7:9].sum()) * 1000, 2),
        ))


def experiment(model, error, feedback):
    import numpy as np
    robot = MuJoCoAdapter(model, error)
    result = transport(robot, feedback)
    s = robot.sim
    s.drive(s.q, s.d.ctrl[7] * .08 / 255, 1.0)
    robot.record()
    # 独立验收：使用模拟器中红方块的真实位置，避免用错误观测给自己打分。
    distance = float(np.linalg.norm(s.part(0) * 1000 - GOAL))
    stable = max(abs(s.d.qvel[9:15])) < .015
    passed = distance < 5 and stable and s.contact(0) == 0
    return dict(first_error_mm=error, check_lift=feedback, outcome=result,
                error_mm=round(distance, 2), passed=bool(passed), steps=robot.steps)


if __name__ == '__main__':
    import sys, json
    from pathlib import Path
    here = Path(__file__).resolve().parent
    sys.path.insert(0, str(here.parents[1] / 'embodied'))
    from sim import load
    model = load()
    runs = [experiment(model, err, check) for err, check in [(0, True), (60, False), (60, True)]]
    print(json.dumps(runs, ensure_ascii=False, indent=2))
