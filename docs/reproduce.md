# 实验复现与检查记录

[首页与安装步骤](../README.md) · [实验材料](materials.md)

下面的命令均在仓库根目录、按首页安装依赖后执行。界面测试与核心实验分开。核心实验直接调用 Python 和 Node，不要求运行 Web 服务。

## 一次运行九课样例

```sh
embodied/.venv/bin/python scripts/check.py
```

首次运行从 XML 和网格编译 MuJoCo 缓存。脚本将新生成的第一课记录放到 outputs/lesson01.json，保留原始记录。输出的微小数值差异可能随平台和求解器版本变化。请关注抓取检查与验收结果。

| 课 | 本次归档时在 Linux 环境复测的结果 |
|---|---|
| 01 | 三组实验依次通过、失败、通过，中心误差分别为 0.05、223.22、0.13 mm |
| 02 | 两套模拟接口分别收到 386 mm 和 0.386 m 的 X 分量，搬运误差均为 0.05 mm，注入超时后未继续动作 |
| 03 | 独立检验点映到 (360, −20) mm，注入 60 mm 偏移后检出同样大小的残差 |
| 04 | 样片测得左蓝右红、103 mm，末帧被遮挡后拒绝执行 |
| 05 | 两个逆解误差都小于 0.1 mm，点模型的直达和绕行间隙分别为 −35 和 43.34 mm |
| 06 | 6 组调度断言通过，已放梁但丢失一侧支撑时返回 STOP |
| 07 | 结构校验、模拟服务商响应、36 组套件设置、8,037 件 GLB 回读及 28,454 条抓放轨迹测试通过，未调用付费模型 |
| 08 | 得到两条样本，动作分别为搬运与张爪重试 |
| 09 | 三种任务各 11 条完整记录，全部通过 |

## 重跑 33 个仿真用例

```sh
mkdir -p outputs
(cd outputs && OPENBLAS_NUM_THREADS=1 ../embodied/.venv/bin/python ../embodied/verify.py)
```

本次复测输出为 33、33、0.3，依次指总数、通过数和最大位置误差（毫米）。输出文件 outputs/results.json 与归档记录一致。在 embodied 目录直接执行 verify.py 会覆盖原结果文件。

## 可选的界面测试

需要系统 Chromium 位于 /usr/bin/chromium，且运行测试的 Python 环境已安装 Playwright。先启动本地测试服务。请使用未设置付费密钥的个人环境。

```sh
PORT=3211 node --use-env-proxy --use-system-ca blocklab/server.mjs
```

另开终端，仍在仓库根目录执行。

```sh
export LAB_URL=http://127.0.0.1:3211
python blocklab/test.py
python blocklab/smoke.py
python blocklab/test_studio.py
python embodied/ui_test.py
```

归档时复测通过的路径有 9 个预设、4 段本地输入、模拟模型响应、离线 JSON 导入、七轴臂搭桥、末端控制、关节控制和视频样片复现。测试截图写入 outputs/。离线测试显式模拟网络不可达，不用于判断真实网络状态。样片复现时红、蓝、黄三块的中心误差分别为 0.20、0.27、0.21 mm。

## 资源再生成

在 embodied 目录中运行下列命令会更新相应派生文件，重新生成样片还需要 FFmpeg。

```sh
.venv/bin/python sim.py export
.venv/bin/python sample.py
```

Panda 模型、许可与来源参见[材料索引](materials.md)。模型或网格更改后先执行 export，确保浏览器模型与模拟器一致。

## 原工作台的逐件装配回归

- 真实 DeepSeek 风车回复经过一次修复。保存的图纸编译为 213 件，含 5 组，详见[第 7 课](../lessons/07-planning/README.md)。复跑使用本地记录与模拟请求，不重新计费。
- 单元测试遍历 5 个作品、3 档切分密度的 28,454 条路径。逐件校验两段臂长、料盘高度、夹取与松开位置、放置角度，并检查所有几何体的法向量。
- 网页测试在同一根路径执行标准风车 213 轮和标准金门大桥 5,483 轮，记录松开次数并检查逐件暂停、图纸往返、GLB 导出、失败时保留作品和手机宽度。
- 运行 `python blocklab/record_arm.py` 根据同一图纸和机械臂代码生成约 15 秒的无声加速示范。完整抓放段之间加速，片中标为“加速回放”。视频没有测量真实机器人执行耗时。
