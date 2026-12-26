"""合成平面上的仿射标定。第四个点仅用于检验。"""
import numpy as np

pixels = np.array([[100, 100], [300, 100], [100, 300]], dtype=float)
base_mm = np.array([[300, -100], [300, 0], [400, -100]], dtype=float)
# 每行是 [u, v, 1]。三个不共线点确定平面仿射变换。
matrix = np.linalg.solve(np.c_[pixels, np.ones(3)], base_mm)
measurement = np.array([260, 220, 1]) @ matrix
reference = [360, -20]
print('底座平面坐标 [mm]', measurement.round(3))
for bias in [0, 60]:
    error = np.linalg.norm(measurement + [0, bias] - reference)
    print('Y 偏移', bias, 'mm，检验点误差', round(error, 3), 'mm')
    assert np.isclose(error, bias)
