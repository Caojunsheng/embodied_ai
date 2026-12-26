"""最小任务状态机。返回动作建议，不驱动真实硬件。"""
from enum import Enum, auto


class Action(Enum):
    PLACE_LEFT = auto()
    PLACE_RIGHT = auto()
    LEVEL_SUPPORTS = auto()
    PLACE_BEAM = auto()
    VERIFY = auto()
    STOP = auto()


def decide(left_mm, right_mm, beam_present):
    if beam_present:
        if min(left_mm, right_mm) == 0 or abs(left_mm - right_mm) > 2:
            return Action.STOP
        return Action.VERIFY
    if left_mm == 0:
        return Action.PLACE_LEFT
    if right_mm == 0:
        return Action.PLACE_RIGHT
    if abs(left_mm - right_mm) > 2:
        return Action.LEVEL_SUPPORTS
    return Action.PLACE_BEAM


cases = [
    ((0, 0, False), Action.PLACE_LEFT),
    ((40, 0, False), Action.PLACE_RIGHT),
    ((40, 32, False), Action.LEVEL_SUPPORTS),
    ((40, 40, False), Action.PLACE_BEAM),
    ((40, 40, True), Action.VERIFY),
    ((0, 40, True), Action.STOP),
]

if __name__ == '__main__':
    for obs, expected in cases:
        action = decide(*obs)
        print(obs, '→', action.name)
        assert action == expected
