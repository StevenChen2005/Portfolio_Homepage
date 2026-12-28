// Newsreader S in DESIGN. Move the outer and inner shoulders in tandem.
// The four terminal edges and the extreme points stay in their original box.
function opticalS(end) {
  const result=end.slice();
  function lift(first,last,dx,dy) {
    for(let i=first+1;i<last;i++) {
      const amount=Math.sin(Math.PI*(i-first)/(last-first))**2;
      result[2*i]+=dx*amount;
      result[2*i+1]+=dy*amount;
    }
  }
  // Open the upper bowl into the space left by the projecting lower tip.
  lift(709,883,-3.7,-1.6);
  lift(29,189,-3.3,-1.6);
  // Round the lower shoulder without pushing its right edge toward the I.
  lift(307,386,1.7,1.2);
  lift(518,598,1.4,1.0);
  return result;
}

// In the sans D, the bowl was cut diagonally behind the stem. The serif
// counterpart has a square cut. Match both hidden cuts so interpolation
// never draws a diagonal notch into the counter as the stem thins.
function repairBowl(start, end) {
  const sans = start.slice();
  sans[2*96] = sans[2*97];          // upper inside corner, behind the stem
  sans[2*290] = sans[2*289];        // lower inside corner, behind the stem
  sans[2*290+1] = sans[2*291+1];    // horizontal tangent into the lower bowl
  return [sans, end];
}

// Each pair links a serif tip to the stem or arm it grows from.
// Keep the two corners of a tip together as it extends.
const terminals = {
  S: [[4,6],[5,6],[450,453],[451,453]],
  T: [[3,2],[4,2],[5,7],[6,7]],
  cap: [[3,2],[4,2],[13,15],[14,15]],
  middle: [[0,7],[8,7],[2,4],[3,4]],
  top: [[0,2],[1,2]],
  bottom: [[1,0],[2,0]],
  spine: [[0,2],[1,2],[4,3],[5,3]],
  V: [[1,0],[2,0],[3,5],[4,5],[9,8],[10,8],[11,13],[12,13]],
  N: [[2,1],[3,1],[8,7],[9,7],[10,12],[11,12],[18,17],[19,17],[20,0],[21,0]],
  C: [[97,96],[98,96],[403,405],[404,405]],
  H: [[1,0],[2,0],[3,5],[4,5],[7,6],[8,6],[9,11],[10,11]],
  I: [[0,11],[1,11],[2,4],[3,4],[6,5],[7,5],[8,10],[9,10]],
  G: [[435,437],[436,437],[789,788],[790,788],[791,793],[792,793]]
};
const parts = [
  'S','S','T','cap', ...Array(4).fill(['middle','top','bottom','spine']).flat(),
  'V','N','N','N','C','H','H',null,null,'spine','I','G'
];

// Soften the developing tips with short quadratic arcs. The radius returns
// to zero at both original Figma outlines.
function contourPath(coords, corners, radius, edge) {
  if (!corners.size || radius < 0.001) {
    if (edge) for(let i=0;i<coords.length;i+=2) edge.left=Math.min(edge.left,coords[i]);
    return 'M'+coords.join(' ')+'Z';
  }
  const segments = [];
  for (let i=0; i<coords.length; i+=2) {
    const x = coords[i];
    const y = coords[i+1];
    if (!corners.has(i/2)) {
      if(edge) edge.left=Math.min(edge.left,x);
      segments.push(x+' '+y);
      continue;
    }
    function toward(index) {
      const dx = coords[index]-x;
      const dy = coords[index+1]-y;
      const ratio = Math.min(0.45,radius/Math.max(0.001,Math.hypot(dx,dy)));
      return [x+dx*ratio,y+dy*ratio];
    }
    const before = toward((i+coords.length-2)%coords.length);
    const after = toward((i+2)%coords.length);
    if(edge) {
      // Use the visible quadratic extremum, not the tip's control point.
      const a=before[0], b=after[0];
      edge.left=Math.min(edge.left,a,b);
      if(x<a && x<b) edge.left=Math.min(edge.left,x+(a-x)*(b-x)/(a+b-2*x));
    }
    segments.push(before.join(' ')+'Q'+x+' '+y+' '+after.join(' '));
  }
  return 'M'+segments.join('L')+'Z';
}

// Pairs of crossing edges in the supplied serif contours. Replace each
// folded section with its intersection before interpolating either way.
const joins = {
  S:[[906,1],[5,11],[451,481]],
  cap:[[0,2],[14,0],[6,8],[8,10]],
  top:[[1,3]], bottom:[[7,0]],
  V:[[5,7]], N:[[4,6],[14,16]],
  C:[[75,96],[393,400],[404,410]],
  G:[[387,427],[436,459],[771,787]]
};

