"""同一任务，两个记录指令的假设备。全程不会连接硬件。"""
from math import isclose


class MillimetreDriver:
    def move_to(self, x, y, z):
        self.sent = x, y, z


class MetreDriver:
    def set_position(self, xyz_m):
        self.sent = xyz_m


class AdapterA:
    def __init__(self):
        self.driver = MillimetreDriver()

    def move_mm(self, xyz):
        self.driver.move_to(*xyz)


class AdapterB:
    def __init__(self):
        self.driver = MetreDriver()

    def move_mm(self, xyz):
        self.driver.set_position(tuple(v / 1000 for v in xyz))


def approach(robot):
    robot.move_mm((386, -215, 150))


if __name__ == '__main__':
    a, b = AdapterA(), AdapterB()
    for robot in (a, b):
        approach(robot)
    print('A [mm]', a.driver.sent, 'B [m]', b.driver.sent)
    assert a.driver.sent == (386, -215, 150)
    assert all(isclose(x, y) for x, y in zip(b.driver.sent, (.386, -.215, .150), strict=True))
