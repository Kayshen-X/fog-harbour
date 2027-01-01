const alphabet='23456789ABCDEFGHJKLMNPQRSTUVWXYZ'
export const randomId=(n=16)=>Array.from(crypto.getRandomValues(new Uint8Array(n)),v=>alphabet[v%32]).join('')
export function parseCode(value){
  const raw=value.trim().split('#room=').at(-1).replace(/[-\s]/g,'').toUpperCase()
  return raw.length===16&&[...raw].every(c=>alphabet.includes(c))?raw:''
}
export const clean=name=>Array.from(String(name||'').normalize('NFKC').replace(/[^\p{L}\p{N}]/gu,'')).slice(0,4).join('')
const storage='fog:friends:v1'
export function savedRoom(){
  try{
    const s=JSON.parse(sessionStorage.getItem(storage))
    if(s&&parseCode(s.code)&&s.at>Date.now()-2*60*60*1000)return s
  }catch{}
  return null
}
export function store(value){
  try{if(value)sessionStorage.setItem(storage,JSON.stringify({...value,at:Date.now()}));else sessionStorage.removeItem(storage)}catch{}
}
export const base='https://kayshen-x.github.io/fog-harbour/'
export const summary=s=>'《雾港夜局》'+(s.online?'好友局':'单人局')+' · '+(s.won?'赢到最后':'船灯已熄')+'｜共 '+s.round+' 轮，识破 '+s.hits+'/'+s.checks+'，诈唬过关 '+s.escaped+'/'+s.bluffs+'。要不要来一局？'
