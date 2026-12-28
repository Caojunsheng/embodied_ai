"""模拟分割后的二值掩膜，检查外轮廓数和框中心。"""
import cv2
import numpy as np


def candidates(mask):
    contours, _ = cv2.findContours(mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    return [c for c in contours if cv2.contourArea(c) >= 100]


for gap, expected in [(8, 3), (0, 2)]:
    red = np.zeros((60, 160), dtype=np.uint8)
    for x in (10, 40 + gap, 110):
        red[10:40, x:x + 30] = 255
    red[50, 80] = 255  # 单像素噪声
    count = len(candidates(red))
    print(f'前两块间隔 {gap} px，三个红块得到 {count} 个候选')
    assert count == expected

arch = np.array([
    [0,0,1,1,1,1,0,0],
    [0,1,1,1,1,1,1,0],
    [1,1,0,0,0,0,1,1],
    [1,1,0,0,0,0,1,1],
    [1,1,0,0,0,0,1,1],
    [1,1,0,0,0,0,1,1],
], dtype=np.uint8)
mask = np.kron(arch, np.full((10, 10), 255, dtype=np.uint8))
x, y, w, h = cv2.boundingRect(candidates(mask)[0])
u, v = x + w // 2, y + h // 2
print(f'拱门框中心 ({u}, {v})，掩膜值 {mask[v, u]}')
assert mask[v, u] == 0
