export const examples={
双塔城堡:[[3,0,0],[1,-2,0],[1,2,0],[0,-2,0],[0,2,0],[2,0,0],[4,-2,0],[4,2,0],[4,0,0]],
高架桥:[[1,-1,0],[1,1,0],[2,0,0],[3,0,0]],
小屋:[[3,0,0],[3,0,-1],[2,0,0],[4,-1,0],[4,0,0],[4,1,0]],
金字塔:[...[-1,0,1].map(z=>[2,0,z]),...[ -1,0,1].map(x=>[0,x,0]),[4,0,0]]
}
export const names=['正方体','圆柱体','长方体','拱形体','三角柱','六棱柱','八棱柱','圆台','圆锥','四棱锥','半球顶','斜坡']
export function plan(rows){
 if(!Array.isArray(rows)||!rows.length||rows.length>96)throw Error('需要 1–96 块积木')
 const heights={}
 return rows.map(row=>{
 if(!Array.isArray(row)||row.length!==3||!row.every(Number.isInteger))throw Error('坐标格式错误')
 let [i,x,z]=row,w=i===2||i===3?3:1
 if(!names[i]||Math.abs(x)+(w-1)/2>5||Math.abs(z)>4)throw Error('超出工作区')
 let cells=(w===1?[x]:[x-1,x,x+1]).map(a=>[a,z].join(','))
 let h=cells.map(k=>heights[k]??0),y=Math.max(...h)
 if(y>=7||h[0]!==y||h.at(-1)!==y)throw Error('支撑不足或超过七层')
 cells.forEach(k=>heights[k]=[4,8,9,10,11].includes(i)?Infinity:y+1)
 return {i,x,z,y:y+.5,w}
 })
}
Object.assign(examples,{
 古代城楼:[[0,-2,0],[3,0,0],[0,2,0],[0,-2,0],[2,0,0],[0,2,0],[6,-2,0],[4,-1,0],[9,0,0],[4,1,0],[6,2,0],[9,-2,0],[9,2,0]],
 神庙:[[1,-1,0],[1,0,0],[1,1,0],[2,0,0],[4,-1,0],[4,0,0],[4,1,0]],
 火箭:[[5,0,0],[6,0,0],[1,0,0],[8,0,0],[7,-1,0],[7,1,0]],
 灯塔:[[6,0,0],[5,0,0],[0,0,0],[1,0,0],[10,0,0]],
 尖顶门楼:[[3,0,0],[5,-1,0],[5,1,0],[9,-1,0],[9,1,0],[11,0,0]]
})
const aliases={方块:0,立方体:0,圆柱:1,柱子:1,横梁:2,拱门:3,屋顶:4,三角形:4,锥体:8,圆锥体:8,尖顶:9,穹顶:10,半球:10,坡道:11}
export function local(text){
 if(text.startsWith('['))return JSON.parse(text)
 const s=text.replace(/\s/g,'')
 const rows=[]
 for(const layer of s.split(/[，,。；;、+→]|然后|再放|上面放|顶部放/).filter(Boolean)){
  const m=names.includes(layer)||Object.hasOwn(aliases,layer)?[layer,null,layer]:layer.match(/^(?:放|用|搭)?([1-5一二两三四五])?[个根块只]?(.+)$/)
  if(!m)break
  const id=names.includes(m[2])?names.indexOf(m[2]):aliases[m[2]]
  if(!Number.isInteger(id)){rows.length=0;break}
  const n=Number(m[1])||({一:1,二:2,两:2,三:3,四:4,五:5}[m[1]]??1)
  const xs=[[],[0],[-1,1],[-1,0,1],[-2,-1,1,2],[-2,-1,0,1,2]][n]
  if(n>1&&[2,3].includes(id))throw Error('横梁或拱门每层限一块')
  for(const x of xs)rows.push([id,x,0])
 }
 if(rows.length)return rows
 if(/城楼|城门楼|古城门|拱形城门|瞭望塔.*拱门|拱门.*瞭望塔/.test(s))return examples.古代城楼
 const key=Object.keys(examples).find(k=>s.includes(k))||Object.entries({城堡:'双塔城堡',桥:'高架桥',房子:'小屋',房屋:'小屋',神殿:'神庙',门楼:'尖顶门楼'}).find(([k])=>s.includes(k))?.[1]
 if(key)return examples[key]
 const tower=s.match(/([1-7一二三四五六七])层.*塔/)
 if(tower)return Array.from({length:Number(tower[1])||'零一二三四五六七'.indexOf(tower[1])},()=>[5,0,0])
 throw Error('未识别造型。试试“火箭”或逐层输入“两根圆柱，横梁，圆锥”')
}
