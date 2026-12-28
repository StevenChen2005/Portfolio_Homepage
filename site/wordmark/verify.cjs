// Run with node verify.cjs. No browser or dependencies required.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const source = ['outlines','morph','timing'].map(file =>
  fs.readFileSync(__dirname+'/'+file+'.js','utf8')).join('\n');
const {makeLetterRenderer,slowTurn} = Function('document',source+
  '\nreturn {makeLetterRenderer,slowTurn}')({
  createElementNS:()=>({setAttribute(key,value){this[key]=value}})
});
const paths=[];
const render=makeLetterRenderer({append:path=>paths.push(path)});
render(1,'unified',0,'left');
assert.equal(paths.length,16);
const tips = {
  S:[[0,4,5],[0,450,451]], T:[[1,3,4,13,14]],
  E:[[1,0,1],[2,1,2]], C:[[0,403,404],[0,97,98]], G:[[0,435,436]]
};
let index=0, checked=0;
for (const [row,word] of ['STEVEN','CHEN','DESIGN'].entries()) {
  for (const letter of word) {
    const contours=paths[index++].d.split('M').slice(1).map(d=>d.slice(0,-1).split(' ').map(Number));
    (tips[letter]||[]).forEach(([part,...vertices],side)=>{
      for(const vertex of vertices) {
        assert.equal(contours[part][2*vertex+1],197*row+(side ? 407.75 : 331.75),letter+row);
        checked++;
      }
    });
  }
}
for(let turn=0;turn<=100;turn+=5) for(let ease=0;ease<=100;ease+=5) {
  const at=t=>slowTurn(t,turn/100,ease/100);
  assert.equal(at(0),0);
  assert.equal(at(1),1);
  let lastSpeed=0;
  for(let i=1;i<=500;i++) {
    const t=i/1000;
    const speed=at(t)-at((i-1)/1000);
    assert(speed>lastSpeed);
    assert(Math.abs(at(t)+at(1-t)-1)<1e-12);
    lastSpeed=speed;
  }
}
console.log(checked+' Newsreader tip corners aligned. Swell symmetry and single speed peak verified.');

function contour(letter,part=0) {
  return paths[letter].d.split('M')[part+1].slice(0,-1).split(' ').map(Number);
}
const g=contour(14), n=contour(15);
for(const i of [433,434]) assert.equal(g[2*i+1],n[2*3+1]);
render(0,'unified',0,'left');
const s=contour(0), cap=contour(1,1), spine=contour(2,3);
assert(Math.abs(cap[2]-s[0]-4.09)<.01);
assert(cap[0]>spine[0]);
console.log('G and N align. Sans S clears T and T joins E.');
