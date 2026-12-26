"""把第 1 课未经改动的 transport 接到两种模拟设备接口上。仅用于教学仿真。"""
from pathlib import Path
from math import dist
import json
import sys

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'lessons/01-feedback'))
sys.path.insert(0, str(ROOT / 'embodied'))
from lesson import GOAL, Observation, transport
from sim import Sim, load


class DriverMM:
    """模拟 A 厂商。单位为毫米，调用会等待本动作的仿真时间结束。"""
    def __init__(self, sim):
        self.sim = sim

    def read_mm(self):
        return tuple(self.sim.part(0) * 1000), self.sim.contact(0)

    def drive_mm(self, x, y, z, opening):
        self.sim.move('A', [x/1000, y/1000, z/1000], opening/1000, 1.48, .44)
        return 'finished'


class DriverM:
    """模拟 B 厂商。只接受米，提交仅入队。用确定性事件模拟后续执行。"""
    def __init__(self, sim, timeout=False):
        self.sim = sim
        self.timeout = timeout
        self.pending = None

    def read_m(self):
        return self.sim.part(0), self.sim.contact(0)

    def submit(self, xyz_m, opening_m):
        if self.pending is not None:
            raise RuntimeError('有未处理的指令')
        self.pending = xyz_m, opening_m
        return 'accepted'

    def wait(self):
        if self.timeout:
            raise TimeoutError('等不到完成反馈')
        xyz_m, opening_m = self.pending
        self.pending = None
        self.sim.move('B', xyz_m, opening_m, 1.48, .44)
        return 'finished'

    def cancel(self):
        self.pending = None


class AdapterA:
    def __init__(self, driver):
        self.driver = driver

    def observe(self):
        return Observation(*self.driver.read_mm())

    def move(self, xyz_mm, width_mm):
        if self.driver.drive_mm(*xyz_mm, width_mm) != 'finished':
            raise RuntimeError('A 未报告完成')


class AdapterB:
    def __init__(self, driver):
        self.driver = driver

    def observe(self):
        xyz_m, contacts = self.driver.read_m()
        return Observation(tuple(v * 1000 for v in xyz_m), contacts)

    def move(self, xyz_mm, width_mm):
        xyz_m = tuple(v / 1000 for v in xyz_mm)
        if self.driver.submit(xyz_m, width_mm / 1000) != 'accepted':
            raise RuntimeError('B 未接受指令')
        try:
            if self.driver.wait() != 'finished':
                raise RuntimeError('B 未报告完成')
        except (TimeoutError, RuntimeError):
            self.driver.cancel()
            raise


def trial(model, name, timeout=False):
    sim = Sim(model)
    robot = (AdapterA(DriverMM(sim)) if name == 'A'
             else AdapterB(DriverM(sim, timeout)))
    try:
        outcome = transport(robot, check_lift=True)
    except TimeoutError:
        assert robot.driver.pending is None and sim.d.time == 0
        return dict(driver=name, outcome='超时，撤销待执行指令，停止本次任务',
                    steps=0, passed=False)
    # 由仿真器独立验收，避免错误的换算在指令和读数两端抵消。
    sim.drive(sim.q, sim.d.ctrl[7] * .08 / 255, 1.)
    error = dist(sim.part(0) * 1000, GOAL)
    passed = error < 5 and sim.contact(0) == 0 and max(abs(sim.d.qvel[9:15])) < .015
    return dict(driver=name, outcome=outcome, steps=len(sim.events)-1,
                error_mm=round(error, 2), passed=bool(passed))


if __name__ == '__main__':
    model = load()
    results = [trial(model, 'A'), trial(model, 'B'), trial(model, 'B', timeout=True)]
    assert [r['passed'] for r in results] == [True, True, False]
    assert [r['steps'] for r in results] == [8, 8, 0]
    print(json.dumps(results, ensure_ascii=False, indent=2))
