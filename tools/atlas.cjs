// Native Nova binds individual sprites. Unpack the same unmodified atlas
// frames as the Web renderer without resizing, repainting or adding labels.
const sharp = require("sharp");
const path = require("node:path"), fs=require("node:fs");
const root=path.resolve(__dirname,'..');
const packs=JSON.parse(fs.readFileSync(path.join(root,'bridge/atlas.json')));
(async()=>{
 for(const [role,source,frames] of packs){
   const sourceFile=path.join(root,'美术',source);
   for (const [i,[left,top,width,height]] of frames.entries()) {
     await sharp(sourceFile).extract({left,top,width,height}).png().toFile(path.join(root,'project',role+i+'.png'));
   }
 }
 fs.copyFileSync(path.join(root,'bridge/badge.png'),path.join(root,'project/badge.png'));
})().catch(e=>{console.error(e);process.exitCode=1})
