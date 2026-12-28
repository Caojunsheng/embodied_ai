"""第三课合成数据，所有物理长度均为毫米。"""


def to_base(point, origin=(300, 200, 1000)):
    """只适用于相机轴向为底座 +X、−Y、−Z 的安装。"""
    x, y, z = point
    return origin[0] + x, origin[1] - y, origin[2] - z


if __name__ == "__main__":
    u, v = 180, 340
    xy = (0.5 * v + 250, 0.5 * u - 150)
    assert xy == (420, -60)
    print("平面定位", xy)
    point = to_base((100, 50, 700))
    assert point == (400, 150, 300)
    print("三维定位", point)
    height, x, fx = 1000, 200, 600
    for h in (0, 40, 80, 120):
        depth = height - h
        pixel_offset = fx * x / depth
        estimate = pixel_offset * height / fx
        assert abs(pixel_offset * depth / fx - x) < 1e-9
        print(f"层高 {h}，误用桌面得 X={estimate:.2f}，偏差 {estimate-x:.2f}")
    assert to_base((80, 30, 600)) == to_base((80, 30, 700), (300, 200, 1100)) == (380, 170, 400)
