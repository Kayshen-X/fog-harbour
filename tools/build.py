import json, os, subprocess, shutil, pathlib, sys
root=pathlib.Path(__file__).resolve().parents[1]
nova=pathlib.Path(os.environ.get('NOVA_BIN',root.parent/'op-nova/target/release/op-nova'))
project=root/'project'
files=['dims','rules','world','hud']
code='\n'.join((root/'src'/f'{f}.js').read_text() for f in files)
print('Nova JS bytes',len(code.encode()))
desc=['夜港酒馆背景','铜耳 · 猞猁','白枭 · 船长','老角 · 盘羊','铜耳 · 青绿猎装','白枭 · 海军礼服','老角 · 酒红大衣','胡桃木罗盘桌','黄铜星纹牌背','铜耳 · 握牌猫爪','白枭 · 羽爪与钩甲','老角 · 分趾蹄']
art={};tasks=[]
for name,description in zip(['harbour','lynx','owl','ram','lynxcoat','owlcoat','ramcoat','table','card','lynxpaw','owlpaw','rampaw'],desc):
    art[name]=name+('.png' if name=='harbour' else '.glb')
    tasks.append(dict(kind='image' if name=='harbour' else 'model',role=name,name=description,brief=description+'，雾港航海风格，精雕曲面、顶点着色与暖金饰边。'))
# Extra art bindings let F5 use the same deck as the game. Only the
# twelve editable asset tasks count toward the planner's role limit.
for item in ['badge']+['face'+str(j) for j in range(4)]+['trim'+str(j) for j in range(6)]:
    assert (project/(item+'.png')).is_file(), 'Missing native UI frame. Run node tools/atlas.cjs.'
    art[item]=item+'.png'
game=dict(kind='script',portrait=False,goal='识破谎话，保住灯火，成为最后留在桌上的人。',controls='点击或 1–5 选牌，空格出牌，Q 质疑，E 窥潮，H 规则，L 牌谱。末手自动翻开。',systems=['每轮五张手牌。船锚、弯月、帆船各六张，两张罗盘可替代其他牌。','每次出一至三张，只能报本轮牌名。质疑时有假则出牌者灭灯，全真则质疑者灭灯。','每局每人一次窥潮，可偷看刚出的随机一张。末手强制验牌。','船灯归零离桌，最后一位留灯者获胜。'],parameters=[dict(id='lights',label='每人船灯',min=1,max=3,default=2),dict(id='pace',label='对手思考时间（十分之一秒）',min=7,max=30,default=15)],code=code)
source=(project/'game.md').read_text()
doc=dict(source=source,dimension='3D',art=art,plan=dict(title='雾港夜局',pitch=source.strip(),tasks=tasks,game=game))
(project/'plan.json').write_text(json.dumps(doc,ensure_ascii=False,indent=2))
if '--plan' in sys.argv:sys.exit()
def package(target):
    data=json.loads(subprocess.check_output([nova,'--project',project,'package',json.dumps(dict(target=target))],text=True))
    print(data)
    return data
# Optional reuse of an unmodified Nova Web export for script-only changes.
stock=os.environ.get('NOVA_WEB_TEMPLATE')
path=pathlib.Path(stock) if stock else pathlib.Path(package('web')['folder'])
for f in path.iterdir():
    if f.is_file():shutil.copy2(f,root/'game'/f.name)
if stock:
    js=root/'game/game.js'
    text=js.read_text()
    begin=text.index('const dims={')
    end=text.index('\n        return frame;',begin)
    js.write_text(text[:begin]+code+text[end:])
if (root/'bridge/enhance.py').exists():subprocess.run([sys.executable,root/'bridge/enhance.py'],check=True)
if '--mac' in sys.argv:package('macos')
