import { Graphics } from "pixi.js";
import type { WorldSnapshot } from "@dragonverse/shared";
import type { DragonSprite } from "../entities/DragonSprite.js";
import { butterfly, heart } from "../entities/GiftArt.js";
import { dragonSound } from "./GiftSound.js";

// A purely visual interlude. Never move profiles or grant rewards.
export class IslandPlay extends Graphics {
  private nextAt = 0;
  private actors: string[] = [];
  private start = 0;
  private episode = 0;
  private beat = -1;

  cancel() {
    if (this.actors.length) {
      dragonSound();
      this.clear();
      this.actors = [];
    }
    this.nextAt = 0;
  }

  sync(s: WorldSnapshot, sprites: Map<string, DragonSprite>) {
    const now = s.now;
    if (!s.effectsEnabled || s.activeSpotlight || s.personalGifts.length ||
        s.phase.id === "boss" || s.spotlightQueue.length) {
      this.cancel();
      return false;
    }
    if (!this.actors.length) {
      if (!this.nextAt || this.nextAt-now>25000) this.nextAt = now+8000;
      if (now<this.nextAt) return false;
      const available = s.dragons.filter(d=>sprites.has(d.id) && ["idle","walk","fly"].includes(d.state));
      this.nextAt = now+2500;
      if (available.length<2) return false;
      const offset = (2*this.episode)%available.length;
      this.actors = [available[offset].id,available[(offset+1)%available.length].id];
      this.start = now;
      this.beat = -1;
    }
    const p = (now-this.start)/6000;
    const pair = this.actors.map(id=>sprites.get(id));
    if (p<0 || p>=1 || pair.some(a=>!a) || this.actors.some(id=>
      s.dragons.some(d=>d.id===id && !["idle","walk","fly"].includes(d.state)))) {
      this.cancel();
      this.nextAt = now+19000;
      this.episode++;
      return false;
    }
    const apple = this.episode%2===0;
    const beat = p<.56 ? 0 : p<.77 ? 1 : 2;
    if (beat!==this.beat) {
      this.beat = beat;
      dragonSound(beat===0 ? "flap" : beat===1 ? (apple ? "crunch" : "sneeze") : "chirp");
    }
    const f = Math.min(1,p*5,(1-p)*5);
    const mix = f*f*(3-2*f);
    const reaction = Math.max(0,1-Math.abs(p-.61)*10);
    const base = 785;
    this.clear();
    for (const [id,sprite] of sprites) {
      if (!this.actors.includes(id)) sprite.alpha = 1-.68*mix;
    }
    pair.forEach((actor,i)=>{
      if (!actor) return;
      const side = i===0 ? -1 : 1;
      const d = s.dragons.find(d=>d.id===this.actors[i])!;
      const size = 1+mix*(d.stage==="hatchling" ? 1.85 : 1.38);
      const leap = Math.max(0,Math.sin((p-.56)*Math.PI*5))*(i ? 48 : 18);
      actor.x += (525+side*(164+(apple?0:reaction*38))-actor.x)*mix;
      actor.y += (base-leap-actor.y)*mix-80*Math.sin(mix*Math.PI);
      actor.scale.set(size*(mix>.35 ? -side*d.facing : 1),size);
      actor.rotation = side*reaction*.24;
      actor.zIndex = 1;
    });
    const t = Math.min(1,Math.max(0,(p-.22)/.34));
    const x = 435+180*t;
    const y = base-28-113*4*t*(1-t);
    this.alpha = mix;
    if (apple && p<.61) {
      const r = 22*Math.min(1,(.61-p)*20);
      this.circle(x-r*.32,y,r).circle(x+r*.32,y,r).fill(0xff475a)
        .ellipse(x+r*.42,y-r*1.12,r*.58,r*.27).fill(0x86df62)
        .circle(x-r*.64,y-r*.38,r*.22).fill(0xffdfb1);
    } else if (!apple) {
      butterfly(this,x+Math.max(0,p-.61)*360,y-18-Math.max(0,p-.61)*510,p*6);
    }
    if (p>.7) heart(this,525,base-50-(p-.7)*270,27*Math.sin((p-.7)*Math.PI/.3));
    return true;
  }
}
