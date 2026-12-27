import { review as refine } from './refine/review.mjs'
import { armBrief, assemble } from './assembly.mjs'
import { brief, compile } from './studio/design.mjs'
import { plan } from './plan.mjs'
import { instruction } from './planner.mjs'

const deep = 'https://api.deepseek.com'
export async function reachable(request = fetch) {
  try {
    const res = await request(deep + '/models', { redirect: 'error', signal: AbortSignal.timeout(5500) })
    await res.body?.cancel()
    return res.status === 401 || res.ok
  } catch {
    return false
  }
}
export async function generate(
  { provider, text, temporary, precision = false, arm = false, density = 2, review = false },
  request = fetch,
  progress = () => {},
  signal
) {
  if (!['deepseek', 'openai'].includes(provider)) throw Error('未知规划器')
  if (typeof text !== 'string' || !text.trim() || text.length > 800)
    throw Error('请输入 1–800 字的造型描述')
  if (/sk-[A-Za-z0-9_-]{12}/.test(text)) throw Error('请勿在造型描述中输入密钥')
  if (arm === true) precision = true
  if (typeof arm !== 'boolean' || typeof precision !== 'boolean' || ![1, 2, 3].includes(density))
    throw Error('规划参数错误')
  const ds = provider === 'deepseek'
  const key = ds ? process.env.DEEPSEEK_API_KEY || temporary : process.env.OPENAI_API_KEY
  if (!key || typeof key !== 'string' || !/^[a-zA-Z0-9._-]{10,300}$/.test(key))
    throw Error('模型服务尚未配置有效格式的密钥')
  const model = ds
    ? process.env.DEEPSEEK_MODEL || 'deepseek-flash'
    : process.env.OPENAI_MODEL || 'gpt-4.1-mini'
  const payload = {
    model,
    messages: [
      { role: 'system', content: arm ? armBrief : precision ? brief : instruction },
      { role: 'user', content: text }
    ],
    response_format: { type: 'json_object' },
    max_tokens: precision ? 5600 : 2200,
    stream: false
  }
  if (ds && (model.startsWith('deepseek-v4') || model === 'deepseek-flash'))
    payload.thinking = { type: 'disabled' }
  async function ask(options) {
    if (signal?.aborted) throw Error('已停止规划')
    let res
    try {
      res = await request(
        ds ? deep + '/chat/completions' : 'https://api.openai.com/v1/chat/completions',
        {
          method: 'POST',
          headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...payload, ...options }),
          redirect: 'error',
          signal: AbortSignal.any([
            AbortSignal.timeout(precision ? 90000 : 45000),
            ...(signal ? [signal] : [])
          ])
        }
      )
    } catch {
      throw Error('模型连接超时或网络受限，未执行搭建。请检查云端域名许可。')
    }
    if (!res.ok)
      throw Error(
        {
          400: '模型参数无效',
          401: '密钥认证失败',
          402: '模型账户余额不足',
          403: '网络或项目权限受限',
          404: '模型不存在',
          429: '调用频率或额度受限'
        }[res.status] || '模型服务暂不可用'
      )
    const body = await res.json().catch(() => null)
    const raw = body?.choices?.[0]?.message?.content
    return typeof raw === 'string' ? raw : ''
  }
  if (ds && arm && review === true) return refine({ model, text, density }, ask, progress)
  for (let trial = 0; trial < 2; trial++) {
    const raw = await ask()
    try {
      const parsed = JSON.parse(
        raw
          .trim()
          .replace(/^```(?:json)?/i, '')
          .replace(/```$/, '')
      )
      if (arm) {
        const checked = assemble(parsed, density)
        return { design: parsed, model, attempts: trial + 1, count: checked.parts.length }
      }
      if (precision) {
        compile(parsed)
        return { design: parsed, model, attempts: trial + 1 }
      }
      const rows = parsed.blocks
      plan(rows)
      return { blocks: rows, model, attempts: trial + 1 }
    } catch (e) {
      if (trial && precision) throw Error('两次精细设计均未通过校验，请简化描述或分组设计。')
      if (trial) throw Error('模型两次输出均未通过坐标、层高或支撑校验，请简化造型。')
      const cause =
        e instanceof SyntaxError
          ? 'JSON未完整，请缩短到约35条指令'
          : arm
            ? '具体错误为 ' + String(e.message).slice(0, 100)
            : precision
              ? '检查尺寸、阵列、颜色和旋转后的边界'
              : '检查类型、坐标、支撑和层数'
      payload.messages.push(
        {
          role: 'assistant',
          content: typeof raw === 'string' ? raw.slice(0, precision ? 14000 : 2200) : ''
        },
        { role: 'user', content: '上一版无法搭建，' + cause + '。请简化并重新返回完整 JSON。' }
      )
    }
  }
}
