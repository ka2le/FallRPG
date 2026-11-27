// One authoritative tile mask powers drawing, navigation and collision.
export const TILE = 32, COLS = 76, ROWS = 56;
export const START = { x: 10.5*TILE, y: 45*TILE };
export const EXIT = { x: 65*TILE, y: 9*TILE };
export const ROOMS = [
  {x:11,y:44,rx:7,ry:6,name:'The Waking Grotto'},
  {x:17,y:30,rx:6,ry:5,name:'Dripstone Bend'},
  {x:34,y:36,rx:7,ry:6,name:'The Spindle Nest'},
  {x:36,y:20,rx:8,ry:6,name:'The Drowned Loom'},
  {x:58,y:23,rx:8,ry:7,name:'Silkfall Chamber'},
  {x:65,y:9,rx:6,ry:5,name:'The Pale Threshold'},
];
const LINKS = [
  [[12,41],[13,37],[17,34]],
  [[21,30],[24,27],[26,21],[30,20]],
  [[20,33],[24,37],[29,37]],
  [[36,32],[41,28],[40,24]],
  [[42,19],[47,18],[52,21]],
  [[40,38],[48,36],[54,28]],
  [[61,18],[64,15],[65,12]],
];
export function createWorld() {
  const tiles = new Uint8Array(COLS*ROWS);
  function ellipse(cx,cy,rx,ry) {
    for(let y=Math.max(1,Math.floor(cy-ry));y<Math.min(ROWS-1,cy+ry);y++)
      for(let x=Math.max(1,Math.floor(cx-rx));x<Math.min(COLS-1,cx+rx);x++)
        if(((x-cx)/rx)**2+((y-cy)/ry)**2 < 1 + Math.sin(x*4.1+y*8.7)*.065) tiles[y*COLS+x]=1;
  }
  for(const r of ROOMS) ellipse(r.x,r.y,r.rx,r.ry);
  for(const points of LINKS) for(let i=1;i<points.length;i++) {
    const [a,b]=[points[i-1],points[i]],steps=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])*3);
    for(let s=0;s<=steps;s++) ellipse(a[0]+(b[0]-a[0])*s/steps,a[1]+(b[1]-a[1])*s/steps,2.45,2.45);
  }
  return {tiles, seen:new Uint8Array(COLS*ROWS)};
}
export function floorAt(world,x,y) {
  const tx=Math.floor(x/TILE),ty=Math.floor(y/TILE);
  return tx>=0&&ty>=0&&tx<COLS&&ty<ROWS&&world.tiles[ty*COLS+tx]===1;
}
export function walkable(world,x,y,r=9) {
  return [[-r,-r],[r,-r],[-r,r],[r,r],[0,0]].every(([dx,dy])=>floorAt(world,x+dx,y+dy));
}
export function moveBody(world,body,dx,dy) {
  const steps=Math.max(1,Math.ceil(Math.hypot(dx,dy)/6));
  for(let n=0;n<steps;n++) {
    if(walkable(world,body.x+dx/steps,body.y,body.radius))body.x+=dx/steps;
    if(walkable(world,body.x,body.y+dy/steps,body.radius))body.y+=dy/steps;
  }
}
export function lineClear(world,a,b,r=4) {
  const n=Math.ceil(Math.hypot(a.x-b.x,a.y-b.y)/10);
  for(let i=0;i<=n;i++)if(!walkable(world,a.x+(b.x-a.x)*i/(n||1),a.y+(b.y-a.y)*i/(n||1),r))return false;
  return true;
}
export function pathTo(world,a,b,r=9) {
  if(!walkable(world,b.x,b.y,r))return [];
  if(lineClear(world,a,b,r))return [{x:b.x,y:b.y}];
  const sx=Math.floor(a.x/TILE),sy=Math.floor(a.y/TILE),gx=Math.floor(b.x/TILE),gy=Math.floor(b.y/TILE);
  const start=sy*COLS+sx,goal=gy*COLS+gx,prev=new Int32Array(COLS*ROWS).fill(-1),queue=[start];prev[start]=start;
  for(let q=0;q<queue.length&&prev[goal]===-1;q++) {
    const id=queue[q],x=id%COLS,y=Math.floor(id/COLS);
    for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
      const nx=x+dx,ny=y+dy,next=ny*COLS+nx;
      if(nx<0||ny<0||nx>=COLS||ny>=ROWS||prev[next]!==-1||!walkable(world,(nx+.5)*TILE,(ny+.5)*TILE,r))continue;
      prev[next]=id;queue.push(next);
    }
  }
  if(prev[goal]===-1)return [];
  const path=[];let id=goal;
  while(id!==start){path.push({x:(id%COLS+.5)*TILE,y:(Math.floor(id/COLS)+.5)*TILE});id=prev[id];}
  path.reverse();path.push({x:b.x,y:b.y});return path;
}
export function reveal(world,p) {
  const cx=Math.floor(p.x/TILE),cy=Math.floor(p.y/TILE);
  for(let y=cy-7;y<=cy+7;y++)for(let x=cx-7;x<=cx+7;x++)
    if(x>=0&&y>=0&&x<COLS&&y<ROWS&&Math.hypot(x-cx,y-cy)<8)world.seen[y*COLS+x]=1;
}
export function roomAt(p) {return ROOMS.reduce((a,r)=>Math.hypot(p.x-r.x*TILE,p.y-r.y*TILE)<Math.hypot(p.x-a.x*TILE,p.y-a.y*TILE)?r:a).name;}
