// ==UserScript==
// @name         YouTube: скорость через Ctrl + колесико
// @namespace    local
// @version      1.6
// @description  Меняет скорость видео и показывает её в плеере
// @match        https://www.youtube.com/*
// @match        https://www.youtube-nocookie.com/*
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_addValueChangeListener
// @run-at       document-idle
// ==/UserScript==

(() => {
  "use strict";

  const step = 0.1;
  const min = 0.1;
  const max = 16;
  const regularSpeedKey = "regularPlaybackSpeed";
  const shortsSpeedKey = "shortsPlaybackSpeed";
  // До версии 1.6 у обоих форматов была общая настройка.
  const previousSpeed = GM_getValue("playbackSpeed");
  let hideTimer;

  // Положение плашки относительно плеера:
  const positionTop = "15%";
  const positionLeft = "50%";

  function isShorts() {
    return location.pathname.startsWith("/shorts/");
  }

  function currentSpeedKey() {
    return isShorts() ? shortsSpeedKey : regularSpeedKey;
  }

  function findVideo() {
    if (!isShorts()) {
      return document.querySelector("#movie_player video");
    }

    const activeVideo = document.querySelector("ytd-reel-video-renderer[is-active] video");
    if (activeVideo) return activeVideo;

    // Если метки активности нет, выбираем ролик с наибольшей видимой площадью.
    let visibleVideo = null;
    let largestArea = 0;
    for (const video of document.querySelectorAll("ytd-shorts video")) {
      const rect = video.getBoundingClientRect();
      const width = Math.max(0, Math.min(rect.right, innerWidth) - Math.max(rect.left, 0));
      const height = Math.max(0, Math.min(rect.bottom, innerHeight) - Math.max(rect.top, 0));
      if (width * height > largestArea) {
        largestArea = width * height;
        visibleVideo = video;
      }
    }
    return visibleVideo;
  }

  function showSpeed(rate, player) {
    let badge = document.getElementById("tm-youtube-speed-badge");

    if (!badge) {
      badge = document.createElement("div");
      badge.id = "tm-youtube-speed-badge";

      Object.assign(badge.style, {
        position: "absolute",
        zIndex: "999999",
        transform: "translateX(-50%)",
        padding: "10px 16px",
        borderRadius: "8px",
        background: "rgba(0, 0, 0, 0.8)",
        color: "#fff",
        font: "bold 18px/1.2 sans-serif",
        pointerEvents: "none",
        opacity: "0",
        transition: "opacity 150ms ease"
      });
    }

    if (badge.parentElement !== player) {
      player.appendChild(badge);
    }

    badge.style.top = positionTop;
    badge.style.left = positionLeft;
    badge.textContent = `${rate.toFixed(1)}×`;
    badge.style.opacity = "1";

    clearTimeout(hideTimer);
    hideTimer = setTimeout(() => {
      badge.style.opacity = "0";
    }, 1200);
  }

  function restoreSpeed(event) {
    const rate = GM_getValue(currentSpeedKey(), previousSpeed);
    if (!Number.isFinite(rate) || rate < min || rate > max) return;

    const video = findVideo();
    if (!video || (event && event.target !== video)) return;
    if (video.playbackRate !== rate) video.playbackRate = rate;
  }

  for (const key of [regularSpeedKey, shortsSpeedKey]) {
    GM_addValueChangeListener(key, () => {
      if (key === currentSpeedKey()) restoreSpeed();
    });
  }
  document.addEventListener("loadedmetadata", restoreSpeed, true);
  document.addEventListener("playing", restoreSpeed, true);
  document.addEventListener("yt-navigate-finish", () => restoreSpeed());
  window.addEventListener("pageshow", () => restoreSpeed());
  restoreSpeed();

  document.addEventListener("wheel", (event) => {
    if (!event.ctrlKey || !event.deltaY) return;

    const video = findVideo();
    if (!video) return;

    event.preventDefault();
    if (isShorts()) event.stopPropagation();

    const direction = event.deltaY < 0 ? 1 : -1;
    video.playbackRate = Math.min(
      max,
      Math.max(min, Math.round((video.playbackRate + direction * step) * 10) / 10)
    );
    GM_setValue(currentSpeedKey(), video.playbackRate);

    const player = video.closest(".html5-video-player, #movie_player") || video.parentElement;
    showSpeed(video.playbackRate, player);
  }, { capture: true, passive: false });
})();
