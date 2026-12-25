import gifts from "../../../../config/gifts.json";
import type { GiftSpotlightRequest, WorldSnapshot } from "@dragonverse/shared";

const button = document.querySelector<HTMLButtonElement>("#sound-toggle")!;
const shower = document.getElementById("gift-shower")!;
const audio = new Audio();
const params = new URLSearchParams(location.search);
const preview = params.get("preview") === "1";
const silent = params.get("sound") === "0";
let enabled = !preview && !silent;
let blocked = false;
let current: string | undefined;
audio.volume = 0.55;

function updateButton() {
  button.hidden = silent || (!preview && !blocked);
  button.textContent = enabled && !blocked ? "Tắt âm thanh" : "Bật âm thanh";
}
updateButton();

function play(audioPlayer = audio) {
  const source = audioPlayer.src;
  audioPlayer.play().catch(error => {
    if (audioPlayer.src === source && error.name === "NotAllowedError") {
      blocked = true;
      updateButton();
    }
  });
}

button.onclick = () => {
  enabled = blocked || !enabled;
  blocked = false;
  updateButton();
  if (!enabled) { dragonSound(); syncPersonalSound(); return audio.pause(); }
  if (!current) audio.src = "/sounds/rose.mp3";
  play();
};

export function setVolume(value: number) {
  audio.volume = value;
  creature.volume = value * .55;
}

export function presentGift(request?: GiftSpotlightRequest, elapsed = 0) {
  audio.pause();
  current = undefined;
  shower.replaceChildren();
  const item = gifts.giftMappings.find(g => g.giftKey === request?.giftKey);
  if (!item) return;
  if (elapsed >= (item.videoUrl ? 7 : 2)) return item.presentation.hue;
  current = item.giftKey;
  audio.src = "/sounds/" + current + ".mp3";
  audio.currentTime = elapsed;
  if (enabled) play();
  for (let i = 0; i < 14; i++) {
    const icon = document.createElement("span");
    icon.textContent = item.presentation.icon;
    const offset = (i * 13) % 17;
    icon.style.left = (i % 2 ? 76 + offset : 2 + offset) + "%";
    icon.style.animationDelay = (i * (item.videoUrl ? 0.34 : 0.11) - elapsed) + "s";
    icon.style.setProperty("--spin", current === "doughnut" ? "540deg" : i % 2 ? "32deg" : "-32deg");
    shower.append(icon);
  }
  return item.presentation.hue;
}

// One foreground cue, even when five gifts arrive in the same frame.
let cue: { id: string; clip: HTMLAudioElement } | undefined;
const speak = params.get("voice") === "1" && "speechSynthesis" in window;
let lastThanks = -Infinity;

export function syncPersonalSound(snapshot?: WorldSnapshot) {
  const active = enabled && snapshot && !snapshot.isPaused ? snapshot.personalGifts : [];
  if (!snapshot || !active.length || !audio.volume) {
    cue?.clip.pause();
    cue = undefined;
    if (speak && lastThanks > -Infinity) speechSynthesis.cancel();
    return;
  }
  if (cue && active.some(g=>g.request.eventId===cue?.id)) {
    cue.clip.volume = audio.volume;
    if (!cue.clip.ended) return;
  }
  const newest = active[active.length-1];
  const {request, startedAt} = newest;
  const elapsed = (snapshot.now-startedAt)/1000;
  if (elapsed >= 2 || cue?.id === request.eventId) return;
  cue?.clip.pause();
  const clip = new Audio();
  clip.src = "/sounds/" + request.giftKey + ".mp3";
  clip.volume = audio.volume;
  clip.currentTime = elapsed;
  cue = {id:request.eventId,clip};
  play(clip);
  if (!speak || snapshot.now - lastThanks < 5000 || speechSynthesis.speaking) return;
  const voice = speechSynthesis.getVoices().find(v=>v.localService && /^vi\b/i.test(v.lang));
  if (!voice) return;
  const message = new SpeechSynthesisUtterance("Cảm ơn " + (active.length > 1 ? "các bạn" : request.senderDisplayName));
  message.voice = voice;
  message.volume = audio.volume;
  speechSynthesis.speak(message);
  lastThanks = snapshot.now;
}

const creature = new Audio();
export function dragonSound(action?: "chirp" | "crunch" | "sneeze" | "flap") {
  creature.pause();
  if (!action || !enabled || blocked || !audio.volume) return;
  creature.src = "/sounds/dragon-" + action + ".wav";
  creature.volume = audio.volume * .55;
  play(creature);
}
