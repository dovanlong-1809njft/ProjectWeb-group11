export const MEMORY_ROUND_SECONDS = 60;
export const MEMORY_TOTAL_PAIRS = 6;
const MISMATCH_DELAY_MS = 750;

export const MEMORY_CARD_CATALOG = [
  { pairId: "cow", name: "Bò Sữa", image: "assets/cards/cow-avatar.png" },
  { pairId: "dog", name: "Cún Corgi", image: "assets/cards/corgi-avatar.png" },
  { pairId: "cat", name: "Mèo Mướp", image: "assets/cards/cat-avatar.png" },
  { pairId: "pig", name: "Heo Con", image: "assets/cards/pig.jpg" },
  { pairId: "chicken", name: "Gà Con", image: "assets/cards/chicken.jpg" },
  { pairId: "rabbit", name: "Thỏ Con", image: "assets/cards/rabbit.jpg" },
];

function shuffleDeck(items) {
  const deck = [...items];
  for (let i = deck.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

export class FarmMemoryGame {
  constructor(gridContainer, { onHudUpdate, onGameOver } = {}) {
    this.gridContainer = gridContainer;
    this.onHudUpdate = onHudUpdate || (() => {});
    this.onGameOver = onGameOver || (() => {});

    this.isRunning = false;
    this.isLocked = false;
    this.firstCard = null;
    this.matchedPairs = 0;
    this.moves = 0;
    this.timeLeft = MEMORY_ROUND_SECONDS;
    this.endTimestamp = 0;
    this.timerId = null;
    this.mismatchTimerId = null;
  }

  open() {
    this.#clearTimers();
    this.isRunning = false;
    this.isLocked = false;
    this.firstCard = null;
    this.matchedPairs = 0;
    this.moves = 0;
    this.timeLeft = MEMORY_ROUND_SECONDS;
    this.#renderDeck();
    this.#emitHud();
  }

  startRound() {
    this.#clearTimers();
    this.isRunning = true;
    this.isLocked = false;
    this.firstCard = null;
    this.matchedPairs = 0;
    this.moves = 0;
    this.timeLeft = MEMORY_ROUND_SECONDS;
    this.endTimestamp = performance.now() + MEMORY_ROUND_SECONDS * 1000;

    this.#renderDeck();
    this.#emitHud();

    this.timerId = window.setInterval(() => this.#tickTimer(), 200);
    this.gridContainer.querySelector("button")?.focus({ preventScroll: true });
  }

  close() {
    this.#clearTimers();
    this.isRunning = false;
    this.isLocked = false;
    this.firstCard = null;
  }

  #clearTimers() {
    if (this.timerId !== null) {
      clearInterval(this.timerId);
      this.timerId = null;
    }
    if (this.mismatchTimerId !== null) {
      clearTimeout(this.mismatchTimerId);
      this.mismatchTimerId = null;
    }
  }

  #emitHud() {
    this.onHudUpdate({
      timeLeft: this.timeLeft,
      matchedPairs: this.matchedPairs,
      totalPairs: MEMORY_TOTAL_PAIRS,
      moves: this.moves,
    });
  }

  #tickTimer(now = performance.now()) {
    if (!this.isRunning) return;
    const remainingMs = Math.max(0, this.endTimestamp - now);
    const nextSeconds = Math.ceil(remainingMs / 1000);

    if (nextSeconds !== this.timeLeft) {
      this.timeLeft = nextSeconds;
      this.#emitHud();
    }

    if (remainingMs <= 0) {
      this.#finishRound(false, now);
    }
  }

  #renderDeck() {
    const cards = shuffleDeck([...MEMORY_CARD_CATALOG, ...MEMORY_CARD_CATALOG]);
    const fragment = document.createDocumentFragment();

    cards.forEach((card, index) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "memory-card";
      button.disabled = !this.isRunning;
      button.dataset.pair = card.pairId;
      button.dataset.name = card.name;
      button.dataset.index = String(index + 1);
      button.setAttribute("aria-pressed", "false");
      button.setAttribute("aria-label", `Thẻ số ${index + 1}, đang úp`);

      const inner = document.createElement("span");
      inner.className = "memory-card-inner";

      const back = document.createElement("span");
      back.className = "memory-card-face memory-card-back";
      back.setAttribute("aria-hidden", "true");
      back.innerHTML = `<span class="memory-back-badge"><img src="assets/minigames/catcher-wheat.png" alt="" draggable="false" /></span>`;

      const front = document.createElement("span");
      front.className = "memory-card-face memory-card-front";
      front.setAttribute("aria-hidden", "true");

      const img = document.createElement("img");
      img.className = "memory-card-image";
      img.src = card.image;
      img.alt = card.name;
      img.draggable = false;

      const label = document.createElement("span");
      label.className = "memory-card-label";
      label.textContent = card.name;

      front.append(img, label);
      inner.append(back, front);
      button.appendChild(inner);

      button.addEventListener("click", () => this.#handleCardClick(button));
      fragment.appendChild(button);
    });

    this.gridContainer.replaceChildren(fragment);
  }

  #handleCardClick(cardEl) {
    const now = performance.now();
    this.#tickTimer(now);
    if (!this.isRunning || this.isLocked) return;
    if (cardEl.classList.contains("is-flipped") || cardEl.classList.contains("is-matched")) return;

    this.#flipCard(cardEl, true);

    if (!this.firstCard) {
      this.firstCard = cardEl;
      return;
    }

    const first = this.firstCard;
    const second = cardEl;
    this.firstCard = null;
    this.moves += 1;
    this.isLocked = true;

    if (first.dataset.pair === second.dataset.pair) {
      first.classList.add("is-matched");
      second.classList.add("is-matched");
      first.disabled = true;
      second.disabled = true;
      first.setAttribute("aria-label", `${first.dataset.name}, đã ghép đúng`);
      second.setAttribute("aria-label", `${second.dataset.name}, đã ghép đúng`);

      this.matchedPairs += 1;
      this.isLocked = false;
      this.#emitHud();

      if (this.matchedPairs >= MEMORY_TOTAL_PAIRS) {
        this.#finishRound(true, now);
      } else if (document.activeElement === second || document.activeElement === document.body) {
        this.gridContainer.querySelector(".memory-card:not(:disabled)")?.focus({ preventScroll: true });
      }
      return;
    }

    this.#emitHud();
    first.classList.add("is-mismatch");
    second.classList.add("is-mismatch");

    this.mismatchTimerId = window.setTimeout(() => {
      this.mismatchTimerId = null;
      first.classList.remove("is-mismatch");
      second.classList.remove("is-mismatch");
      this.#flipCard(first, false);
      this.#flipCard(second, false);
      this.isLocked = false;
    }, MISMATCH_DELAY_MS);
  }

  #flipCard(cardEl, flipped) {
    cardEl.classList.toggle("is-flipped", flipped);
    cardEl.setAttribute("aria-pressed", String(flipped));
    cardEl.setAttribute(
      "aria-label",
      flipped ? `${cardEl.dataset.name}` : `Thẻ số ${cardEl.dataset.index}, đang úp`
    );
  }

  #finishRound(won, now) {
    this.#clearTimers();
    this.isRunning = false;
    this.isLocked = true;
    this.gridContainer.querySelectorAll("button").forEach((card) => { card.disabled = true; });

    const elapsedSeconds = won
      ? Math.min(MEMORY_ROUND_SECONDS, Math.max(1, Math.ceil((now - (this.endTimestamp - MEMORY_ROUND_SECONDS * 1000)) / 1000)))
      : MEMORY_ROUND_SECONDS;

    this.onGameOver({
      won,
      matchedPairs: this.matchedPairs,
      totalPairs: MEMORY_TOTAL_PAIRS,
      timeLeft: won ? this.timeLeft : 0,
      elapsedSeconds,
      moves: this.moves,
    });
  }
}
