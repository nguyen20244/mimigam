import gifts from "../../../../config/gifts.json";
import type { GiftSpotlightRequest } from "@dragonverse/shared";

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

function play() {
  const source = audio.src;
  audio.play().catch(error => {
    if (audio.src === source && error.name === "NotAllowedError") {
      blocked = true;
      updateButton();
    }
  });
}

button.onclick = () => {
  enabled = blocked || !enabled;
  blocked = false;
  updateButton();
  if (!enabled) return audio.pause();
  if (!current) audio.src = "/sounds/rose.mp3";
  play();
};

export function setVolume(value: number) {
  audio.volume = value;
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
