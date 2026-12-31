// Compile the dealer without eval or any platform-specific game APIs.
import { readFileSync } from 'node:fs'
const text = name => readFileSync(new URL('../'+name,import.meta.url),'utf8')
export function engineSource(){
  const logic=text('src/rules.js').replace(/^const hostPort = .*$/m,'const hostPort=null;')
  if(!logic.includes('const hostPort=null'))throw Error('Dealer port isolation failed')
  return 'export function makeDealer(seats,saved){\n'+logic+'\n'+text('social/dealer.js')+'\n}'
}
