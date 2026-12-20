import React, { useEffect, useRef } from 'react';
import {
  View,
  Text,
  Pressable,
  Platform,
  useWindowDimensions,
} from 'react-native';
import Svg, {
  G,
  Line,
  Ellipse,
  Rect,
  Circle,
  Path,
  Text as SvgText,
} from 'react-native-svg';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withDelay,
  withTiming,
  withSpring,
  withRepeat,
  withSequence,
  Easing,
} from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';

interface SplashAnimationProps {
  onFinish: () => void;
}

const BRAND_CHARS = [
  { char: 'P', isAccent: false },
  { char: 'a', isAccent: false },
  { char: 'a', isAccent: false },
  { char: 'n', isAccent: false },
  { char: 'i', isAccent: false },
  { char: ' ', isAccent: false },
  { char: 'P', isAccent: true },
  { char: 'o', isAccent: true },
  { char: 'i', isAccent: true },
  { char: 'n', isAccent: true },
  { char: 't', isAccent: true },
];

const DUST_SEEDS = [
  { endY: 244, maxR: 9.5 },
  { endY: 237, maxR: 11.2 },
  { endY: 248, maxR: 8.6 },
  { endY: 234, maxR: 11.8 },
  { endY: 242, maxR: 9.1 },
  { endY: 236, maxR: 10.6 },
  { endY: 246, maxR: 8.9 },
  { endY: 239, maxR: 11.0 },
];

const SPEED_LINES = ['M20 110H70', 'M0 150H55', 'M30 190H90'];

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const seg = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
const eIn1 = (u: number) => u * u;
const eOut1 = (u: number) => 1 - (1 - u) * (1 - u);
const eOut3 = (u: number) => 1 - Math.pow(1 - u, 3);
const lerp = (a: number, b: number, u: number) => a + (b - a) * u;
const f = (n: number) => n.toFixed(2);

