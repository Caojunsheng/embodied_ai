"""从样片实际读取末尾三帧，调用与网页相同的识别器。"""
import base64
import sys
from pathlib import Path

import cv2
import numpy as np

lab = Path(__file__).resolve().parents[2] / 'embodied'
sys.path.insert(0, str(lab))
from run import recognize


def encode(image):
    ok, buf = cv2.imencode('.jpg', image, [cv2.IMWRITE_JPEG_QUALITY, 84])
    assert ok
    return base64.b64encode(buf).decode('ascii')


capture = cv2.VideoCapture(str(lab / 'sample.mp4'))
assert capture.isOpened(), '无法解码 sample.mp4'
fps = capture.get(cv2.CAP_PROP_FPS)
count = capture.get(cv2.CAP_PROP_FRAME_COUNT)
frames = []
for offset in (.8, .45, .1):
    capture.set(cv2.CAP_PROP_POS_FRAMES, int(count - fps * offset))
    ok, frame = capture.read()
    assert ok
    frames.append(encode(cv2.resize(frame, (560, 311))))
capture.release()
result = recognize({'images': frames})
print(result)
assert result['reverse'] and abs(result['span'] - 104) <= 4
frames[-1] = encode(np.zeros((311, 560, 3), dtype=np.uint8))
try:
    recognize({'images': frames})
except ValueError:
    print('末帧缺失，识别器拒绝执行。')
else:
    raise AssertionError('缺失末帧时应停止')
