"""Pure event replay. No robot connection. Times are monotonic seconds since submission."""
from dataclasses import dataclass
from math import dist, isfinite

@dataclass(frozen=True)
class Event:
    arrival: float
    command: int
    state: str
    measured: float | None = None
    xyz_mm: tuple | None = None
    speed_mm_s: float | None = None

def decide(events, command=42, target=(386,-215,21), deadline=5.0):
    """Replay a full observation window. Safety and connection faults apply globally."""
    last_arrival = last_measurement = -1
    completed = None
    valid = 0
    for e in events:
        if not isfinite(e.arrival) or e.arrival < 0 or e.arrival < last_arrival:
            return 'BAD_CLOCK'
        if e.arrival >= deadline:
            break
        last_arrival = e.arrival
        if e.state in ('FAULT', 'OFFLINE', 'STOPPED'):
            return 'HOLD_' + e.state
        if e.command != command:
            continue
        if e.state == 'DONE':
            completed = e.arrival
            valid = 0
        elif e.state in ('ACCEPTED', 'MOVING'):
            completed = None
            valid = 0
        elif e.state == 'POSE':
            if completed is None:
                continue
            t = e.measured
            if (t is None or not isfinite(t) or t <= last_measurement
                    or not completed <= t <= e.arrival or e.arrival-t > .10
                    or e.xyz_mm is None or len(e.xyz_mm) != 3
                    or not all(map(isfinite,e.xyz_mm)) or e.speed_mm_s is None
                    or not isfinite(e.speed_mm_s) or not 0 <= e.speed_mm_s <= 2
                    or dist(e.xyz_mm, target) > 1):
                valid = 0
                continue
            valid = valid + 1 if t-last_measurement <= .10 else 1
            last_measurement = t
            if valid == 2:
                return 'READY_FOR_GRASP_CHECK'
        else:
            return 'UNKNOWN_STATE'
    return 'TIMEOUT_UNKNOWN'

if __name__ == '__main__':
    ack = Event(.02,42,'ACCEPTED')
    run = Event(2,42,'MOVING')
    done = Event(2.30,42,'DONE')
    def pose(t, z=21, age=.01, speed=.4):
        return Event(t,42,'POSE',t-age,(386,-215,z),speed)
    a,b=pose(2.36),pose(2.41)
    cases = [
        ('受理后仍在运动',[ack,run],'TIMEOUT_UNKNOWN'),
        ('完成且两帧稳定',[ack,run,done,a,b],'READY_FOR_GRASP_CHECK'),
        ('上一条指令完成',[ack,Event(2.3,41,'DONE'),a,b],'TIMEOUT_UNKNOWN'),
        ('陈旧读数',[ack,done,pose(2.36,age=.6),b],'TIMEOUT_UNKNOWN'),
        ('偏离目标',[ack,done,a,pose(2.41,z=24)],'TIMEOUT_UNKNOWN'),
        ('重复帧',[ack,done,a,a],'TIMEOUT_UNKNOWN'),
        ('未停稳',[ack,done,a,pose(2.41,speed=6)],'TIMEOUT_UNKNOWN'),
        ('反馈断开',[ack,run,Event(3,42,'OFFLINE')],'HOLD_OFFLINE'),
        ('设备报警',[ack,Event(.8,42,'FAULT')],'HOLD_FAULT'),
        ('迟到完成',[ack,Event(5.1,42,'DONE')],'TIMEOUT_UNKNOWN'),
    ]
    for name,events,expected in cases:
        actual=decide(events)
        print(name,actual)
        assert actual==expected