function weld(points, ranges) {
  const n = points.length;
  for (const [first,last] of ranges) {
    const i=2*first, j=2*last;
    const next=(i+2)%n, after=(j+2)%n;
    const x=points[i], y=points[i+1];
    const dx=points[next]-x, dy=points[next+1]-y;
    const ex=points[after]-points[j], ey=points[after+1]-points[j+1];
    const det=dx*ey-dy*ex;
    if (Math.abs(det)<1e-10) continue;
    const t=((points[j]-x)*ey-(points[j+1]-y)*ex)/det;
    for (let k=i+2;k<=j+(j<i?n:0);k+=2) {
      points[k%n]=x+t*dx;
      points[k%n+1]=y+t*dy;
    }
  }
}

// A second, blunt outline lets stroke weight and serif length change
// independently. Keep the entire corner flat until the terminal grows.
function bluntOutline(part,end) {
  const flat=end.slice();
  function corner(indices,x,y) {
    for (const i of indices) {
      flat[2*i]=end[2*x];
      flat[2*i+1]=end[2*y+1];
    }
  }
  for (const [i,root] of terminals[part] || []) {
    if (part==='S' || part==='C' || (part==='G' && root===437)) continue;
    corner([i],root,root);
  }
  // Keep stem ends level with their crossbars even when the strokes lead.
  if (['T','spine','V','N','H','I'].includes(part)) {
    const tips=terminals[part];
    for(let i=0;i<tips.length;i+=2) {
      const [a,root]=tips[i], b=tips[i+1][0];
      const outer=Math.abs(end[2*a+1]-end[2*root+1]) >
        Math.abs(end[2*b+1]-end[2*root+1]) ? a : b;
      corner([a,b,root],root,outer);
    }
  }
  switch (part) {
    case 'cap':
      corner([1,2,3,4],1,1);
      corner([5,6,7,8],1,8);
      corner([9,10,11,12],0,9);
      corner([13,14,15,0],0,0);
      break;
    case 'top':
      corner([0,1,2,3],2,2);
      corner([6,7,8],2,6);
      break;
    case 'bottom':
      corner([0,1,2,8],0,0);
      corner([3,4,5],0,5);
      break;
    case 'middle':
      corner([7,8,0],1,7);
      corner([2,3,4],1,4);
      break;
    case 'G':
      // The lower spur used to project with the body, well before the
      // other serifs. Taper its outer curve back into the upright.
      for(let i=1;i<=13;i++) {
        const scale=i<=2 ? 1 : (14-i)/12;
        flat[2*i]-=scale*(end[2]-end[0]);
      }
      // The bar already has thickness in the sans outline.
      corner([789,790],788,790);
      corner([791,792],793,791);
      break;
  }
  return flat;
}

// Thicken short projections inward. Moving the outer edge instead
// creates little whiskers above the cap line and below the baseline.
function tipThickness(part,end) {
  const inset=new Float64Array(end.length);
  const tips=terminals[part] || [];
  if (['T','spine','V','N','H','I'].includes(part)) {
    for(let i=0;i<tips.length;i+=2) {
      const [a,root]=tips[i], b=tips[i+1][0];
      const da=end[2*root+1]-end[2*a+1], db=end[2*root+1]-end[2*b+1];
      const inner=Math.abs(da)<Math.abs(db) ? a : b;
      inset[2*inner+1]=inset[2*root+1]=Math.sign(da+db);
    }
  }
  if (part==='G') {
    inset[1]=inset[3]=-1;
  }
  const inside={
    cap:[[3,1],[14,-1]], top:[[1,-1]], bottom:[[1,-1]], middle:[[8,-1],[3,-1]]
  };
  for (const [i,sign] of inside[part] || []) inset[2*i]=sign;
  return inset;
}

// On the curved cuts the sans end is a wide diagonal, not a pair of
// coincident points. Keep that cut blunt while the stroke thins. Both
// corners then extend from their own shoulder on the shared serif clock.
function curvedExtensions(part,end,original) {
  const ext=original.slice();
  function attach(first,last,root) {
    for (let i=first;i<=last;i++) {
      ext[2*i]=end[2*i]-end[2*root];
      ext[2*i+1]=end[2*i+1]-end[2*root+1];
    }
  }
  if (part==='S') {
    attach(2,4,1);
    attach(5,5,6);
    attach(450,450,449);
    attach(451,451,452);
  } else if (part==='C') {
    attach(97,97,96);
    attach(98,98,99);
    attach(401,403,400);
    attach(404,404,405);
  } else if (part==='G') {
    attach(428,435,427);
    attach(436,436,437);
  }
  return ext;
}

function growthAt(t) {
  // Ease out of a flush cut, then let even the shortest feet become
  // legible as the longer upper terminals start to extend.
  const u=Math.max(0,(t-.12)/.88);
  return u*u*(2-u);
}

