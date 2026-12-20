import React from "react";
import {
  AbsoluteFill,
  CanvasImage,
  Composition,
  Easing,
  Sequence,
  Track,
  interpolate,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { Audio } from "@remotion/media";
const gold = "#ffcc32",
  navy = "#191d2a",
  soft = "#f6f7fa";
const useTime = () => useCurrentFrame() / useVideoConfig().fps;
const ramp = (t: number, a: number, b: number) =>
  interpolate(t, [a, b], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.35, 0, 0.24, 1),
  });
type Path = [number, number, number][];
const pos = (t: number, p: Path) => {
  const i = p.findIndex((v) => v[0] > t);
  if (i === -1) return p[p.length - 1].slice(1);
  if (i === 0) return p[0].slice(1);
  const [a, x, y] = p[i - 1],
    [b, x1, y1] = p[i];
  return [x + (x1 - x) * ramp(t, a, b), y + (y1 - y) * ramp(t, a, b)];
};
const Brand: React.FC<{ size?: number }> = ({ size = 52 }) => (
  <div
    style={{
      display: "flex",
      alignItems: "center",
      gap: size * 0.29,
      fontSize: size,
      fontWeight: 800,
      letterSpacing: -0.055 * size,
      color: "white",
    }}
  >
    <svg width={size * 1.42} height={size * 1.42} viewBox="0 0 40 40">
      <rect width="40" height="40" rx="12" fill={gold} />
      <path d="M9 18.5 20 9l11 9.5V29a2 2 0 0 1-2 2H11a2 2 0 0 1-2-2Z" fill="#21242b" />
      <path
        d="M15.2 21.3a4.8 4.8 0 1 1 9.6 0c0 2.4-3 5.4-4.8 7.1-1.8-1.7-4.8-4.7-4.8-7.1Z"
        fill={gold}
      />
      <circle cx="20" cy="21" r="2" fill="#21242b" />
    </svg>
    OnHome
  </div>
);
const Pointer: React.FC<{ x: number; y: number; clicks: number[] }> = ({ x, y, clicks }) => {
  const t = useTime(),
    d = clicks.reduce((n, k) => Math.min(n, Math.abs(t - k)), 10);
  const pulse = clicks.find((k) => t - k >= -0.1 && t - k < 0.43);
  const f = pulse == null ? 1 : Math.max(0, (t - pulse + 0.1) / 0.53);
  return (
    <div style={{ position: "absolute", left: x, top: y, zIndex: 10, opacity: ramp(t, 0, 0.32) }}>
      <div
        style={{
          position: "absolute",
          left: -18,
          top: -18,
          width: 36,
          height: 36,
          borderRadius: "100%",
          boxSizing: "border-box",
          boxShadow: "0 0 0 2px #1c2148",
          border: "3px solid " + gold,
          background: "#ffcc3244",
          opacity: 1 - f,
          scale: 1 + f * 2.7,
        }}
      />
      <svg
        width="50"
        height="62"
        viewBox="0 0 50 62"
        style={{
          position: "absolute",
          left: -6,
          top: -5,
          scale: 1 - 0.22 * (1 - ramp(d, 0, 0.18)),
          filter: "drop-shadow(0 3px 4px #18192560)",
        }}
      >
        <path
          d="M5 4 43 34 27 35 36 51 27 56 18 39 7 51Z"
          fill={navy}
          stroke="#fff"
          strokeWidth="3.5"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
};
const Plate: React.FC<{ n: number }> = ({ n }) => (
  <CanvasImage
    width={2560}
    height={1920}
    src={staticFile("element-" + String(n).padStart(2, "0") + ".png")}
    style={{ width: 1280, height: 960, display: "block" }}
  />
);
type Crop = [number, number, number, number];
const Window: React.FC<{
  n: number;
  box: Crop;
  cx: number;
  cy: number;
  scale: number;
  pointer?: Path;
  clicks?: number[];
  round?: number;
  animate?: boolean;
}> = ({ n, box, cx, cy, scale, pointer, clicks = [], round = 23, animate = true }) => {
  const t = useTime(),
    [x, y, w, h] = box;
  const s = scale * (animate ? 1 - 0.028 * (1 - ramp(t, 0, 0.55)) : 1);
  const left = cx - (w * s) / 2,
    top = cy - (h * s) / 2 + (animate ? 36 * (1 - ramp(t, 0, 0.54)) : 0);
  const pt = pointer && pos(t, pointer);
  return (
    <>
      <div
        style={{
          position: "absolute",
          left,
          top,
          width: w * s,
          height: h * s,
          borderRadius: round * s,
          overflow: "hidden",
          boxShadow: "0 36px 80px #080c202c,0 6px 12px #080c201a",
        }}
      >
        <div
          style={{
            width: 1280,
            height: 960,
            position: "absolute",
            scale: s,
            transformOrigin: "top left",
            left: -x * s,
            top: -y * s,
          }}
        >
          <Plate n={n} />
        </div>
      </div>
      {pt && <Pointer x={left + (pt[0] - x) * s} y={top + (pt[1] - y) * s} clicks={clicks} />}
    </>
  );
};
const Canvas: React.FC<{ mint?: boolean }> = ({ mint }) => {
  const t = useTime();
  return (
    <AbsoluteFill style={{ background: navy }}>
      <div
        style={{
          position: "absolute",
          left: 1000,
          top: -350,
          width: 1610,
          height: 1760,
          borderRadius: "50%",
          background: mint ? "#b8e4d7" : gold,
          translate: 28 * (1 - ramp(t, 0, 1.3)) + "px 0",
        }}
      />
      <svg width="1920" height="1080" style={{ position: "absolute", left: 0, top: 0 }}>
        <path
          d="M-50 919H368Q445 919 445 995V1020Q445 1070 519 1070H775Q870 1070 901 977L959 833Q1008 714 1139 714H1850"
          stroke="#42485b"
          strokeWidth="4"
          strokeDasharray="9 16"
          strokeDashoffset={-12 * t}
          fill="none"
        />
        <circle cx="215" cy="919" r="12" fill={navy} stroke={gold} strokeWidth="5" />
        <path
          d="M1465 -60V200Q1465 270 1540 270H1737Q1837 270 1837 370V739Q1837 847 1750 847H1690Q1575 847 1575 948V1200"
          fill="none"
          stroke="#202234"
          opacity=".14"
          strokeWidth="5"
          strokeDasharray="12 15"
        />
      </svg>
    </AbsoluteFill>
  );
};
const Copy: React.FC<{
  eyebrow: string;
  head: string;
  accent: string;
  body: string;
  size?: number;
}> = ({ eyebrow, head, accent, body, size = 79 }) => {
  const t = useTime(),
    appear = eyebrow.startsWith("Для") ? 1 : 0.42 + 0.58 * ramp(t, 0, 0.42);
  return (
    <div style={{ position: "absolute", top: 0, left: 104, width: 857, height: 900 }}>
      <div style={{ position: "absolute", top: 81 }}>
        <Brand size={44} />
      </div>
      <div
        style={{
          position: "absolute",
          top: 253,
          opacity: appear,
          translate: "0 " + 27 * (1 - appear) + "px",
        }}
      >
        <div
          style={{
            fontWeight: 750,
            letterSpacing: 2.5,
            textTransform: "uppercase",
            fontSize: 26,
            color: "#bdc4d5",
          }}
        >
          {eyebrow}
        </div>
        <div
          style={{
            fontWeight: 800,
            fontSize: size,
            letterSpacing: -3.3,
            lineHeight: 1.13,
            marginTop: 36,
            color: "white",
            whiteSpace: "pre-line",
          }}
        >
          {head}
          <div style={{ color: gold }}>{accent}</div>
        </div>
        <div
          style={{
            fontSize: 42,
            lineHeight: 1.36,
            color: "#e5e8f0",
            fontWeight: 530,
            letterSpacing: -1.1,
            marginTop: 37,
            whiteSpace: "pre-line",
            opacity: ramp(t, 0.18, 0.57),
          }}
        >
          {body}
        </div>
      </div>
    </div>
  );
};
const Desktop: React.FC<{
  n: number;
  x: number;
  y: number;
  z: number;
  pointer?: Path;
  clicks?: number[];
  tag: string;
  line: string;
  highlight?: Crop;
}> = ({ n, x, y, z, pointer, clicks = [], tag, line, highlight }) => {
  const t = useTime(),
    pt = pointer && pos(t, pointer),
    left = 960 - x * z,
    top = 458 - y * z;
  return (
    <AbsoluteFill style={{ background: soft }}>
      <div
        style={{
          position: "absolute",
          left,
          top,
          width: 1280,
          height: 960,
          scale: z,
          transformOrigin: "0 0",
        }}
      >
        <Plate n={n} />
        {highlight && (
          <div
            style={{
              position: "absolute",
              left: highlight[0],
              top: highlight[1],
              width: highlight[2],
              height: highlight[3],
              boxSizing: "border-box",
              border: "3px solid #6c63ea",
              borderRadius: 18,
              boxShadow: "0 0 0 5px #6860ea1f",
              opacity: ramp(t, 0.18, 0.54),
            }}
          />
        )}
      </div>
      {pt && <Pointer x={left + pt[0] * z} y={top + pt[1] * z} clicks={clicks} />}
      <div
        style={{
          position: "absolute",
          left: 0,
          bottom: 0,
          width: "100%",
          height: 162,
          background: navy,
          display: "flex",
          alignItems: "center",
          padding: "0 93px",
          boxSizing: "border-box",
          gap: 39,
        }}
      >
        <div
          style={{
            color: gold,
            fontSize: 30,
            fontWeight: 800,
            letterSpacing: 0.5,
            whiteSpace: "nowrap",
          }}
        >
          {tag}
        </div>
        <div style={{ width: 2, height: 54, background: "#515565" }} />
        <div
          style={{
            color: "white",
            fontWeight: 690,
            fontSize: 43,
            letterSpacing: -1.2,
            lineHeight: 1.22,
          }}
        >
          {line}
        </div>
      </div>
    </AbsoluteFill>
  );
};
const Hook = () => {
  const t = useTime();
  return (
    <AbsoluteFill>
      <Canvas />
      <Copy
        eyebrow="Для выездных мастеров"
        head={"Два часа между\nвыездами."}
        accent="Успею ещё один?"
        body={"Новый заказ займёт час.\nА сколько уйдёт на дорогу?"}
        size={80}
      />
      <Window
        n={0}
        box={[715, 198, 512, 532]}
        cx={1412}
        cy={530}
        scale={1.59 + 0.049 * ramp(t, 0, 4.5)}
        round={20}
      />
    </AbsoluteFill>
  );
};
const Schedule = () => {
  const t = useTime(),
    p = ramp(t, 2.85, 5.63);
  return (
    <Desktop
      n={0}
      x={640 + 243 * p}
      y={486 - 281 * p}
      z={1.5 + 0.96 * p}
      pointer={[
        [0, 737, 644],
        [1.55, 445, 602],
        [2.65, 443, 602],
        [4.4, 911, 305],
        [5.53, 1144, 141],
      ]}
      clicks={[6]}
      tag="01   /   ПЛАН ДНЯ"
      line="Проверим, поместится ли заказ между 12:00 и 14:00."
    />
  );
};
const Form = () => {
  const t = useTime();
  return (
    <AbsoluteFill>
      <Canvas />
      <Copy
        eyebrow="01   /   Новый выезд"
        head="Четыре поля"
        accent="для заказа"
        body={"Мастер указывает время,\nадрес, вид работы\nи её длительность."}
      />
      <Window
        n={t < 1.6 ? 1 : 2}
        box={[386, 218, 508, 523]}
        cx={1406}
        cy={534}
        scale={1.65}
        pointer={[
          [0, 583, 418],
          [1.34, 808, 317],
          [1.84, 809, 317],
          [3.3, 559, 488],
          [3.9, 567, 498],
          [5.57, 750, 690],
        ]}
        clicks={[1.6, 6]}
      />
    </AbsoluteFill>
  );
};
const Compare = () => {
  const t = useTime(),
    onBus = t >= 4.15 && t < 9.54;
  const focus = ramp(t, 0.21, 1.65);
  const k = 1.36 + 0.44 * focus;
  return (
    <AbsoluteFill>
      <Canvas />
      {onBus ? (
        <Copy
          eyebrow="02   /   Общественный транспорт"
          head="Не хватает"
          accent="8 минут"
          body={"На дорогу останется 25 минут,\nа нужно 33. Можно начать\nраньше, в 12:27."}
        />
      ) : t >= 9.54 ? (
        <Copy
          eyebrow="02   /   Решение мастера"
          head="Берём заказ"
          accent="на 12:35"
          body={"Выбираем автомобиль\nи добавляем выезд в план."}
        />
      ) : (
        <Copy
          eyebrow="02   /   Автомобиль"
          head="В запасе"
          accent="7 минут"
          body={"До заказа ехать 12 минут.\nПосле него — ещё 18.\nК 14:00 мастер успеет."}
        />
      )}
      <Window
        n={onBus ? 4 : 3}
        box={[386, 142 + 190 * focus, 508, 675 - 190 * focus]}
        round={22}
        cx={1406}
        cy={540}
        scale={k}
        pointer={[
          [0, 753, 748],
          [1.5, 787, 658],
          [2.65, 780, 653],
          [3.87, 808, 549],
          [5.41, 765, 684],
          [7.28, 735, 695],
          [9.2, 699, 547],
          [9.96, 699, 547],
          [11.65, 739, 767],
        ]}
        clicks={[4.15, 9.54, 12]}
      />
    </AbsoluteFill>
  );
};
const Added = () => {
  const t = useTime(),
    u = ramp(t, 2.2, 4.75);
  return (
    <Desktop
      n={5}
      x={622 - 195 * u}
      y={660 - 208 * u}
      z={1.56 + 0.8 * u}
      pointer={[
        [0, 581, 739],
        [1.45, 408, 693],
        [2.42, 407, 693],
        [4.9, 584, 487],
      ]}
      clicks={[6]}
      tag="03   /   СВЯЗЬ"
      line={
        t < 3
          ? "В плане четыре выезда. Время в пути обновилось."
          : "Отправим клиенту ссылку на визит в 10:30."
      }
    />
  );
};
const Link = () => (
  <AbsoluteFill>
    <Canvas mint />
    <Copy
      eyebrow="03   /   Ссылка клиенту"
      head="Одна ссылка"
      accent="на один визит"
      body={"Клиент видит только\nсвой заказ."}
    />
    <Window
      n={6}
      box={[414, 248, 452, 464]}
      cx={1417}
      cy={540}
      scale={1.75}
      pointer={[
        [0, 813, 507],
        [1.39, 786, 500],
        [2.65, 679, 605],
      ]}
      clicks={[3]}
    />
  </AbsoluteFill>
);
const Presence = () => {
  const t = useTime(),
    yes = t >= 3.65;
  return (
    <AbsoluteFill>
      <Canvas mint />
      {yes ? (
        <Copy
          eyebrow="03   /   Ответ клиента"
          head="Клиент"
          accent="будет дома"
          body={"Ответ уже виден\nв расписании мастера."}
        />
      ) : (
        <Copy
          eyebrow="03   /   Страница клиента"
          head="Вы будете"
          accent="на месте?"
          body={"Клиент проверяет время\nи адрес. Для ответа\nдостаточно одного нажатия."}
        />
      )}
      <Window
        n={yes ? 8 : 7}
        box={[416, 130, 448, yes ? 509 : 514]}
        cx={1400}
        cy={533}
        scale={1.72}
        pointer={[
          [0, 768, 439],
          [1.38, 753, 407],
          [3.27, 672, 535],
          [3.88, 672, 535],
          [4.9, 800, 575],
        ]}
        clicks={[3.65]}
      />
    </AbsoluteFill>
  );
};
const Master = () => {
  const t = useTime(),
    u = ramp(t, 1.68, 3.8);
  return (
    <Desktop
      n={t < 3.41 ? 9 : 10}
      x={448}
      y={453 - 142 * u}
      z={2.25}
      tag="04   /   ЗАДЕРЖКА"
      line={
        t < 2.23
          ? "Ответ клиента сразу виден в расписании."
          : "Работа затянулась. Предупредим следующего клиента."
      }
      pointer={[
        [0, 590, 567],
        [1.12, 310, 501],
        [1.85, 309, 502],
        [3.22, 353, 245],
        [3.8, 351, 245],
        [5.54, 416, 365],
      ]}
      clicks={[3.41, 6]}
    />
  );
};
const Delay = () => {
  const t = useTime();
  return (
    <AbsoluteFill>
      <Canvas />
      <Copy
        eyebrow="04   /   Задержка"
        head="Следующий"
        accent="клиент"
        body={"Укажем 15 минут.\nOnHome подготовит текст\nс новым временем."}
      />
      <Window
        n={11}
        box={[414, 171, 452, 617]}
        cx={1405}
        cy={537}
        scale={1.47 + 0.028 * ramp(t, 0, 5)}
        pointer={[
          [0, 758, 389],
          [1.55, 585, 480],
          [2.1, 585, 480],
          [3.4, 729, 575],
          [4.3, 729, 575],
          [5.61, 675, 741],
        ]}
        clicks={[2.06, 6]}
      />
    </AbsoluteFill>
  );
};
const Message = () => (
  <AbsoluteFill>
    <Canvas />
    <Copy
      eyebrow="04   /   Сообщение"
      head="Предложим"
      accent="10:45"
      body={"Мастеру остаётся передать\nтекст со ссылкой."}
    />
    <Window
      n={12}
      box={[414, 237, 452, 486]}
      cx={1405}
      cy={538}
      scale={1.75}
      pointer={[
        [0, 710, 487],
        [0.9, 721, 437],
        [2.68, 714, 671],
      ]}
      clicks={[2.92]}
    />
  </AbsoluteFill>
);
const Pending = () => (
  <Desktop
    n={13}
    x={427}
    y={462}
    z={2.56}
    highlight={[336, 469, 197, 35]}
    tag="05   /   СОГЛАСОВАНИЕ"
    line="Пока клиент решает, визит остаётся на 10:30."
  />
);
const Approve = () => {
  const t = useTime(),
    done = t >= 4;
  return (
    <AbsoluteFill>
      <Canvas mint />
      {done ? (
        <Copy
          eyebrow="05   /   Ответ клиента"
          head="Перенос"
          accent="согласован"
          body={"Теперь мастер приедет\nв 10:45."}
        />
      ) : (
        <Copy
          eyebrow="05   /   Страница клиента"
          head="Выбор"
          accent="за клиентом"
          body={"Можно принять перенос\nили оставить прежнее время."}
        />
      )}
      <Window
        n={done ? 15 : 14}
        box={[416, 130, 448, done ? 560 : 651]}
        cx={1409}
        cy={541}
        scale={done ? 1.58 : 1.415}
        pointer={[
          [0, 800, 489],
          [1.88, 774, 722],
          [2.48, 773, 722],
          [3.69, 693, 672],
          [4.1, 693, 672],
          [4.9, 790, 617],
        ]}
        clicks={[4]}
      />
    </AbsoluteFill>
  );
};
const Finish = () => {
  const t = useTime(),
    u = ramp(t, 1.67, 4.71);
  return (
    <Desktop
      n={16}
      x={423 + 217 * u}
      y={479 + 175 * u}
      z={2.52 - 1.02 * u}
      highlight={[336, 468, 178, 35]}
      tag="05   /   ИТОГ"
      line={
        t < 2.52
          ? "Сдвинулся только визит на Красном проспекте."
          : "Заказы на 12:35 и 14:00 остались на месте."
      }
    />
  );
};
const Outro = () => {
  const t = useTime();
  return (
    <AbsoluteFill style={{ background: navy, alignItems: "center", justifyContent: "center" }}>
      <div style={{ scale: 0.88 + 0.12 * ramp(t, 0, 0.54), translate: "0 -52px" }}>
        <Brand size={119} />
      </div>
      <div
        style={{
          fontWeight: 680,
          color: "white",
          fontSize: 47,
          letterSpacing: -1.6,
          opacity: ramp(t, 0.05, 0.54),
        }}
      >
        Планируйте дорогу. Согласовывайте время.
      </div>
      <div
        style={{ position: "absolute", bottom: 136, color: gold, fontSize: 32, fontWeight: 700 }}
      >
        github.com/romanbrenner/OnHome
      </div>
    </AbsoluteFill>
  );
};
const Line = () => {
  const frame = useCurrentFrame(),
    { durationInFrames } = useVideoConfig();
  return (
    <div
      style={{
        position: "absolute",
        bottom: 0,
        height: 7,
        width: (100 * (frame + 1)) / durationInFrames + "%",
        background: gold,
      }}
    />
  );
};
const Demo = () => {
  const { fps } = useVideoConfig();
  return (
    <AbsoluteFill
      style={{
        background: navy,
        fontFamily: "Manrope, sans-serif",
        fontVariantNumeric: "tabular-nums",
      }}
    >
      <style>{`@font-face{font-family:Manrope;src:url("${staticFile("cyrillic.woff2")}") format("woff2");font-weight:200 800;unicode-range:U+0400-052F,U+2116}
 @font-face{font-family:Manrope;src:url("${staticFile("latin.woff2")}") format("woff2");font-weight:200 800;unicode-range:U+0000-024F,U+2000-206F,U+20AC,U+2122,U+2212}`}</style>
      <Track name="История одного дня">
        <Sequence name="Два часа" from={0} durationInFrames={4.5 * fps}>
          <Hook />
        </Sequence>
        <Sequence name="График" from={4.5 * fps} durationInFrames={6 * fps}>
          <Schedule />
        </Sequence>
        <Sequence name="Ввод заказа" from={10.5 * fps} durationInFrames={6 * fps}>
          <Form />
        </Sequence>
        <Sequence name="Сравнение" from={16.5 * fps} durationInFrames={12 * fps}>
          <Compare />
        </Sequence>
        <Sequence name="Дополнительный заказ" from={28.5 * fps} durationInFrames={6 * fps}>
          <Added />
        </Sequence>
        <Sequence name="Ссылка на визит" from={34.5 * fps} durationInFrames={3 * fps}>
          <Link />
        </Sequence>
        <Sequence name="Буду на месте" from={37.5 * fps} durationInFrames={7 * fps}>
          <Presence />
        </Sequence>
        <Sequence name="Карточка мастера" from={44.5 * fps} durationInFrames={6 * fps}>
          <Master />
        </Sequence>
        <Sequence name="Задержка" from={50.5 * fps} durationInFrames={6 * fps}>
          <Delay />
        </Sequence>
        <Sequence name="Сообщение" from={56.5 * fps} durationInFrames={3 * fps}>
          <Message />
        </Sequence>
        <Sequence name="Ждём ответ" from={59.5 * fps} durationInFrames={3 * fps}>
          <Pending />
        </Sequence>
        <Sequence name="Согласование" from={62.5 * fps} durationInFrames={7 * fps}>
          <Approve />
        </Sequence>
        <Sequence name="Расписание после переноса" from={69.5 * fps} durationInFrames={6 * fps}>
          <Finish />
        </Sequence>
        <Sequence name="OnHome" from={75.5 * fps} durationInFrames={3.5 * fps}>
          <Outro />
        </Sequence>
      </Track>
      <Line />
      <Audio src={staticFile("day.wav")} />
    </AbsoluteFill>
  );
};
export const MyComposition = () => (
  <Composition
    id="OnHome"
    width={1920}
    height={1080}
    fps={24}
    durationInFrames={1896}
    component={Demo}
  />
);
