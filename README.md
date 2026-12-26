# 具身智能实验课

**夹爪已经升到 150 毫米，积木就一定离开桌面了吗？** 从一次抓空开始，沿着观测、决策、执行和验证这条线，学习怎样开发机器人软件。

[从第一课开始](lessons/01-feedback/README.md) · [项目架构](docs/architecture.md) · [拿到新设备怎么办](docs/adaptation.md) · [实验与复现](docs/reproduce.md) · [材料索引](docs/materials.md)

![MuJoCo 中机械臂准备将横梁放上两座桥墩](embodied/carry.png)

## 学习路径

第 1、2 课已讲授，各附三组云端仿真记录。第 3–9 课按原课程大纲补充预习讲义和独立小练习，便于后续逐课扩展。练习可单独运行。实机部署、机器人策略训练及通用视频模仿仍是后续课题。

| 课 | 要解决的问题 | 练习与证据 |
|---|---|---|
| [01　任务闭环](lessons/01-feedback/README.md) | 机械臂走完了，为何方块没动？ | [对照程序](lessons/01-feedback/lesson.py) · [原始记录](lessons/01-feedback/runs.json) |
| [02　设备适配](lessons/02-adapters/README.md) | 换厂商后，如何复用任务代码？ | [模拟接口对照](lessons/02-adapters/experiment.py) · [数据](lessons/02-adapters/results.json) |
| [03　坐标与标定](lessons/03-calibration/README.md) | 为什么机器总向一个方向抓偏？ | [平面标定与独立检验点](lessons/03-calibration/demo.py) |
| [04　视觉感知](lessons/04-perception/README.md) | 怎样从视频辨认桥墩顺序和间距？ | [读三帧并注入遮挡](lessons/04-perception/demo.py) |
| [05　运动规划](lessons/05-motion/README.md) | 两个端点都可达，中间会撞吗？ | [逆运动学与路径间隙](lessons/05-motion/demo.py) |
| [06　技能调度](lessons/06-skills/README.md) | 少了一根支撑，下一步该做什么？ | [六种状态与动作](lessons/06-skills/demo.py) |
| [07　模型规划](lessons/07-planning/README.md) | 如何拒绝模型给出的悬空横梁？ | [积木约束检查](lessons/07-planning/demo.mjs) |
| [08　数据与学习](lessons/08-learning/README.md) | 失败操作能当作专家示范吗？ | [从记录生成行为克隆样本](lessons/08-learning/demo.py) |
| [09　实验评估](lessons/09-evaluation/README.md) | 33 次通过能说明什么？ | [计算位置误差与通过次数](lessons/09-evaluation/demo.py) |

## 两个实验室

| 入口 | 适合研究 | 重要边界 |
|---|---|---|
| [BlockLab 积木实验室](blocklab/README.md)　`/` | 12 类积木、9 个预设、逐层输入、JSON 导入和可选的模型规划 | 搬运时将积木绑定至夹爪，松开后模拟刚体 |
| [BlockLab 精细装配](blocklab/studio/README.md)　`/studio/` | 金门大桥、灯塔、分组装配、模型规划、GLB 与图纸 | 视觉模型和运动学演示，未验证物理可装配性 |
| [MuJoCo 具身智能实验室](embodied/README.md)　`/lab/` | Panda 七轴臂、双指接触、末端与关节控制、搬运、堆叠和搭桥 | 使用仿真物体位姿。示范视频识别限定为红蓝方块与黄色横梁 |

只读课程可直接在 GitHub 中打开。想先看一次故障，下载[第一课交互回放](lessons/01-feedback/grasp-feedback.html)，在浏览器中打开即可。它展示三个仿真实验的离散关键帧。完整实验室需要运行后端。

## 启动与检查

在仓库根目录运行。已测试的环境为 Linux、Python 3.12、Node.js 24。基础实验和测试无需 API 密钥。

```sh
python -m venv embodied/.venv
embodied/.venv/bin/python -m pip install -r embodied/requirements.txt
npm ci --prefix blocklab
embodied/.venv/bin/python scripts/check.py
node --use-env-proxy --use-system-ca blocklab/server.mjs
```

启动后访问 `http://127.0.0.1:3000/` 或 `http://127.0.0.1:3000/lab/`。使用云端时，打开当前机器的受保护端口预览。服务监听全部网络接口，没有内置身份验证，请勿将端口直接暴露到公网。网络托管的实验室不会随 GitHub 源码一起部署。

课程材料包括 [33 条仿真基准记录](embodied/results.json)、[视频样片](embodied/sample.mp4) 和 [测试说明](docs/reproduce.md)。Panda 模型来自 Google DeepMind MuJoCo Menagerie，见[出处与许可](docs/materials.md)。新增课堂笔记和代码可以按[归档模板](docs/lesson-template.md)整理。
