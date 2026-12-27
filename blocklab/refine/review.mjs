import { isPearl, pearl, pearlGoal, pearlPrompt } from './pearl.mjs'
import {
  architect,
  builder,
  contract,
  referenceNote,
  standardHall,
  hallProfile,
  hallAdvice,
  suspensionAdvice
} from './brief.mjs'
import { lower } from './tools.mjs'
import { inspect } from './inspect.mjs'
import { assemble } from '../assembly.mjs'

function parse(raw) {
  try {
    return JSON.parse(
      raw
        .trim()
        .replace(/^```(?:json)?/i, '')
        .replace(/```$/, '')
    )
  } catch {
    throw Error('JSON不完整，请压缩到50条以内，使用阵列')
  }
}
function instruction(r, matched) {
  const findings = JSON.stringify({
    issues: r.issues,
    layers: r.bands,
    views: r.comparison,
    detached: r.detached
  })
  return (
    '下面是装配后正面、侧面、俯视的独立深度检测。每层width是正面总宽，color是正侧面目标色可见百分比，views为对样例的轮廓与色彩相似度。' +
    findings +
    '。结合原任务检查形似程度、数量、比例、遮挡、零件连接和细节。薄片俯视才可见、部件局部宽与总宽不同可能误报，优先真实造型。保留好的设计，纠正问题。只返回一份更精致的完整图纸JSON。' +
    (matched
      ? '优先参考下述基准，忽略初始简报冲突部位。' +
        referenceNote +
        '台基只用terrace，自带正阶和栏杆，无需额外台阶。只用一层gallery，三层eave之间用较窄的青绿frieze支撑，避免红色楼层。只用finial组件做宝顶，底高52半径2高5，高度无需再叠加。'
      : '')
  )
}
export async function review({ text, density, model }, ask, progress) {
  const tower = isPearl(text)
  const bridge =
    /金门大桥|golden gate bridge/i.test(text) &&
    !/(单塔|三塔|四塔|不含|不要|没有|无水|无海|仅|只要|\d)/.test(text)
  const matched = standardHall(text),
    task =
      text +
      (matched
        ? '\n' + referenceNote
        : bridge
          ? '\n金门大桥微缩景观按实物横向长跨造型设计，建议长150、高约41、深30，水面厚1，桥墩及锚碇从1到9，桥面9到11，桥面上双塔高30，主跨约80，两条主缆贴着塔顶，桥两端锚碇不要超出海湾底座。后续优先用户指定的造型、颜色与数量。'
          : '')
  let attempts = 0,
    best = null,
    target,
    raw = '',
    reason = '',
    notice = ''
  const rounds = []
  async function send(stage, messages, tokens) {
    attempts++
    progress({ stage, attempts })
    return ask({ messages, max_tokens: tokens })
  }
  const message = (role, content) => ({ role, content })
  const system = (content) => message('system', content),
    user = (content) => message('user', content)
  let brief = [system(architect), user(task)]
  for (let i = 0; i < 2; i++) {
    const answer = await send('分析比例与辨识特征', brief, 1400)
    try {
      target = contract(parse(answer))
      break
    } catch (e) {
      brief.push(user(e.message + '，请严格遵循格式重新生成完整的目标 JSON'))
    }
  }
  if (!target) throw Error('未得到有效的分层目标，未更改工作台')
  if (matched) target = { ...target, ...hallProfile }
  const advice = matched
    ? hallAdvice
    : /金门大桥|双塔悬索桥|golden gate bridge/i.test(text) &&
        !/(单塔|三塔|四塔|不含|不要|没有|无水|无海|仅|只要)/.test(text)
      ? suspensionAdvice
      : ''
  if (tower) target = pearlGoal
  const history = [
    system(tower ? pearlPrompt : builder),
    user(task + advice + '\n固定验收目标：' + JSON.stringify(target))
  ]
  // Keep at least one independent critique. Never replace the incumbent with a worse repair.
  for (let i = 0; attempts < 5; i++) {
    const context = history.slice()
    if (reason) context.push(message('assistant', raw.slice(0, 18000)), user(reason))
    try {
      raw = await send(
        i === 0 ? '设计分组图纸' : best ? '根据三视图返修' : '修复图纸结构',
        context,
        6500
      )
    } catch (e) {
      if (!best) throw e
      notice = '返修中断，保留已验证图纸。' + e.message
      break
    }
    progress({ stage: '拆分积木并检查三视图', attempts })
    const fixes = []
    let draft, design, job
    try {
      draft = parse(raw)
      design = lower(tower ? pearl(draft) : draft, fixes)
      job = assemble(design, density)
    } catch (e) {
      const issue = e.message.slice(0, 110)
      rounds.push({ round: i + 1, issues: [issue] })
      reason =
        '上一版不能装配：' +
        issue +
        '。所有组件第二项必须是六位十六进制颜色，参数、坐标用数字，尺寸三项。避免无关底座，检查尺寸和组件衔接；修复后仅返回完整JSON。'
      if (tower) reason = issue + '，请严格按以下格式修正。' + pearlPrompt
      continue
    }
    const sketches = []
    const r = { round: i + 1, fixes, ...inspect(job, target, matched, sketches) }
    rounds.push(r)
    if (
      !best ||
      r.score > best.r.score ||
      (r.score === best.r.score &&
        (r.detached < best.r.detached || (r.detached === best.r.detached && r.visible > best.r.visible)))
    )
      best = { design, r, sketches, raw: JSON.stringify(draft) }
    if (rounds.filter((x) => x.score != null).length >= 2 && best.r.score >= 92 && !best.r.issues.length)
      break
    const previous = JSON.stringify(draft)
    raw = best.raw
    reason =
      (r.score < best.r.score
        ? '上次改稿退步，已恢复较优稿。不要重复这些问题：' + r.issues.join('、') + '。'
        : '') +
      (i > 0 && previous === best.raw && rounds.at(-2)?.score === r.score
        ? '请针对未解决的问题尝试不同的结构或参数，不要原样返回。'
        : '') +
      instruction(best.r, matched) +
      '\n正、侧、顶轮廓（各轴归一化，#密集 +部分 .稀疏 空格空白）\n' +
      best.sketches.join('\n---\n') +
      (tower ? '只返回参数对象。' + pearlPrompt : '')
  }
  if (!best) throw Error('未生成可装配图纸，已保留原作品。' + rounds.at(-1).issues[0])
  const passed = best.r.score >= 92 && !best.r.issues.length
  return {
    model,
    attempts,
    count: best.r.count,
    design: best.design,
    report: { target, matched, selected: best.r.round, passed, notice, rounds }
  }
}
