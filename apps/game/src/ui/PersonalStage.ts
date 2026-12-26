import { Container, Graphics, Text } from "pixi.js";
import type { DragonEntity, PersonalGift, WorldSnapshot } from "@dragonverse/shared";
import { DragonSprite } from "../entities/DragonSprite.js";
import { bloom, butterfly, heart } from "../entities/GiftArt.js";
import { clipText, giftStyle } from "./giftPresentation.js";

function label(size: number, fill: number, y: number) {
  const text = new Text({ style: { fontFamily: "Arial", fontSize: size, fontWeight: "bold", fill, stroke: {color:0x151432,width:5,join:"round"} } });
  text.anchor.set(.5);
  text.y = y;
  return text;
}

class Scene extends Container {
  private actor: DragonSprite;
  private friend?: DragonSprite;
  private art = new Graphics();
  private labels = new Container();
  private slot?: {x:number; y:number; size:number};

  place(x:number, y:number, size:number, dt:number) {
    const slot = this.slot ??= {x,y,size};
    const weight = 1-Math.exp(-dt*12);
    slot.x += (x-slot.x)*weight;
    slot.y += (y-slot.y)*weight;
    slot.size += (size-slot.size)*weight;
    this.position.set(slot.x,slot.y);
    this.scale.set(slot.size);
  }

  constructor(d: DragonEntity, {request: r, variant, also}: PersonalGift, private reduced = false) {
    super();
    const {name: title, tint} = giftStyle(r.giftKey, r.giftDisplayName);
    const shadow = new Graphics().ellipse(0,23,89,13).fill({color:0x14213e,alpha:.24});
    const name = label(32,0xffffff,59);
    name.text = r.senderDisplayName;
    if (name.width > 246) name.style.fontSize = 27;
    for (let n = 18; name.width > 246 && n > 4; n--) name.text = clipText(r.senderDisplayName, n);
    const caption = label(26,tint,94);
    caption.text = title + " × " + r.giftCount;
    if (caption.width > 245) caption.scale.set(245/caption.width);
    const thanks = label(27,0xffefad,-101);
    const poses = ["Cảm ơn bạn!", "Hắt xì!", "Xinh quá!", "Tặng lại bạn!", "Ôm một cái!", "Mình trồng nhé!", "Hoa ơi, đợi tớ!", "Nhột quá!"];
    thanks.text = r.replay ? "Phát lại" : r.giftKey === "rose" ? poses[variant] : ["Cảm ơn bạn!", "Thương quá!", "Bạn tuyệt lắm!"][variant];
    this.actor = new DragonSprite(d);
    this.addChild(shadow,this.actor);
    if (r.giftKey === "hand_heart") {
      this.friend = new DragonSprite(d);
      this.addChild(this.friend);
    }
    this.labels.addChild(name, caption, thanks);
    if (also?.length) {
      const more = label(24,0xffffff,128);
      more.text = "Cảm ơn " + also.map(a => clipText(a.senderDisplayName, 8)).join(", ");
      if (more.width > 330) more.scale.set(330/more.width);
      this.labels.addChild(more);
    }
    this.addChild(this.art, this.labels);
  }

  animate(d: DragonEntity, gift: PersonalGift, now: number, dt: number) {
    const t = Math.min(1,Math.max(0,(now-gift.startedAt)/(gift.endsAt-gift.startedAt)));
    const p = this.reduced ? .5 : t;
    const key = gift.request.giftKey;
    const pose: DragonEntity = {...d, x:0,y:0,state:"happy",facing:1,lodTier:"highlighted",
      stage:d.stage==="egg"?"hatchling":d.stage};
    const flight = Math.min(1,t*6,(1-t)*6);
    const land = this.reduced ? 1 : flight*flight*(3-2*flight);
    this.x += (d.x-this.x)*(1-land);
    this.y += (d.y-this.y)*(1-land) - 65*Math.sin(land*Math.PI);
    this.scale.set(.8+(this.scale.x-.8)*land);
    this.alpha = Math.min(1,flight*2);
    this.labels.alpha = this.art.alpha = land*land;
    this.actor.sync(pose,this.reduced ? 0 : dt);
    this.actor.perform(key,p,gift.variant);
    this.actor.scale.set(1.65);
    this.actor.x = key === "doughnut" ? -38+55*Math.min(1,p*2) : -12;
    this.actor.y = -5;
    if (flight<1) this.actor.rotation = (p<.5 ? -.16 : .16)*(1-land);
    else this.actor.rotation = 0;
    if (this.friend) {
      const dist = 40+29*Math.max(0,1-p*2.6);
      this.actor.scale.set(1.2);
      this.actor.x = -dist;
      this.friend.sync({...pose,species:d.species==="ice"?"fire":"ice"},dt);
      this.friend.perform(key,p,gift.variant);
      this.friend.scale.set(-1.2,1.2);
      this.friend.x = dist;
      this.friend.y = -5;
      this.art.clear();
      if (p>.38) heart(this.art,0,-28-37*(p-.38),18*Math.sin((p-.38)*5));
    }
  }
}

