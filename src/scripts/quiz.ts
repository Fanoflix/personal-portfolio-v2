import { type OptionKey, QUESTIONS } from "@/content/quiz";

import { $, $$, isCalm } from "./dom";

const quiz = $(".quiz");
const question = $(".question", quiz);
const options = $$("[data-option]", quiz);
const topics = $$("[data-topic]", quiz);
const previous = $<HTMLButtonElement>(".previous", quiz);
const next = $<HTMLButtonElement>(".next", quiz);
const explanation = $(".explanation", quiz);

const LAST = QUESTIONS.length - 1;

let step = 0;

const keyOf = (option: HTMLElement) => option.dataset.option as OptionKey;

function setText(element: HTMLElement, text: string) {
  const parts = text.split("`").map((part, index) => {
    if (index % 2 === 0) {
      return part;
    }
    const code = document.createElement("code");
    code.textContent = part;
    return code;
  });
  element.replaceChildren(...parts);
}

const fadeIn = (element: HTMLElement) =>
  isCalm ||
  element.animate([{ opacity: 0 }, { opacity: 1 }], {
    duration: 150,
    easing: "ease-out",
  });

function clearAnswer() {
  options.forEach((option) => {
    option.classList.remove("is-right", "is-wrong");
    option.setAttribute("aria-pressed", "false");
  });
  explanation.hidden = true;
}

function showQuestion(index: number) {
  step = index;
  const current = QUESTIONS[step];
  clearAnswer();
  $(".progress", quiz).textContent =
    `Question ${step + 1} of ${QUESTIONS.length}`;
  setText($("h2", quiz), current.question);
  options.forEach((option) =>
    setText($("span", option), current[`option${keyOf(option)}`]),
  );
  topics.forEach((topic) => {
    const isCurrent = topic.dataset.topic === current.topic;
    topic.setAttribute("aria-pressed", `${isCurrent}`);
    if (isCurrent) {
      topic.scrollIntoView({ block: "nearest", inline: "nearest" });
    }
  });
  previous.disabled = step === 0;
  next.disabled = true;
  next.textContent = step === LAST ? "Finish" : "Next";
  fadeIn(question);
}

function answer(option: HTMLElement) {
  const { correctOption, explanation: reason } = QUESTIONS[step];
  const isRight = keyOf(option) === correctOption;
  clearAnswer();
  option.classList.add(isRight ? "is-right" : "is-wrong");
  option.setAttribute("aria-pressed", "true");
  explanation.classList.toggle("is-right", isRight);
  explanation.hidden = false;
  setText($("p", explanation), reason);
  fadeIn(explanation);
  next.disabled = step === LAST;
}

options.forEach((option) =>
  option.addEventListener("click", () => answer(option)),
);
topics.forEach((topic) =>
  topic.addEventListener("click", () =>
    showQuestion(
      QUESTIONS.findIndex(({ topic: name }) => name === topic.dataset.topic),
    ),
  ),
);
previous.addEventListener("click", () => showQuestion(step - 1));
next.addEventListener("click", () => showQuestion(step + 1));

showQuestion(0);
