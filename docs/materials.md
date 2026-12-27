# 实验资料索引

[首页](../README.md) · [复现记录](reproduce.md) · [归档模板](lesson-template.md)

## 讲义与课堂素材

- [第 1 课](../lessons/01-feedback/README.md) · [抓空示意图](../lessons/01-feedback/miss.png) · [关键帧对照回放](../lessons/01-feedback/grasp-feedback.html) · [三组数据](../lessons/01-feedback/runs.json)
- [第 2 课](../lessons/02-adapters/README.md) · [单位转换](../lessons/02-adapters/demo.py) · [模拟驱动与适配代码](../lessons/02-adapters/experiment.py) · [正常和超时实验](../lessons/02-adapters/results.json)
- [课程目录](../lessons/) · [技术栈和视频实验](architecture.md) · [设备适配清单](adaptation.md)

## 积木实验室

- [自动精修实验](../blocklab/refine/README.md) · [天坛三版对比](../blocklab/refine/comparison.png) · [悬索桥成品](../blocklab/refine/bridge.png)

- [天坛对比实验](../blocklab/temple/README.md) · [成品对照](../blocklab/temple/comparison.png) · [DeepSeek 图纸](../blocklab/temple/deepseek-plan.json) · [Codex 图纸](../blocklab/temple/codex-plan.json) · [逐件装配测试](../blocklab/temple/test_compare.py)
- [机械臂工作台](../blocklab/README.md) · [装配回放](../blocklab/evidence/arm-windmill.mp4) · [风车原始图纸](../blocklab/windmill.json) · [动作表](../blocklab/evidence/motions.json) · [GLB](../blocklab/evidence/arm-windmill.glb)
- [城楼搭建](../blocklab/evidence/arm-castle.png) · [手机界面](../blocklab/evidence/arm-mobile.png) · [装配编译器](../blocklab/assembly.mjs) · [执行器](../blocklab/studio/viewer.mjs) · [路径测试](../blocklab/test_arm.mjs)

下列金门大桥的第一版图纸和截图用于对比切砖前后的件数。

- [金门大桥装配课](../blocklab/studio/README.md) · [GLB 模型](../blocklab/studio/golden-gate.glb) · [可导入图纸](../blocklab/studio/golden-gate.json)
- [全景](../blocklab/studio/golden-gate.png) · [特写](../blocklab/studio/tower.png) · [分组拆解](../blocklab/studio/disassembled.png) · [手机界面](../blocklab/studio/bridge-mobile.png) · [灯塔](../blocklab/studio/lighthouse.png)
- [双塔城堡截图](../blocklab/castle.png) · [古代城楼截图](../blocklab/gate.png) · [DeepSeek 断网与手动导入示例](../blocklab/deepseek.png)
- [搭建规则与预设](../blocklab/plan.mjs) · [规划提示词](../blocklab/planner.mjs) · [服务商适配](../blocklab/provider.mjs) · [网页仿真](../blocklab/app.mjs)
- [模型接口测试](../blocklab/test_provider.mjs) · [搭建回归测试](../blocklab/test.py) · [导入测试](../blocklab/smoke.py)

## MuJoCo 实验室

- [初始视角](../embodied/lab.png) · [夹取横梁](../embodied/carry.png) · [手腕视角](../embodied/wrist.png) · [视频识别截图](../embodied/sample.png) · [手机布局](../embodied/mobile.png)
- [模拟桥形样片](../embodied/sample.mp4) · [样片生成程序](../embodied/sample.py) · [任务与视觉处理](../embodied/run.py)
- [运动学和动力学](../embodied/sim.py) · [可视化](../embodied/viewer.mjs) · [基准程序](../embodied/verify.py) · [33 条结果](../embodied/results.json) · [界面测试](../embodied/ui_test.py)

## 模型和依赖的来源

- [Panda MJCF](../embodied/panda.xml) 和 [67 个网格资源](../embodied/assets/) 来自 [Google DeepMind MuJoCo Menagerie](https://github.com/google-deepmind/mujoco_menagerie/tree/main/franka_emika_panda)。上游说明见 [MODEL.md](../embodied/MODEL.md)，许可见 [Apache 2.0 文本](../embodied/LICENSE)。该许可说明适用于相应上游模型及其衍生资源。
- 仿真程序在内存中设置重力补偿、夹爪控制与接触参数，添加桌面和积木。网页用的 panda.bin 与 panda.json 是由模型转换的显示数据。可在 embodied 目录重新导出。平台相关的 workcell.mjb 在首次运行时编译。
- 依赖通过 [Python 清单](../embodied/requirements.txt) 和 [npm 锁文件](../blocklab/package-lock.json) 安装。服务密钥、运行环境、浏览器缓存、重复压缩包和私人上传文件不随仓库发布。
