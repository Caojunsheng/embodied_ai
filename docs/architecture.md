# 软件架构与工程路线

[首页](../README.md) · [设备适配清单](adaptation.md) · [实验复现](reproduce.md)

## 从设计到仿真的三条数据路径

```mermaid
flowchart TB
  subgraph A[积木实验室]
    U[文字或积木列表] --> P[本地规则或可选模型]
    P --> V[坐标、层高、支撑校验]
    V --> J[Three.js 运动展示]
    J --> C[Cannon ES 释放与位置检查]
    H[精细套件或模型图纸] --> E[展开阵列与检查几何边界]
    E --> B1[切砖、分组排序及抓取姿态]
    B1 --> B2[逆运动学与八段取放轨迹]
    B2 --> L[同工作台逐件夹持和定位固定]
    E --> X[GLB 模型和 JSON 图纸]
  end
  subgraph B[MuJoCo 实验室]
    K[自动任务或手动指令] --> S[Python 技能]
    D[手机或示范视频] --> O[末尾三帧识别]
    O --> G[桥墩顺序和间距]
    G --> S
    S --> I[末端逆解或关节目标]
    I --> M[MuJoCo 接触动力学]
    M --> F[手指接触和方块位置]
    F --> S
    M --> T[采样、验收和网页回放]
  end
```

各界面共用 [Node 服务](../blocklab/server.mjs)。网页中的多视角展示来自同一组刚体轨迹。MuJoCo 每 2 毫秒推进一次，系统每 20 个仿真步记录一帧。网页播放速度会改变观看时长，不会改变仿真步长。

## 一条视频任务如何落地

1. 人类示范可以给出目标造型，也可以描述动作过程。当前实验使用目标造型。
2. 读取颜色、轮廓和空间关系，得到左右两块的顺序和间距。一次正投影样片实验中，程序将 104 mm 估计为 103 mm。
3. 将目标转换为底座坐标系中的三维点。源积木位置来自模拟器，基准测试也能扰动其初始位置。
4. 夹爪接近、下降、夹紧、提起。在抓取检查点不满足条件时，程序允许重试一次。
5. 依次放置两个支撑与横梁，退开并静置。验收时独立计算几何误差。详见[第九课](../lessons/09-evaluation/README.md)。

## 完整技术栈的学习位置

| 模块 | 输入与输出 | 本仓库的实现或待做实验 |
|---|---|---|
| 应用 | 指令、视频 → 任务目标 | 两套浏览器界面 |
| 模型决策 | 指令与约束 → 候选计划 | 可选 DeepSeek 和 GPT 接口，测试使用模拟回复 |
| 任务规划 | 目标 → 技能顺序及分支 | 预设搭建序列、抓取重试、课堂状态机 |
| 感知 | 图像 → 结构化观测 | OpenCV 三色桥识别；通用抓取位姿估计待做 |
| 技能 | 抓谁、放哪 → 一组动作 | Sim.pick、Sim.move 与第 1 课搬运函数 |
| 运动与控制 | 目标位姿 → 关节指令 | 阻尼最小二乘逆解、平滑关节插值、位置执行器 |
| 接口与驱动 | 统一动作 → 设备命令 | MuJoCo 适配器与假设备，未连接实机 |
| 物理环境 | 控制输入 → 状态演化 | MuJoCo、Panda 网格与接触模型 |
| 数据与评估 | 轨迹 → 样本、指标和故障记录 | JSON、基准脚本、教学快照 |

## 学习模型放在哪里

规则策略可以决定抓取失败后重试。语言模型可将文字转换成有约束的候选任务。视觉语言模型能结合图像理解物体关系。视觉语言动作模型还会产生动作或动作序列，需要训练数据与动作接口对齐。

如果计划把 BlockLab 生成的设计交给 MuJoCo，需要补充实体库存、类型尺寸映射、坐标转换、抓取朝向、可达性与路径碰撞校验。当前 MuJoCo 场景只有两个方块和一根横梁，无法直接执行积木工作台的任意设计。精细装配还有额外问题，例如微型杆件的实际直径、连接方式和施工支架。

## 延伸阅读

- [MuJoCo 文档](https://mujoco.readthedocs.io/) 和 [Menagerie 模型库](https://github.com/google-deepmind/mujoco_menagerie)
- [Modern Robotics](https://modernrobotics.northwestern.edu/) 和 [ROS 2](https://docs.ros.org/)
- [MoveIt 2](https://moveit.picknik.ai/) 和 [Isaac Lab](https://github.com/isaac-sim/IsaacLab)
- [LeRobot](https://github.com/huggingface/lerobot)、[Diffusion Policy](https://github.com/real-stanford/diffusion_policy) 和 [OpenVLA](https://github.com/openvla/openvla)
