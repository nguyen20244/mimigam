import { Graphics } from "pixi.js";

export function bloom(g: Graphics, x: number, y: number, r: number, color = 0xff487c) {
  g.ellipse(x-r*.7,y+r,r*.8,r*.36).fill(0x45df9b);
  for (let i=0;i<5;i++) {
    const a = i*Math.PI*.4;
    g.circle(x+Math.sin(a)*r*.58,y+Math.cos(a)*r*.58,r*.56).fill(color);
  }
  g.circle(x,y,r*.54).fill(0xb82461).circle(x+.13*r,y-.18*r,.32*r).fill(0xffde98);
}

export function butterfly(g: Graphics, x: number, y: number, t: number) {
  const w = 3+Math.abs(Math.sin(t*13))*9;
  for (const side of [-1,1]) {
    g.ellipse(x+side*w,y-6,w,10).fill(0xe7a7ff);
    g.ellipse(x+side*w*.8,y+5,w*.8,7).fill(0x78efff);
  }
  g.ellipse(x,y,2,9).fill(0x583775);
}

export function heart(g: Graphics, x: number, y: number, r: number) {
  g.moveTo(x,y+r).bezierCurveTo(x-2*r,y-r*.36,x-r*.6,y-1.45*r,x,y-r*.54)
    .bezierCurveTo(x+r*.6,y-1.45*r,x+2*r,y-r*.36,x,y+r)
    .fill(0xff427a).stroke({color:0xffdbed,width:r*.08});
  g.circle(x-r*.53,y-r*.44,r*.16).fill(0xffffff);
}
