import { describe, expect, it } from "vitest";
import { DatabaseSync } from "node:sqlite";
import { mkdtempSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import game from "../../config/game.json";
import layout from "../../config/layout.json";
import commands from "../../config/commands.json";
import gifts from "../../config/gifts.json";
import type { GameConfig, GiftsConfig, CommandsConfig, LayoutConfig, LiveEvent } from "@dragonverse/shared";
import { SimulatedClock } from "../../packages/shared/src/index.js";
import { DragonWorld } from "../../packages/game-logic/src/index.js";
import { parseTikFinity } from "../../apps/server/src/tikfinity.js";
import { LiveStore } from "../../apps/server/src/storage.js";

function setup() {
  const clock = new SimulatedClock();
  const world = new DragonWorld(game as GameConfig, layout as LayoutConfig, commands as CommandsConfig, clock, gifts as GiftsConfig);
  let seq = 0;
  const advance = (ms:number) => {
    for (let i=0; i<ms; i+=50) { clock.advance(50); world.step(50); }
  };
  const chat = (userId:string, text="RỒNG") => world.handleEvent({
    type:"comment", userId, text, ts:clock.now(), displayName:"Mai", source:"manual",eventId:"c"+seq++,
  });
  const gift = (userId:string, giftId=5655, repeatCount=1):LiveEvent => parseTikFinity(JSON.stringify({
    event:"gift", data:{ userId, nickname:"Mai", giftId, repeatCount, msgId:"g"+seq++ },
  }),gifts as GiftsConfig)!;
  return {world,advance,chat,gift,clock};
}

describe("LIVE recovery and scheduling", () => {
  it("hatches even when the egg is awarded a Spotlight", () => {
    const {world,chat,gift,advance}=setup();
    chat("tiktok:a"); world.handleEvent(gift("a")); advance(15000);
    expect(world.getSnapshot().dragons[0]).toMatchObject({stage:"hatchling",level:1,eggHatchProgress:1,exp:2});
  });
  it("freezes timers and holds gifts on pause", () => {
    const {world,advance,gift}=setup();
    world.handleEvent(gift("a",6369)); advance(1000);
    const t=world.getSnapshot().now;
    world.setPaused(true); advance(15000); world.handleEvent(gift("b"));
    expect(world.getSnapshot().now).toBe(t);
    expect(world.waiting).toBe(1);
    world.setPaused(false); advance(50);
    expect(world.getSnapshot().activeSpotlight?.request.giftKey).toBe("lion");
    expect(world.getSnapshot().stats.giftsProcessed).toBe(2);
  });
  it("bounds a 61-gift burst, keeps rewards and replays without a second credit", () => {
    const {world,gift,advance}=setup();
    for(let i=0;i<60;i++)world.handleEvent(gift("u"+i,11046));
    const rose=gift("last");
    world.handleEvent(rose);
    expect(world.getSnapshot().spotlightQueue.reduce((n,r)=>n+r.spotlightSeconds,0)).toBeLessThanOrEqual(45);
    expect(world.overflow).toBe(57);
    expect(world.getSnapshot().stats.giftsProcessed).toBe(61);
    world.setSpotlightEnabled(false);
    world.setSpotlightEnabled(true);
    expect(world.replay(rose.eventId)).toBe(true); advance(100);
    expect(world.getSnapshot().personalGifts[0]?.request.personalXp).toBe(0);
    expect(world.getSnapshot().stats.giftsProcessed).toBe(61);
  });
  it("limits simultaneous commands and per-user floods", () => {
    const {world,chat,advance}=setup();
    for(let i=0;i<500;i++)chat("u"+i);
    expect(world.getSnapshot().stats.commandsProcessed).toBe(40);
    expect(world.limited).toBe(460);
    advance(1000);
    for(let i=0;i<13;i++)chat("fresh");
    expect(world.limited).toBe(461);
  });
  it("deduplicates unidentified repeats briefly and accepts later gifts", () => {
    const {world,advance}=setup();
    const send=()=>world.handleEvent(parseTikFinity('{"event":"gift","data":{"userId":"a","giftId":6369}}',gifts as GiftsConfig)!);
    expect(send()).toBe(true); expect(send()).toBe(false); advance(1600); expect(send()).toBe(true);
  });
  it("grants all earned levels in one combo", () => {
    const {world,gift}=setup();world.handleEvent(gift("a",6369,999));
    expect(world.getSnapshot().dragons[0]).toMatchObject({level:19,stage:"emperor"});
  });
  it("lets a viewer defeat the boss without gifts", () => {
    const {world,chat,advance}=setup();chat("a");advance(300000);
    expect(world.getSnapshot().boss?.hp).toBe(120);
    for(let i=0;i<10;i++){chat("a","ĐÁNH");advance(10000);}
    expect(world.getSnapshot().boss).toMatchObject({hp:0,leaders:[{damage:120}]});
    expect(world.getSnapshot().dragons[0].level).toBeGreaterThan(1);
  });
  it("restores a LIVE session, backup and receipt across restart", async () => {
    const dir=mkdtempSync(join(tmpdir(),"dragon-"));
    try {
      const {world,gift,advance}=setup();
      const store=new LiveStore(world,dir);
      const lion=gift("a",6369);
      store.receive(lion); advance(500);
      store.receive(gift("b"));world.setPaused(true);store.receive(gift("c"));
      expect(await store.snapshot()).toBe(true);
      expect(statSync(join(dir,"backup.db")).size).toBeGreaterThan(0);
      store.close();
      const next=setup().world;
      const fresh=new LiveStore(next,dir);
      expect(fresh.receive(lion)).toBe(false);
      expect(next.getSnapshot().dragons[0].hasCrown).toBe(true);
      expect(next.getSnapshot().personalQueue).toHaveLength(1);
      expect(next.getSnapshot().activeSpotlight?.request.giftKey).toBe("lion");
      expect(next.waiting).toBe(1);
      next.setPaused(false);
      expect(next.getSnapshot().stats.giftsProcessed).toBe(3);
      fresh.close();
    } finally { rmSync(dir,{recursive:true,force:true}); }
  });
});

describe("Regression tests for LIVE moderation", () => {
  it("separates a live gift from a replay for the same player and gift", () => {
    const {world,gift,advance}=setup();
    const first=gift("u");
    world.handleEvent(first);
    advance(4100);
    expect(world.replay(first.eventId)).toBe(true);
    expect(world.replay(first.eventId)).toBe(false);
    world.handleEvent(gift("u"));
    const queue=world.getSnapshot().personalQueue;
    expect(queue).toHaveLength(2);
    expect(queue.find(r=>r.replay)).toMatchObject({personalXp:0,giftCount:1});
    expect(queue.find(r=>!r.replay)).toMatchObject({personalXp:2,giftCount:1});
    expect(world.getSnapshot().dragons[0].exp).toBe(4);
  });

  it("admits Lion after 11 Roses without displacing any flowers", () => {
    const {world,gift,advance}=setup();
    for(let i=0;i<11;i++)world.handleEvent(gift(String(i)));
    world.handleEvent(gift("lion",6369));
    const queue=world.getSnapshot().spotlightQueue;
    expect(queue[0].giftKey).toBe("lion");
    expect(queue.reduce((n,item)=>n+item.spotlightSeconds,0)).toBe(12);
    expect(world.ledger.outstanding).toBe(0);
    advance(50);
    expect(world.getSnapshot().activeSpotlight?.request.giftKey).toBe("lion");
    expect(world.getSnapshot().stats.giftsProcessed).toBe(12);
    expect(world.getSnapshot().personalGifts).toHaveLength(0);
    advance(7000);
    expect(world.getSnapshot().personalGifts).toHaveLength(0); // the stage gift is still playing
    advance(5100);
    expect(world.getSnapshot().personalGifts).toHaveLength(1);
    expect(world.getSnapshot().personalGifts[0].also).toHaveLength(4);
    expect(world.getSnapshot().personalQueue).toHaveLength(6);
    advance(12500);
    expect(world.history.filter(r=>r.playback==="completed")).toHaveLength(12);
  });

  it("retains and resolves missed gifts beyond the last 100 across SQLite restarts", async () => {
    const dir=mkdtempSync(join(tmpdir(),"dragon-history-"));
    try {
      const {world,gift}=setup();
      const store=new LiveStore(world,dir);
      world.setSpotlightEnabled(false);
      const lion=gift("u",6369);
      store.receive(lion);
      for(let i=0;i<105;i++)store.receive(gift(String(i)));
      expect(world.history.some(r=>r.eventId===lion.eventId)).toBe(false);
      await store.snapshot();
      await store.snapshot();
      expect(statSync(join(dir,"backup.previous.db")).size).toBeGreaterThan(0);
      store.close();
      const next=setup();
      const reopened=new LiveStore(next.world,dir);
      expect(next.world.ledger.outstanding).toBe(106);
      expect(next.world.ledger.page(100,20)).toHaveLength(6);
      next.world.setSpotlightEnabled(true);
      expect(next.world.replay(lion.eventId)).toBe(true);
      expect(next.world.ledger.outstanding).toBe(105);
      next.advance(50);
      expect(next.world.ledger.get(lion.eventId)?.playback).toBe("playing");
      next.advance(12100);
      reopened.close();
      const final=setup().world;
      const db=new LiveStore(final,dir);
      expect(final.ledger.outstanding).toBe(105);
      expect(final.getSnapshot().stats.giftsProcessed).toBe(106);
      expect(db.receive(lion)).toBe(false);
      db.close();
    } finally {rmSync(dir,{recursive:true,force:true});}
  });

  it("does not charge the room for invalid or cooldown commands", () => {
    const {world,chat}=setup();
    for(let i=0;i<40;i++)chat(String(i),"BAY");
    chat("valid");
    expect(world.getSnapshot().stats.totalProfiles).toBe(1);
    expect(world.limited).toBe(0);
  });

  it("retains cooldown and minute limits across saves", () => {
    const first=setup();
    first.chat("u");
    first.advance(10000);
    first.chat("u","BAY");
    const next=setup();
    next.world.restoreState(JSON.parse(JSON.stringify(first.world.saveState())));
    next.chat("u","BAY");
    expect(next.world.getSnapshot().dragons[0].exp).toBe(5);
    for(let i=0;i<10;i++)next.chat("u","BAY");
    expect(next.world.limited).toBe(1);
    next.advance(15000);
    next.chat("u","BAY");
    expect(next.world.getSnapshot().dragons[0].exp).toBe(5);
    next.advance(60000);
    next.chat("u","BAY");
    expect(next.world.getSnapshot().dragons[0].exp).toBe(10);
  });

  it("tracks merged gifts, video failure, a cancelled replay and final completion", () => {
    const {world,gift,advance}=setup();
    const lion=gift("u",6369);
    world.handleEvent(lion);
    world.handleEvent(gift("u",6369));
    advance(50);
    expect(world.failVideo("wrong-id")).toBe(false);
    expect(world.failVideo(lion.eventId)).toBe(true);
    expect(world.ledger.outstanding).toBe(2);
    expect(world.replay(lion.eventId)).toBe(true);
    world.setSpotlightEnabled(false);
    expect(world.ledger.outstanding).toBe(2);
    world.setSpotlightEnabled(true);
    expect(world.replay(lion.eventId)).toBe(true);
    advance(12100);
    expect(world.ledger.get(lion.eventId)).toMatchObject({playback:"completed",ackOnly:false});
    expect(world.ledger.outstanding).toBe(1);
  });
});

it("migrates embedded gift history and profiles without losing missed items", () => {
  const dir = mkdtempSync(join(tmpdir(), "dragon-legacy-"));
  try {
    const old = setup();
    old.world.setSpotlightEnabled(false);
    const lion = old.gift("a", 6369);
    old.world.handleEvent(lion);
    old.world.setSpotlightEnabled(true);
    old.world.handleEvent(old.gift("b"));
    const state = old.world.saveState();
    const history = old.world.history.map(({playback, ...record}) => record);
    const db = new DatabaseSync(join(dir, "live.db"));
    db.exec("CREATE TABLE state(id INTEGER PRIMARY KEY, value TEXT NOT NULL)");
    db.prepare("INSERT INTO state VALUES(1,?)").run(JSON.stringify({...state, history, cooldowns:undefined}));
    db.close();

    for (let i=0; i<2; i++) {
      const {world} = setup();
      const store = new LiveStore(world,dir);
      expect(world.getSnapshot().stats.totalProfiles).toBe(2);
      expect(world.history[0].playback).toBe("queued");
      expect(world.ledger.get(lion.eventId)?.playback).toBe("missed");
      expect(world.ledger.outstanding).toBe(1);
      store.close();
    }
  } finally {rmSync(dir,{recursive:true,force:true});}
});

it("preserves eggs off screen and displays the spotlight player with 1000 profiles", () => {
  const {world,chat,advance,gift}=setup();
  chat("tiktok:egg");
  advance(1000);
  for (let i=0;i<40;i++) chat("new"+i);
  expect(world.getSnapshot(true).dragons.some(d=>d.playerId==="tiktok:egg")).toBe(false);
  world.seedDemoDragons(1000);
  advance(11000);
  expect(world.getSnapshot().dragons.find(d=>d.playerId==="tiktok:egg")?.eggHatchProgress).toBe(1);
  world.handleEvent(gift("egg",6369));
  advance(100);
  const screen=world.getSnapshot(true);
  expect(screen.dragons).toHaveLength(40);
  expect(screen.dragons[0].playerId).toBe("tiktok:egg");
  expect(screen.stats.totalProfiles).toBe(1041);
});

it("shares a garden with chat, freezes personal time and prevents replay rewards",()=>{
  const {world,chat,gift,advance}=setup();
  chat("guest","TRỒNG");
  chat("guest","HOA");
  const rose=gift("a",5655,3);
  world.handleEvent(rose);
  world.handleEvent(gift("a",5487));
  advance(100);
  const snap=world.getSnapshot();
  expect(snap.garden.flowers).toBe(4);
  expect(snap.dragons).toHaveLength(1);
  expect(snap.dragons[0].flowerUntil).toBe(snap.now + 59950);
  expect(snap.personalGifts).toHaveLength(1);
  world.setPaused(true);
  advance(5000);
  world.setPaused(false);
  expect(world.getSnapshot().personalGifts[0].request.giftKey).toBe("rose");
  advance(4000);
  expect(world.getSnapshot().personalGifts[0]).toMatchObject({variant:1,request:{giftKey:"finger_heart"}});
  advance(5000);
  expect(world.replay(rose.eventId)).toBe(true);
  advance(100);
  expect(world.getSnapshot().garden.flowers).toBe(4);
  expect(world.getSnapshot().dragons[0].flowerUntil).toBe(snap.now + 59950);
});

it("finishes a burst of 100 Roses within 51 seconds while keeping every receipt",()=>{
  const {world,gift,advance}=setup();
  for(let i=0;i<100;i++) world.handleEvent(gift("crowd"+i));
  advance(50);
  expect(world.getSnapshot().personalGifts).toHaveLength(1);
  expect(world.getSnapshot().personalGifts[0].also).toHaveLength(4);
  advance(50950);
  expect(world.history.filter(r=>r.playback==="completed")).toHaveLength(100);
  expect(world.getSnapshot().garden.flowers).toBe(100);
  expect(world.overflow).toBe(0);
});

it("cycles through all eight rose poses independently of other gifts",()=>{
  const {world,gift,advance}=setup();
  for(let i=0;i<9;i++){
    world.handleEvent(gift("one"));
    advance(50);
    expect(world.getSnapshot().personalGifts[0].variant).toBe(i%8);
    advance(4000);
    world.handleEvent(gift("one",5487));
    advance(5100);
  }
});

it("remembers both free and gifted flowers on recall across saves",()=>{
  const {world,gift,chat,advance}=setup();
  world.handleEvent(gift("a",5655,2));
  chat("tiktok:a","TRỒNG");
  advance(4200);
  const next=setup();
  next.world.restoreState(world.saveState());
  next.chat("tiktok:a");
  expect(next.world.getSnapshot().feedbacks.some(f=>f.text.includes("3 hoa"))).toBe(true);
});

it("never runs a personal scene together with a stage spotlight, and alternates turns", () => {
  const {world,gift,advance}=setup();
  world.handleEvent(gift("big",6369)); advance(50);
  world.handleEvent(gift("small")); world.handleEvent(gift("big2",6369));
  for (let i=0;i<600;i++) {
    advance(50);
    const s=world.getSnapshot();
    expect(s.personalGifts.length + (s.activeSpotlight ? 1 : 0)).toBeLessThanOrEqual(1);
  }
  const order=world.history.filter(r=>r.playback==="completed");
  expect(order).toHaveLength(3);
});

it("requeues extra scenes from an older save without losing them", () => {
  const first=setup();
  first.world.handleEvent(first.gift("a")); first.world.handleEvent(first.gift("b")); first.advance(50);
  const saved=structuredClone(first.world.saveState());
  const extra=saved.personalQueue!.shift()!;
  saved.personalGifts!.push({request:extra,variant:0,startedAt:saved.personalGifts![0].startedAt,endsAt:saved.personalGifts![0].endsAt});
  const next=setup(); next.world.restoreState(saved);
  expect(next.world.getSnapshot().personalGifts).toHaveLength(1);
  expect(next.world.getSnapshot().personalQueue.map(r=>r.eventId)).toEqual([extra.eventId]);
});