// Align the short ends of the long Newsreader serifs, independent of
// curved overshoot, stem feet and the E crossbar. Only y changes.
const terminalGuides = {
  S:      [[4,5], [450,451]],
  cap:    [[3,4,13,14]],
  top:    [[0,1]],
  bottom: [[], [1,2]],
  C:      [[403,404], [97,98]],
  G:      [[435,436]]
};

function guideOffsets(part,row,end) {
  return (terminalGuides[part] || []).flatMap((vertices,side)=>{
    const line=(side ? 407.75 : 331.75)+197*row;
    return vertices.map(i=>[2*i+1,line-end[2*i+1]]);
  });
}

function interpolate({start,delta,extension,synced,inset,guides},body,tip,original) {
  if(!original) extension=synced;
  const breadth=5*(1-(1-tip)**8-tip);
  const points=start.map((v,i)=>v+body*delta[i]+(tip-body)*extension[i]+breadth*inset[i]);
  // Apply the adjustment on the same clock as the growing tips.
  if (!original) for (const [i,offset] of guides) points[i]+=tip*offset;
  return points;
}

function stemFit(key,paths,contours,sx,body,lock) {
  const identity=x=>x;
  if (![1,2,4,7,8,12,13,15].includes(key)) return identity;
  // Reference vertex pairs lie on opposite faces of a main vertical.
  const isE=[2,4,8,13].includes(key);
  const [part,a,b]=isE ? [3,2,7] : key===12 ? [1,2,7] : key===15 ? [0,4,11] :
    key===7 ? [0,5,0] : [0,0,1];
  const {start,delta}=contours[part];
  const width=start[2*b]-start[2*a]+body*(delta[2*b]-delta[2*a]);
  const shaft=paths[part][2*b]-paths[part][2*a];
  const correction=(width/sx-shaft)*(1-lock);
  if(key===15) {
    const mid=(paths[0][8]+paths[0][22])/2;
    return x=>mid+(x-mid)*(1+correction/shaft);
  }
  if(key===1) return (x,j,i)=>j===0 ? x+([0,5,6,7].includes(i)?-.5:.5)*correction : x;
  if(key===12) return (x,j,i)=>j===1 && (i===6 || i===7) ? x+correction : x;
  if(isE) return (x,j,i)=>j===3 && (i===6 || i===7) ? x+correction : x;
  return (x,j,i)=>{
    if(j===2) return x+(i<2 ? 1 : -1)*correction;
    const right=i<=2 || i>=9;
    return x+(j===0 && right ? correction : j===1 && !right ? -correction : 0);
  };
}

