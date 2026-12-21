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
    height={2120}
    src={staticFile("element-" + String(n).padStart(2, "0") + ".png")}
    style={{ width: 1280, height: 1060, display: "block" }}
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
          boxShadow:
            w === 390
              ? "0 0 0 10px #121524,0 0 0 13px #43475a,0 39px 78px #0e162a4a"
              : "0 36px 80px #080c202c,0 6px 12px #080c201a",
        }}
      >
        <div
          style={{
            width: 1280,
            height: 1060,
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
      {pt && w === 390 ? (
        <Touch x={left + pt[0] * s} y={top + pt[1] * s} clicks={clicks} />
      ) : (
        pt && <Pointer x={left + (pt[0] - x) * s} y={top + (pt[1] - y) * s} clicks={clicks} />
      )}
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
          height: 1060,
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

const Touch: React.FC<{ x: number; y: number; clicks: number[] }> = ({ x, y, clicks }) => {
  const t = useTime(),
    k = clicks.find((c) => Math.abs(t - c) < 0.46);
  if (k === undefined) return null;
  const d = t - k;
  return (
    <div
      style={{
        position: "absolute",
        left: x - 25,
        top: y - 25,
        width: 50,
        height: 50,
        borderRadius: 50,
        boxSizing: "border-box",
        border: "4px solid white",
        background: "#4039bd59",
        boxShadow: "0 0 0 3px #443cc9",
        opacity: ramp(d, -0.45, -0.12) * (1 - ramp(d, 0.01, 0.46)),
        scale: 1.16 - 0.46 * ramp(d, -0.34, 0) + 0.98 * ramp(d, 0, 0.43),
      }}
    />
  );
};
const Phone: React.FC<{ n: number; tap?: number; y?: number; animate?: boolean }> = ({
  n,
  tap,
  y = 0,
  animate = true,
}) => {
  const t = useTime();
  const zoom =
    n === 22
      ? ramp(t, 0.44, 1.9)
      : n === 14
        ? 0.92 * ramp(t, 0.55, 2.1)
        : [28, 15].includes(n)
          ? ramp(t, 0.28, 1.52) * (1 - ramp(t, 3.54, 5.12))
          : n === 24
            ? 0
            : [7, 8].includes(n)
              ? 0.54 * ramp(t, 0.6, 2.3) * (1 - ramp(t, 3.9, 5.46))
              : 1;
  const cy =
    539 +
    zoom *
      (n === 22
        ? 363
        : n === 14
          ? 0
          : [7, 8, 15, 28].includes(n)
            ? 70
            : 30 - 92 * ramp(t, 0, 0.98));
  return (
    <Window
      n={n}
      box={[0, 0, 390, 844]}
      round={35}
      cx={1435}
      cy={cy}
      scale={1.16 + 0.91 * zoom}
      animate={animate}
      pointer={tap === undefined ? undefined : [[0, 286, y]]}
      clicks={tap === undefined ? [] : [tap]}
    />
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
        body={"Заказ займёт час.\nХватит ли времени на дорогу?"}
        size={80}
      />
      <Window
        n={0}
        box={[714, 198, 514, 532]}
        cx={1412}
        cy={530}
        scale={1.58 + 0.048 * ramp(t, 0, 3.5)}
        round={20}
      />
    </AbsoluteFill>
  );
};
const Schedule = () => {
  const t = useTime(),
    p = ramp(t, 1.85, 4.12);
  return (
    <Desktop
      n={0}
      x={640 + 243 * p}
      y={470 - 265 * p}
      z={1.5 + 0.96 * p}
      pointer={[
        [0, 737, 644],
        [1.04, 445, 622],
        [1.85, 443, 622],
        [3.1, 911, 305],
        [4.15, 1144, 141],
      ]}
      clicks={[4.5]}
      tag="МАСТЕР"
      line="Между 12:00 и 14:00 есть окно. Проверим новый заказ."
    />
  );
};
const Form = () => {
  const t = useTime();
  const n = t < 0.95 ? 1 : t < 1.63 ? 17 : t < 2.45 ? 18 : t < 3.36 ? 19 : t < 4.3 ? 20 : 2;
  return (
    <AbsoluteFill>
      <Canvas />
      <Copy
        eyebrow="Мастер   /   Новый выезд"
        head="Заказ на 12:35"
        accent="на один час"
        body={"Вношу адрес и вид работы.\nНомер клиента можно добавить\nсразу или позже."}
        size={81}
      />
      <Window
        n={n}
        box={[386, 177, 508, 606]}
        cx={1406}
        cy={534}
        scale={1.52}
        pointer={[
          [0, 583, 418],
          [0.69, 496, 350],
          [1.48, 746, 350],
          [2.18, 563, 436],
          [3.1, 560, 521],
          [4, 546, 605],
          [4.65, 550, 604],
          [5.64, 751, 730],
        ]}
        clicks={[0.78, 1.5, 2.22, 3.12, 4.06, 6]}
      />
    </AbsoluteFill>
  );
};
const Compare = () => {
  const t = useTime(),
    onBus = t >= 3.3 && t < 7.1;
  const f = ramp(t, 0, 1.32);
  return (
    <AbsoluteFill>
      <Canvas />
      {onBus ? (
        <Copy
          eyebrow="Мастер   /   Общественный транспорт"
          head="Не хватает"
          accent="8 минут"
          body={"До следующего клиента ехать\n33 минуты. Начать придётся\nраньше, в 12:27."}
        />
      ) : t >= 7.1 ? (
        <Copy
          eyebrow="Мастер   /   Выбор маршрута"
          head="Еду на машине"
          accent="к 12:35"
          body={"Добавляю выезд в расписание."}
        />
      ) : (
        <Copy
          eyebrow="Мастер   /   Автомобиль"
          head="В запасе"
          accent="7 минут"
          body={"До заказа ехать 12 минут.\nПосле него ещё 18 минут.\nК 14:00 я успеваю."}
        />
      )}
      <Window
        n={onBus ? 4 : 3}
        box={[386, 101 + 280 * f, 508, 758 - 280 * f]}
        round={22}
        cx={1406}
        cy={540}
        scale={1.22 + 0.55 * f}
        pointer={[
          [0, 753, 805],
          [1.4, 789, 737],
          [2.1, 780, 747],
          [3.08, 805, 587],
          [4.9, 769, 740],
          [5.62, 772, 733],
          [6.88, 698, 586],
          [7.35, 698, 586],
          [8.65, 746, 809],
        ]}
        clicks={[3.3, 7.1, 9]}
      />
    </AbsoluteFill>
  );
};
const Added = () => {
  const t = useTime(),
    u = ramp(t, 1.35, 3.25);
  return (
    <Desktop
      n={5}
      x={615 - 170 * u}
      y={679 - 224 * u}
      z={1.58 + 0.72 * u}
      pointer={[
        [0, 581, 757],
        [1.04, 423, 646],
        [1.55, 403, 650],
        [3.53, 583, 494],
      ]}
      clicks={[4]}
      tag="МАСТЕР"
      line={
        t < 1.8
          ? "В расписании четыре выезда."
          : "Теперь свяжусь с клиентом, который ждёт меня в 10:30."
      }
    />
  );
};
const Send = () => {
  const t = useTime(),
    sent = t >= 3.2;
  return (
    <AbsoluteFill>
      <Canvas />
      <Copy
        eyebrow="Мастер   /   Связь с клиентом"
        head="Отправляю"
        accent="в один клик"
        body={"OnHome подставляет номер\nиз заявки и добавляет\nссылку на визит."}
      />
      <Window
        n={sent ? 21 : 6}
        box={sent ? [414, 311, 452, 338] : [414, 269, 452, 422]}
        cx={1410}
        cy={540}
        scale={1.79}
        pointer={
          sent
            ? undefined
            : [
                [0, 813, 507],
                [1.1, 737, 417],
                [2.83, 706, 602],
                [3.16, 706, 602],
              ]
        }
        clicks={[3.2]}
      />
    </AbsoluteFill>
  );
};
const Inbox = () => (
  <AbsoluteFill>
    <Canvas mint />
    <Copy
      eyebrow="Клиент   /   Входящие"
      head="Получаю"
      accent="приглашение"
      body={"Открываю свой визит\nпо ссылке из сообщения."}
    />
    <Phone n={22} tap={3.8} y={329} />
  </AbsoluteFill>
);
const Sides: React.FC<{ call?: boolean }> = ({ call = false }) => {
  const t = useTime(),
    confirmed = t >= 3.65;
  const wide = 1.53;
  return (
    <AbsoluteFill>
      <Canvas mint />
      <div style={{ position: "absolute", top: 67, left: 101 }}>
        <Brand size={40} />
      </div>
      <div
        style={{
          position: "absolute",
          left: 100,
          top: 199,
          color: "#b8e4d7",
          fontSize: 28,
          fontWeight: 800,
          letterSpacing: 2.5,
        }}
      >
        КЛИЕНТ
      </div>
      <div
        style={{
          position: "absolute",
          left: 98,
          top: 253,
          color: "white",
          fontSize: 55,
          fontWeight: 800,
          letterSpacing: -1.6,
          lineHeight: 1.16,
        }}
      >
        {call ? "Жду звонка мастера" : t < 3.15 ? "Вижу только свой визит" : "Подтверждаю визит"}
      </div>
      <div
        style={{
          position: "absolute",
          left: 100,
          top: 407,
          color: gold,
          fontSize: 28,
          fontWeight: 800,
          letterSpacing: 2.5,
        }}
      >
        МАСТЕР
      </div>
      <Window
        n={call ? 25 : confirmed ? 9 : 5}
        box={[178, 389, 502, call ? 288 : confirmed ? 207 : 136]}
        round={20}
        cx={100 + 251 * wide}
        cy={473 + (call ? 144 : confirmed ? 103.5 : 68) * wide}
        scale={wide}
        animate={false}
      />
      {!call && (
        <div
          style={{
            position: "absolute",
            left: 101,
            top: 835,
            fontSize: 36,
            fontWeight: 600,
            letterSpacing: -0.85,
            color: "#e5e8f0",
          }}
        >
          {confirmed ? "Ответ появился в расписании." : "Пока жду ответа клиента."}
        </div>
      )}
      <Phone
        n={call ? 24 : t >= 3.24 ? 8 : 7}
        tap={call ? undefined : 3.24}
        y={435}
        animate={!call}
      />
    </AbsoluteFill>
  );
};
const Master = () => {
  const t = useTime(),
    u = ramp(t, 0.55, 2.52);
  return (
    <Desktop
      n={t < 1.78 ? 9 : 10}
      x={451}
      y={455 - 139 * u}
      z={2.25}
      tag="МАСТЕР"
      line="Задерживаюсь на первом заказе. Предупрежу следующего клиента."
      pointer={[
        [0, 590, 567],
        [0.56, 311, 499],
        [1.54, 354, 235],
        [2.12, 351, 236],
        [3.58, 414, 367],
      ]}
      clicks={[1.78, 4]}
    />
  );
};
const Delay = () => {
  const t = useTime();
  return (
    <AbsoluteFill>
      <Canvas />
      <Copy
        eyebrow="Мастер   /   Задержка"
        head="Опаздываю"
        accent="на 15 минут"
        body={"Отправляю предложение\nначать в 10:45. Теперь жду\nрешения клиента."}
      />
      <Window
        n={11}
        box={[414, 152, 452, 656]}
        cx={1405}
        cy={537}
        scale={1.395 + 0.034 * ramp(t, 0, 5)}
        pointer={[
          [0, 758, 389],
          [1.25, 585, 458],
          [1.75, 585, 458],
          [2.75, 726, 576],
          [3.38, 730, 573],
          [4.57, 678, 758],
        ]}
        clicks={[1.52, 5]}
      />
    </AbsoluteFill>
  );
};
const Offer = () => (
  <AbsoluteFill>
    <Canvas mint />
    <Copy
      eyebrow="Клиент   /   Перенос"
      head="10:45 не подходит"
      accent="Прошу позвонить"
      size={72}
      body={"Нажимаю одну кнопку. Мастер\nувидит просьбу в заявке."}
    />
    <Phone n={14} tap={6.77} y={644} />
  </AbsoluteFill>
);
const Callback = () => {
  const t = useTime(),
    u = ramp(t, 0, 1.42);
  return (
    <Desktop
      n={t >= 2.51 && t < 4.31 ? 26 : 25}
      x={468 - 46 * u}
      y={531}
      z={2.09 + 0.37 * u}
      tag="МАСТЕР"
      line={
        t < 3.43
          ? "Клиент просит перезвонить. Копирую номер из заявки."
          : "Звоню клиенту. Договариваемся на 16:30."
      }
      highlight={t < 3.43 ? [470, 436, 194, 38] : [196, 616, 126, 46]}
      pointer={[
        [0, 324, 580],
        [0.63, 438, 576],
        [2.21, 643, 455],
        [2.75, 643, 455],
        [3.84, 256, 638],
        [4.34, 256, 638],
        [5.01, 253, 636],
        [6.21, 408, 640],
      ]}
      clicks={[2.51, 4.27, 6.5]}
    />
  );
};
const Again = () => {
  const t = useTime();
  return (
    <AbsoluteFill>
      <Canvas />
      <Copy
        eyebrow="Мастер   /   После звонка"
        head="Предлагаю"
        accent="16:30"
        body={"Выбираю новое время.\nОно появится на той же\nстранице визита."}
      />
      <Window
        n={t < 1.45 ? 29 : 27}
        box={t < 1.45 ? [414, 220, 452, 520] : [414, 177, 452, 606]}
        cx={1405}
        cy={536}
        scale={1.48}
        pointer={[
          [0, 770, 433],
          [0.97, 520, 472],
          [1.43, 521, 472],
          [1.59, 552, 427],
          [3.2, 732, 528],
          [5.1, 658, 730],
        ]}
        clicks={[1.08, 5.5]}
      />
    </AbsoluteFill>
  );
};
const Accept = () => {
  const t = useTime();
  return (
    <AbsoluteFill>
      <Canvas mint />
      {t < 3 ? (
        <Copy
          eyebrow="Клиент   /   После звонка"
          head="В 16:30"
          accent="буду дома"
          body={"Открываю прежнюю ссылку\nи подтверждаю новое время."}
        />
      ) : (
        <Copy
          eyebrow="Клиент   /   Визит согласован"
          head="Жду мастера"
          accent="с 16:30 до 18:00"
          body={"На странице уже видно,\nкогда начнётся и закончится\nремонт."}
        />
      )}
      <Phone n={t < 3 ? 28 : 15} tap={3} y={522} />
    </AbsoluteFill>
  );
};
const Finish = () => {
  const t = useTime(),
    p = ramp(t, 0.46, 3.54);
  return (
    <Desktop
      n={16}
      x={619 - 222 * p}
      y={674 + 159 * p}
      z={1.57 + 1.02 * p}
      tag="МАСТЕР"
      line="Перенос на 16:30 подтверждён. Выезды в 12:35 и 14:00 без изменений."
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
        <Sequence name="Между выездами" from={0 * fps} durationInFrames={3.5 * fps}>
          <Hook />
        </Sequence>
        <Sequence name="Расписание" from={3.5 * fps} durationInFrames={4.5 * fps}>
          <Schedule />
        </Sequence>
        <Sequence name="Новый заказ" from={8 * fps} durationInFrames={6 * fps}>
          <Form />
        </Sequence>
        <Sequence name="Дорога" from={14 * fps} durationInFrames={9 * fps}>
          <Compare />
        </Sequence>
        <Sequence name="Четыре выезда" from={23 * fps} durationInFrames={4 * fps}>
          <Added />
        </Sequence>
        <Sequence name="Отправить клиенту" from={27 * fps} durationInFrames={5.5 * fps}>
          <Send />
        </Sequence>
        <Sequence name="Входящие клиента" from={32.5 * fps} durationInFrames={4 * fps}>
          <Inbox />
        </Sequence>
        <Sequence name="Клиент и мастер" from={36.5 * fps} durationInFrames={6 * fps}>
          <Sides />
        </Sequence>
        <Sequence name="Задержка" from={42.5 * fps} durationInFrames={4 * fps}>
          <Master />
        </Sequence>
        <Sequence name="Предложение" from={46.5 * fps} durationInFrames={5 * fps}>
          <Delay />
        </Sequence>
        <Sequence name="Не подходит время" from={51.5 * fps} durationInFrames={7 * fps}>
          <Offer />
        </Sequence>
        <Sequence name="Просьба о звонке" from={58.5 * fps} durationInFrames={4 * fps}>
          <Sides call />
        </Sequence>
        <Sequence name="Скопировать номер" from={62.5 * fps} durationInFrames={6.5 * fps}>
          <Callback />
        </Sequence>
        <Sequence name="После звонка" from={69 * fps} durationInFrames={5.5 * fps}>
          <Again />
        </Sequence>
        <Sequence name="Согласие клиента" from={74.5 * fps} durationInFrames={5.5 * fps}>
          <Accept />
        </Sequence>
        <Sequence name="Изменения в плане" from={80 * fps} durationInFrames={4.5 * fps}>
          <Finish />
        </Sequence>
        <Sequence name="OnHome" from={84.5 * fps} durationInFrames={3.5 * fps}>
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
    durationInFrames={2112}
    component={Demo}
  />
);
