"""从样片抽取关键帧，比较颜色候选和桥形判断，再把末尾结果送入 MuJoCo。"""
import base64
import json
import sys
from pathlib import Path

import cv2
import numpy as np

here = Path(__file__).resolve().parent
lab = here.parents[1] / 'embodied'
sys.path.insert(0, str(lab))
from run import recognize, experiment


def encode(image, extension):
    ok, data = cv2.imencode(extension, image, [cv2.IMWRITE_JPEG_QUALITY, 84])
    assert ok
    return base64.b64encode(data).decode()


def inspect_frame(raw):
    image = cv2.imdecode(np.frombuffer(base64.b64decode(raw), np.uint8), 1)
    h, s, v = cv2.split(cv2.cvtColor(image, cv2.COLOR_BGR2HSV))
    # 展示几何筛选前的候选，最终判定直接调用实验室的 recognize。
    candidates = []
    for hue in [(h < 10) | (h >= 170), (h >= 95) & (h <= 133), (h >= 16) & (h <= 36)]:
        mask = np.uint8(hue & (s > 85) & (v > 65)) * 255
        contours, _ = cv2.findContours(mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
        box = cv2.boundingRect(max(contours, key=cv2.contourArea)) if contours else None
        candidates.append(dict(mask=encode(mask, '.png'), box=box))
    return candidates


def main():
    capture = cv2.VideoCapture(str(lab / 'sample.mp4'))
    assert capture.isOpened()
    fps = capture.get(cv2.CAP_PROP_FPS)
    images = []
    while True:
        ok, frame = capture.read()
        if not ok:
            break
        images.append(encode(cv2.resize(frame, (560, 311)), '.jpg'))
    capture.release()
    last = int(len(images) - .1 * fps)
    records = []
    for index in [0, 30, 50, 80, 100, 140, 150, 160, last]:
        window = [index - 17, index - 9, index]
        result = None
        if window[0] >= 0:
            try:
                result = recognize({'images': [images[i] for i in window]})
            except ValueError:
                pass
        raw = images[index]
        candidates = inspect_frame(raw)
        print(index, [item['box'] for item in candidates], bool(result))
        records.append(dict(time=index / fps, image=raw, candidates=candidates,
                            window=window if window[0] >= 0 else [], result=result))
    goal = records[-1]['result']
    assert goal and goal['reverse'] and abs(goal['span'] - 104) <= 4
    rollout = experiment(dict(task='bridge', reverse=goal['reverse'], span=goal['span'], seed=0))
    print('MuJoCo', rollout['ok'], rollout['errors'])
    assert rollout['ok']
    template = (here / 'viewer.template').read_text()
    (here / 'viewer.html').write_text(template.replace('FRAME_DATA', json.dumps(records)))


if __name__ == '__main__':
    main()