function applyAttrs(
  ref: React.RefObject<any>,
  attrs: Record<string, string | number>
) {
  const node = ref.current;
  if (!node) return;
  if (Platform.OS === 'web' && typeof node.setAttribute === 'function') {
    for (const [key, val] of Object.entries(attrs)) {
      const svgAttr = key.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`);
      node.setAttribute(svgAttr, String(val));
    }
  } else if (typeof node.setNativeProps === 'function') {
    node.setNativeProps(attrs);
  }
}

function BrandLetter({
  char,
  isAccent,
  index,
}: {
  char: string;
  isAccent: boolean;
  index: number;
}) {
  const translateY = useSharedValue(64);
  const opacity = useSharedValue(0);

  useEffect(() => {
    const delayMs = 2200 + index * 55;
    opacity.value = withDelay(delayMs, withTiming(1, { duration: 180 }));
    translateY.value = withDelay(
      delayMs,
      withSpring(0, { damping: 10, stiffness: 150, mass: 0.85 })
    );
  }, []);

  const animStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: translateY.value }],
  }));

  if (char === ' ') {
    return <View style={{ width: 11 }} />;
  }

  return (
    <Animated.Text
      style={[
        {
          fontFamily: 'PlusJakartaSans_700Bold',
          fontWeight: '800',
          fontSize: 46,
          lineHeight: 54,
          letterSpacing: -0.5,
          color: isAccent ? '#17A2BF' : '#14234A',
        },
        animStyle,
      ]}
    >
      {char}
    </Animated.Text>
  );
}

export function SplashAnimation({ onFinish }: SplashAnimationProps) {
  const { width, height } = useWindowDimensions();
  const sceneWidth = Math.min(width * 0.86, 340);
  const sceneHeight = Math.min(height * 0.42, 360);

  const runnerRef = useRef<any>(null);
  const shadowRef = useRef<any>(null);
  const bodyRef = useRef<any>(null);
  const bottleRef = useRef<any>(null);
  const legFRef = useRef<any>(null);
  const shinFRef = useRef<any>(null);
  const legBRef = useRef<any>(null);
  const shinBRef = useRef<any>(null);
  const speedGroupRef = useRef<any>(null);
  const speedRefs = useRef<(any | null)[]>([]);
  const dashRefs = useRef<(any | null)[]>([]);
  const dustRefs = useRef<(any | null)[]>([]);

  const glowOpacity = useSharedValue(0);
  const glowScale = useSharedValue(0.6);
  const tagOpacity = useSharedValue(0);
  const tagY = useSharedValue(14);
  const ctaOpacity = useSharedValue(0);
  const ctaY = useSharedValue(18);
  const ctaScale = useSharedValue(0.92);

  useEffect(() => {
    glowOpacity.value = withTiming(1, {
      duration: 1600,
      easing: Easing.out(Easing.quad),
    });
    glowScale.value = withSequence(
      withTiming(1, { duration: 1600, easing: Easing.out(Easing.quad) }),
      withDelay(
        1900,
        withRepeat(
          withSequence(
            withTiming(1.12, {
              duration: 2400,
              easing: Easing.inOut(Easing.sin),
            }),
            withTiming(1, {
              duration: 2400,
              easing: Easing.inOut(Easing.sin),
            })
          ),
          -1,
          true
        )
      )
    );

    tagOpacity.value = withDelay(2900, withTiming(1, { duration: 550 }));
    tagY.value = withDelay(
      2900,
      withTiming(0, { duration: 550, easing: Easing.out(Easing.cubic) })
    );

    ctaOpacity.value = withDelay(3200, withTiming(1, { duration: 450 }));
    ctaY.value = withDelay(
      3200,
      withSpring(0, { damping: 11, stiffness: 140 })
    );
    ctaScale.value = withDelay(
      3200,
      withSpring(1, { damping: 10, stiffness: 150 })
    );

    let rafId = 0;
    let startTime: number | null = null;
    let lastTime: number | null = null;
    let stridePhase = 0;
    let dashOffset = 0;
    let landHapticFired = false;

    const tick = (now: number) => {
      if (startTime === null) startTime = now;
      if (lastTime === null) lastTime = now;

      const elapsed = (now - startTime) / 1000;
      const dt = Math.min(now - lastTime, 50) / 1000;
      lastTime = now;

      let speed = 15;
      if (elapsed < 0.6) {
        speed = lerp(0, 15, eIn1(seg(elapsed, 0, 0.6)));
      } else if (elapsed > 1.4 && elapsed < 3.0) {
        speed = lerp(15, 10, eOut1(seg(elapsed, 1.4, 3.0)));
      } else if (elapsed >= 3.0) {
        speed = 10;
      }

      stridePhase += dt * speed;
      dashOffset = (dashOffset + dt * speed * 34) % 60;

      const runnerX = lerp(-340, 0, eOut3(seg(elapsed, 0.1, 2.2)));
      let hopY = 0;
      if (elapsed >= 2.3 && elapsed <= 2.7) {
        if (!landHapticFired && Platform.OS !== 'web') {
          landHapticFired = true;
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(
            () => {}
          );
        }
        hopY = -4 * Math.sin(((elapsed - 2.3) / 0.4) * Math.PI);
      }

      const a = Math.sin(stridePhase) * 46;
      const b = Math.sin(stridePhase + Math.PI) * 46;
      const shinFAngle = 8 + 34 * (1 + Math.cos(stridePhase));
      const shinBAngle = 8 + 34 * (1 + Math.cos(stridePhase + Math.PI));
      const bob = -Math.abs(Math.sin(stridePhase)) * 7;
      const torsoTilt = Math.sin(stridePhase) * 1.2;
      const bottleRock = Math.sin(stridePhase * 2) * 1.5;
      const shadowScale = 1 + bob * 0.008;

      applyAttrs(runnerRef, {
        transform: `translate(${f(runnerX)} ${f(hopY)})`,
      });
      applyAttrs(shadowRef, {
        transform: `translate(${f(runnerX + 150)} 280) scale(${f(
          shadowScale
        )} 1)`,
      });
      applyAttrs(bodyRef, {
        transform: `translate(0 ${f(bob)}) rotate(${f(torsoTilt)} 150 172)`,
      });
      applyAttrs(bottleRef, {
        transform: `translate(66 28) rotate(${f(bottleRock)} 84 42)`,
      });
      applyAttrs(legFRef, { transform: `rotate(${f(-a)})` });
      applyAttrs(legBRef, { transform: `rotate(${f(-b)})` });
      applyAttrs(shinFRef, { transform: `rotate(${f(shinFAngle)})` });
      applyAttrs(shinBRef, { transform: `rotate(${f(shinBAngle)})` });

      for (let k = 0; k < 8; k++) {
        const dashNode = dashRefs.current[k];
        if (dashNode) {
          applyAttrs(
            { current: dashNode },
            { x: f(k * 60 - dashOffset - 60) }
          );
        }
      }

      const speedGroupOp =
        elapsed < 0.7
          ? lerp(0, 0.5, seg(elapsed, 0.3, 0.7))
          : lerp(0.5, 0, seg(elapsed, 2.0, 2.8));
      applyAttrs(speedGroupRef, { opacity: f(speedGroupOp) });

      SPEED_LINES.forEach((_, idx) => {
        const lineNode = speedRefs.current[idx];
        if (!lineNode) return;
        const cycle = ((elapsed + idx * 0.15) % 0.6) / 0.6;
        const lx = lerp(40, -60, cycle);
        const lop = cycle < 0.25 ? cycle / 0.25 : 1 - (cycle - 0.25) / 0.75;
        applyAttrs(
          { current: lineNode },
          {
            transform: `translate(${f(lx)} 0)`,
            opacity: f(lop * 0.9),
          }
        );
      });

      DUST_SEEDS.forEach((seed, j) => {
        const dustNode = dustRefs.current[j];
        if (!dustNode) return;
        const startAt = 1.0 + j * 0.13;
        if (elapsed < startAt) {
          applyAttrs({ current: dustNode }, { opacity: 0 });
          return;
        }
        const u = ((elapsed - startAt) % 0.9) / 0.9;
        const eu = eOut1(u);
        applyAttrs(
          { current: dustNode },
          {
            cx: f(lerp(120, 20, eu)),
            cy: f(lerp(270, seed.endY, eu)),
            r: f(lerp(4, seed.maxR, eu)),
            opacity: f(0.5 * (1 - u)),
          }
        );
      });

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const glowStyle = useAnimatedStyle(() => ({
    opacity: glowOpacity.value,
    transform: [{ scale: glowScale.value }],
  }));

  const tagStyle = useAnimatedStyle(() => ({
    opacity: tagOpacity.value,
    transform: [{ translateY: tagY.value }],
  }));

  const ctaStyle = useAnimatedStyle(() => ({
    opacity: ctaOpacity.value,
    transform: [{ translateY: ctaY.value }, { scale: ctaScale.value }],
  }));

  const handleGetStarted = () => {
    if (Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    }
    onFinish();
  };

  return (
    <LinearGradient
      colors={['#FFFFFF', '#EAF8FD', '#CFEFF8']}
      locations={[0, 0.52, 1]}
      style={{
        flex: 1,
        width: '100%',
        height: '100%',
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 24,
      }}
    >
      <Animated.View
        style={[
          {
            position: 'absolute',
            top: '16%',
            width: 320,
            height: 320,
            borderRadius: 160,
            backgroundColor: 'rgba(77, 217, 232, 0.28)',
          },
          glowStyle,
        ]}
      />

      <View
        style={{
          width: sceneWidth,
          height: sceneHeight,
          zIndex: 10,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {Platform.OS === 'web' ? (
          <svg
            viewBox="0 -28 300 336"
            preserveAspectRatio="xMidYMid meet"
            style={{
              width: '100%',
              height: '100%',
              display: 'block',
              overflow: 'visible',
            }}
          >
            <g
              ref={speedGroupRef}
              stroke="#7FD3E6"
              strokeWidth="3"
              strokeLinecap="round"
              opacity="0"
            >
              {SPEED_LINES.map((d, i) => (
                <path
                  key={d}
                  ref={(el) => {
                    speedRefs.current[i] = el;
                  }}
                  d={d}
                />
              ))}
            </g>

            <line
              x1="-40"
              y1="276"
              x2="340"
              y2="276"
              stroke="#A9DDEB"
              strokeWidth="3"
            />
            <g fill="#A9DDEB">
              {Array.from({ length: 8 }).map((_, i) => (
                <rect
                  key={i}
                  ref={(el) => {
                    dashRefs.current[i] = el;
                  }}
                  y="290"
                  width="26"
                  height="4"
                  rx="2"
                />
              ))}
            </g>

            <ellipse
              ref={shadowRef}
              cx="0"
              cy="0"
              rx="64"
              ry="5"
              fill="#14234A"
              opacity="0.25"
              transform="translate(-190 280)"
            />

            <g fill="#B5E4F0">
              {DUST_SEEDS.map((_, j) => (
                <circle
                  key={j}
                  ref={(el) => {
                    dustRefs.current[j] = el;
                  }}
                  cx="110"
                  cy="270"
                  r="5"
                  opacity="0"
                />
              ))}
            </g>

            <g ref={runnerRef} transform="translate(-340 0)">
              <g ref={bodyRef}>
                <g transform="translate(150 172)">
                  <g ref={legBRef}>
                    <line
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="46"
                      stroke="#2F4778"
                      strokeWidth="24"
                      strokeLinecap="round"
                    />
                    <g transform="translate(0 46)">
                      <g ref={shinBRef}>
                        <line
                          x1="0"
                          y1="0"
                          x2="0"
                          y2="46"
                          stroke="#2F4778"
                          strokeWidth="22"
                          strokeLinecap="round"
                        />
                        <rect
                          x="-10"
                          y="38"
                          width="32"
                          height="15"
                          rx="7.5"
                          fill="#2F4778"
                        />
                      </g>
                    </g>
                  </g>
                </g>

                <g ref={bottleRef} transform="translate(66 28)">
                  <g transform="translate(84 38) rotate(28)">
                    <rect
                      x="-74"
                      y="-36"
                      width="108"
                      height="72"
                      rx="24"
                      fill="#4DD9E8"
                    />
                    <rect
                      x="28"
                      y="-15"
                      width="28"
                      height="30"
                      rx="4"
                      fill="#4DD9E8"
                    />
                    <rect
                      x="30"
                      y="-18"
                      width="6"
                      height="36"
                      rx="3"
                      fill="#7FEBF5"
                    />
                    <rect
                      x="54"
                      y="-14"
                      width="20"
                      height="28"
                      rx="5"
                      fill="#FFC929"
                    />
                    <path
                      d="M-58 -27 L-58 12 M-47 -29 L-47 -6"
                      stroke="#FFFFFF"
                      strokeWidth="5"
                      strokeLinecap="round"
                      opacity="0.6"
                    />
                    <text
                      x="-30"
                      y="12"
                      fontFamily="PlusJakartaSans_700Bold, system-ui, sans-serif"
                      fontWeight="800"
                      fontSize="30"
                      fill="#FFFFFF"
                    >
                      19L
                    </text>
                  </g>
                </g>

                <line
                  x1="150"
                  y1="172"
                  x2="168"
                  y2="110"
                  stroke="#415C94"
                  strokeWidth="42"
                  strokeLinecap="round"
                />
                <circle cx="186" cy="78" r="22" fill="#415C94" />
                <path d="M163 76 A23 23 0 0 1 209 76 Z" fill="#FFC929" />
                <path
                  d="M194 62 L234 73 Q235 80 228 80 L192 76 Z"
                  fill="#FFC929"
                />
                <path
                  d="M168 114 L196 142 L208 108"
                  fill="none"
                  stroke="#415C94"
                  strokeWidth="16"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <circle cx="208" cy="106" r="11" fill="#415C94" />

                <g transform="translate(150 172)">
                  <g ref={legFRef}>
                    <line
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="46"
                      stroke="#415C94"
                      strokeWidth="26"
                      strokeLinecap="round"
                    />
                    <g transform="translate(0 46)">
                      <g ref={shinFRef}>
                        <line
                          x1="0"
                          y1="0"
                          x2="0"
                          y2="46"
                          stroke="#415C94"
                          strokeWidth="23"
                          strokeLinecap="round"
                        />
                        <rect
                          x="-10"
                          y="38"
                          width="32"
                          height="15"
                          rx="7.5"
                          fill="#415C94"
                        />
                      </g>
                    </g>
                  </g>
                </g>
              </g>
            </g>
          </svg>
        ) : (
          <Svg viewBox="0 -28 300 336" width="100%" height="100%">
            <G
              ref={speedGroupRef}
              stroke="#7FD3E6"
              strokeWidth="3"
              strokeLinecap="round"
              opacity="0"
            >
              {SPEED_LINES.map((d, i) => (
                <Path
                  key={d}
                  ref={(el) => {
                    speedRefs.current[i] = el;
                  }}
                  d={d}
                />
              ))}
            </G>

            <Line
              x1="-40"
              y1="276"
              x2="340"
              y2="276"
              stroke="#A9DDEB"
              strokeWidth="3"
            />
            <G fill="#A9DDEB">
              {Array.from({ length: 8 }).map((_, i) => (
                <Rect
                  key={i}
                  ref={(el) => {
                    dashRefs.current[i] = el;
                  }}
                  y="290"
                  width="26"
                  height="4"
                  rx="2"
                />
              ))}
            </G>

            <Ellipse
              ref={shadowRef}
              cx="0"
              cy="0"
              rx="64"
              ry="5"
              fill="#14234A"
              opacity="0.25"
              transform="translate(-190 280)"
            />

            <G fill="#B5E4F0">
              {DUST_SEEDS.map((_, j) => (
                <Circle
                  key={j}
                  ref={(el) => {
                    dustRefs.current[j] = el;
                  }}
                  cx="110"
                  cy="270"
                  r="5"
                  opacity="0"
                />
              ))}
            </G>

            <G ref={runnerRef} transform="translate(-340 0)">
              <G ref={bodyRef}>
                <G transform="translate(150 172)">
                  <G ref={legBRef}>
                    <Line
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="46"
                      stroke="#2F4778"
                      strokeWidth="24"
                      strokeLinecap="round"
                    />
                    <G transform="translate(0 46)">
                      <G ref={shinBRef}>
                        <Line
                          x1="0"
                          y1="0"
                          x2="0"
                          y2="46"
                          stroke="#2F4778"
                          strokeWidth="22"
                          strokeLinecap="round"
                        />
                        <Rect
                          x="-10"
                          y="38"
                          width="32"
                          height="15"
                          rx="7.5"
                          fill="#2F4778"
                        />
                      </G>
                    </G>
                  </G>
                </G>

                <G ref={bottleRef} transform="translate(66 28)">
                  <G transform="translate(84 38) rotate(28)">
                    <Rect
                      x="-74"
                      y="-36"
                      width="108"
                      height="72"
                      rx="24"
                      fill="#4DD9E8"
                    />
                    <Rect
                      x="28"
                      y="-15"
                      width="28"
                      height="30"
                      rx="4"
                      fill="#4DD9E8"
                    />
                    <Rect
                      x="30"
                      y="-18"
                      width="6"
                      height="36"
                      rx="3"
                      fill="#7FEBF5"
                    />
                    <Rect
                      x="54"
                      y="-14"
                      width="20"
                      height="28"
                      rx="5"
                      fill="#FFC929"
                    />
                    <Path
                      d="M-58 -27 L-58 12 M-47 -29 L-47 -6"
                      stroke="#FFFFFF"
                      strokeWidth="5"
                      strokeLinecap="round"
                      opacity="0.6"
                    />
                    <SvgText
                      x="-30"
                      y="12"
                      fontFamily="PlusJakartaSans_700Bold"
                      fontWeight="800"
                      fontSize="30"
                      fill="#FFFFFF"
                    >
                      19L
                    </SvgText>
                  </G>
                </G>

                <Line
                  x1="150"
                  y1="172"
                  x2="168"
                  y2="110"
                  stroke="#415C94"
                  strokeWidth="42"
                  strokeLinecap="round"
                />
                <Circle cx="186" cy="78" r="22" fill="#415C94" />
                <Path d="M163 76 A23 23 0 0 1 209 76 Z" fill="#FFC929" />
                <Path
                  d="M194 62 L234 73 Q235 80 228 80 L192 76 Z"
                  fill="#FFC929"
                />
                <Path
                  d="M168 114 L196 142 L208 108"
                  fill="none"
                  stroke="#415C94"
                  strokeWidth="16"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <Circle cx="208" cy="106" r="11" fill="#415C94" />

                <G transform="translate(150 172)">
                  <G ref={legFRef}>
                    <Line
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="46"
                      stroke="#415C94"
                      strokeWidth="26"
                      strokeLinecap="round"
                    />
                    <G transform="translate(0 46)">
                      <G ref={shinFRef}>
                        <Line
                          x1="0"
                          y1="0"
                          x2="0"
                          y2="46"
                          stroke="#415C94"
                          strokeWidth="23"
                          strokeLinecap="round"
                        />
                        <Rect
                          x="-10"
                          y="38"
                          width="32"
                          height="15"
                          rx="7.5"
                          fill="#415C94"
                        />
                      </G>
                    </G>
                  </G>
                </G>
              </G>
            </G>
          </Svg>
        )}
      </View>

      <View style={{ alignItems: 'center', marginTop: 12, zIndex: 10 }}>
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            overflow: 'hidden',
            paddingVertical: 4,
          }}
        >
          {BRAND_CHARS.map((item, idx) => (
            <BrandLetter
              key={idx}
              char={item.char}
              isAccent={item.isAccent}
              index={idx}
            />
          ))}
        </View>

        <Animated.Text
          style={[
            {
              fontFamily: 'Inter_600SemiBold',
              fontWeight: '600',
              fontSize: 17,
              color: '#3E5A8A',
              marginTop: 6,
              textAlign: 'center',
            },
            tagStyle,
          ]}
        >
          Fresh 19 L refills, at your door.
        </Animated.Text>

        <Animated.View style={[{ marginTop: 28 }, ctaStyle]}>
          <Pressable
            onPress={handleGetStarted}
            style={({ pressed }) => ({
              backgroundColor: '#FFC929',
              paddingHorizontal: 42,
              paddingVertical: 15,
              borderRadius: 999,
              transform: [{ translateY: pressed ? 3 : 0 }],
              borderBottomWidth: pressed ? 2 : 5,
              borderBottomColor: '#C99A0A',
              shadowColor: '#14234A',
              shadowOffset: { width: 0, height: 10 },
              shadowOpacity: 0.2,
              shadowRadius: 16,
              elevation: 6,
            })}
          >
            <Text
              style={{
                fontFamily: 'PlusJakartaSans_700Bold',
                fontWeight: '800',
                fontSize: 19,
                color: '#1A2447',
              }}
            >
              Get started
            </Text>
          </Pressable>
        </Animated.View>
      </View>
    </LinearGradient>
  );
}