function makeLetterRenderer(group) {
  const letters = new Map();
  outlines.forEach(([row,column,start,end],index)=>{
    // Balance the optical gaps around the sans C without changing any
    // glyph shape or horizontal kerning. Newsreader keeps its own leading.
    const offset=[-4,2.4,4][row];
    // Move TEVEN together in the sans master to clear the S while
    // preserving the joined T and E and every subsequent pair.
    const shift=row===0 && column>0 ? 9 : 0;
    start=start.map((v,i)=>v+(i%2 ? offset : shift));
    // D starts slightly above its neighbors. Register its stem and bowl
    // together, leaving the lower edge and the approved C spacing intact.
    const key = row*6+column;
    if (!letters.has(key)) letters.set(key,[]);
    // Remove buried control points before interpolation so a returning
    // edge cannot form a temporary needle on the outside of a curve.
    end=end.slice();
    const ranges = joins[parts[index]] || [];
    weld(end,ranges);
    if(parts[index]==='G') {
      // Set the top of the flag on the same cap line as the final N.
      // Taper from the welded shoulder without flattening the round bowl.
      const shoulder=end[2*427+1], top=end[2*433+1];
      for(let i=428;i<=434;i++) {
        const fraction=(end[2*i+1]-shoulder)/(top-shoulder);
        end[2*i+1]=shoulder+fraction*(672.234-shoulder);
      }
    }
    if(index===28) [start,end]=repairBowl(start,end);
    if(key===14) end=opticalS(end);
    // Flat terminals share a cap line and baseline. Keep the optical
    // overshoot on round glyphs, including the D bowl.
    if(!['S','C','G'].includes(parts[index])) {
      const cap=[278.235,475.235,672.234][row];
      const base=[459.13,656.13,853.13][row];
      end=end.map((v,i)=>i%2 ? Math.min(base,Math.max(cap,v)) : v);
      if(key===12 && index===29) start=start.map((v,i)=>i%2 ? Math.max(v,670.505) : v);
    }
    const flat=bluntOutline(parts[index],end);
    const extension=end.map((v,i)=>v-flat[i]);
    const corners=new Set((terminals[parts[index]] || []).flat());
    const synced=curvedExtensions(parts[index],end,extension);
    const guides=guideOffsets(parts[index],row,end);
    letters.get(key).push({start,extension,synced,corners,guides,inset:tipThickness(parts[index],end),delta:end.map((v,i)=>v-start[i])});
  });

  function bounds(points) {
    const xs = points.filter((_,i)=>i%2===0);
    const ys = points.filter((_,i)=>i%2===1);
    const left = Math.min(...xs);
    const top = Math.min(...ys);
    return {left,top,width:Math.max(...xs)-left,height:Math.max(...ys)-top};
  }

  const word=bounds([...letters.values()].flatMap(parts=>parts.flatMap(c=>c.start)));
  const rowOffsets=new Map();
  const corrections=new Map();
  const renderers = Array.from([...letters].sort(([a],[b])=>a-b), ([letterKey,contours])=>{
    // All components have the same winding. Fill once to avoid AA seams.
    const path = document.createElementNS(group.namespaceURI,'path');
    group.append(path);
    const home = bounds(contours.flatMap(c=>c.start));
    const finish = bounds(contours.flatMap(c=>c.start.map((v,i)=>v+c.delta[i])));
    // Shift each row as a unit, preserving every custom pair distance.
    const row=Math.floor(letterKey/6);
    if (letterKey%6===0) rowOffsets.set(row,home.left-finish.left);
    return (t,lock,axis,sign,whole,unified,original,sharedTip)=>{
      const pos=axis ? 'top' : 'left';
      const size=axis ? 'height' : 'width';
      // A common clock keeps each joined outline intact. In whole mode
      // the near edge leads the far edge, with no start delay or holds.
      const center=(home[pos]+home[size]/2-word[pos])/word[size];
      const p=whole ? t+sign*.24*(1-2*center)*t*(1-t) : t;
      const split=(original ? .91 : .56)*p*(1-p);
      // Hold the terminal flush through the first stroke change. A smooth
      // ramp then brings the broad shoulder out with the two tip corners.
      const u=Math.max(0,(p-.18)/.82);
      const growth=u*(.42+.58*u);
      const tip=original ? growth*growth*(2-growth) : sharedTip;
      const paths=contours.map(c=>interpolate(c,p+split,tip,original));
      // Fit all contours together so a stem and its crossbars stay connected.
      const box = bounds(paths.flat());
      // Constrain projecting tips to the interpolated Figma letter boxes.
      const travel = t*(1-lock);
      const target = key=>home[key]+travel*(finish[key]-home[key]);
      const sx = target('width')/box.width;
      const sy = target('height')/box.height;
      const dx = target('left')+travel*rowOffsets.get(row)-box.left*sx;
      const dy = target('top')-box.top*sy;
      // A monotonic coordinate map thins the leading edge first.
      // The map fixes both bounds and vanishes at the two masters.
      const bend=unified ? 0 : sign*(whole ? .35*home[size]/word[size] : .38)*t*(1-t);
      // Fit by the shaft for narrow I, not its much wider serif box.
      // Match the proportions of the source stems as their weight changes.
      const adjust=stemFit(letterKey,paths,contours,sx,p+split,lock);
      const edge=letterKey%6===0 ? {left:Infinity} : null;
      const segments = paths.map((points,index)=>{
        const coords = points.map((v,i)=>{
          if(i%2===0) v=adjust(v,index,i/2);
          if(i%2===axis) {
            const u=(v-box[pos])/box[size];
            v-=bend*box[size]*u*(1-u);
          }
          let value=i%2 ? v*sy+dy : v*sx+dx;
          // The D bowl overshoots the cap slightly. Register the flat
          // serif independently so it stays level with E and I.
          if(letterKey===12 && index===1 && i%2 && i>=7 && i<=13) {
            const cap=670.505+travel*(672.234-670.505);
            const shift=cap-(paths[1][11]*sy+dy);
            value+=shift;
          }
          if(letterKey===12 && index===0 && i===195) {
            // Join the hidden start of the D bowl to the registered
            // stem, tapering into the original curve under the C.
            value=670.505+travel*(672.234-670.505);
          }
          return Math.round(100*value)/100;
        });
        return contourPath(coords,contours[index].corners,24*tip*(1-tip),edge);
      });
      if(edge) corrections.set(row,home.left-edge.left);
      path.setAttribute('transform','translate('+corrections.get(row)+' 0)');
      path.setAttribute('d',segments.join(''));
    };
  });
  return (t,scope,lock,direction,original=false)=>{
    const sharedTip=growthAt(t);
    const axis=direction==='top'||direction==='bottom' ? 1 : 0;
    const sign=direction==='right'||direction==='bottom' ? -1 : 1;
    renderers.forEach(render=>render(t,lock,axis,sign,scope==='wordmark',scope==='unified',original,sharedTip));
  };
}