export class PersonalStage extends Container {
  private scenes = new Map<string,Scene>();
  private bed = new Graphics();
  private wings = new Graphics();
  private counter = label(28,0xfff4dc,1209);
  private flowers = -1;

  constructor(private reduced = false) {
    super();
    this.counter.x = 525;
    this.addChild(this.bed,this.wings,this.counter);
  }

  sync(s: WorldSnapshot, dt: number) {
    const {flowers,butterfliesUntil} = s.garden;
    if (flowers !== this.flowers) {
      this.flowers = flowers;
      this.counter.text = "Vườn " + flowers + " hoa  ·  Gõ TRỒNG hoặc BƯỚM";
      this.bed.clear().roundRect(192,1184,666,52,26).fill({color:0x141630,alpha:.92});
      if (flowers >= 10) {
        for (const x of [134,900]) {
          for (let j=0;j<16;j++) {
            const u=x+j*3;
            this.bed.poly([u,1165,u-6,1140+j%4*4,u+6,1165]).fill(j%2?0x39bd83:0x87e3a1);
          }
          if (flowers >= 50) {
            this.bed.moveTo(x+24,1155).quadraticCurveTo(x+4,1100,x+29,1040).stroke({width:12,color:0x884956});
            for (let j=0;j<18;j++) {
              const a=j*2.4, r=10+Math.sqrt(j)*8;
              const u=x+24+r*Math.cos(a), v=1044+r*Math.sin(a);
              this.bed.circle(u,v,18).fill(j%2?0x409d83:0x65c584);
              if (flowers>=100) bloom(this.bed,u,v,13,j%2?0xffb5cc:0xff769c);
            }
          }
        }
      }
      for (let i=0;i<Math.min(32,flowers);i++)
        bloom(this.bed,213+(i*13%32)*20,1181-i%3*5,9,i%2?0xff7294:0xffc572);
    }
    this.wings.clear();
    if (!this.reduced && (s.now < butterfliesUntil || flowers>=30)) {
      for (let i=0;i<5;i++) butterfly(this.wings,245+i*139+47*Math.sin(s.now/400+i),(s.personalGifts.length ? 1144 : 1120)+(s.personalGifts.length ? 6 : 28)*Math.cos(s.now/300+i),s.now/1000+i);
    }
    if (!this.reduced && flowers>=200) {
      const count = flowers>=1000 ? 32 : flowers>=500 ? 18 : 8;
      for (let i=0;i<count;i++) {
        const x=143+(i*293)%752+24*Math.sin(i+s.now/850);
        const y=460+(i*173+s.now*.079)%690;
        this.wings.ellipse(x,y,5,9).fill({color:i%2?0xff9dc8:0xffdd99,alpha:.8});
      }
    }
    const active = s.personalGifts;
    for (const [id,scene] of this.scenes) {
      if (!active.some(g=>g.request.eventId===id)) {
        scene.destroy({children:true});
        this.scenes.delete(id);
      }
    }
    const boss = s.phase.id === "boss" && Boolean(s.boss?.hp);
    active.forEach(gift=>{
      const d = s.dragons.find(d=>d.playerId===gift.request.playerId);
      if (!d) return;
      const id = gift.request.eventId;
      let scene = this.scenes.get(id);
      if (!scene) {
        scene = new Scene(d,gift,this.reduced);
        this.scenes.set(id,scene);
        this.addChild(scene);
      }
      // Sit lower and smaller while the boss is on screen.
      scene.place(525, boss ? 1000 : 894, boss ? 1.35 : 1.86, this.reduced ? 1 : dt);
      scene.animate(d,gift,s.now,dt);
    });
  }
}
