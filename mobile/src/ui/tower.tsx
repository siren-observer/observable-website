// The watcher from the website. It crouches while the whole is fine and stands up when the output suffers.
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, StyleSheet, View } from 'react-native';
import { C } from './kit';
const CALM = require('../../assets/calm.jpg'), AWAKE = require('../../assets/awake.jpg');

export function Tower({ awake, dim, height }: { awake: boolean; dim?: boolean; height: number }) {
  const up = useRef(new Animated.Value(awake ? 1 : 0)).current, breath = useRef(new Animated.Value(0)).current;
  const [still, setStill] = useState(true);
  useEffect(() => { AccessibilityInfo.isReduceMotionEnabled().then(setStill); const l = AccessibilityInfo.addEventListener('reduceMotionChanged', setStill); return () => l.remove(); }, []);
  useEffect(() => { Animated.timing(up, { toValue: awake ? 1 : 0, duration: still ? 0 : 1400, easing: Easing.inOut(Easing.cubic), useNativeDriver: true }).start(); }, [awake, still, up]);
  useEffect(() => {
    if (still) { breath.setValue(0); return; }
    const half = (toValue: number) => Animated.timing(breath, { toValue, duration: 4200, easing: Easing.inOut(Easing.sin), useNativeDriver: true });
    const loop = Animated.loop(Animated.sequence([half(1), half(0)])); loop.start(); return () => loop.stop();
  }, [still, breath]);
  const scale = breath.interpolate({ inputRange: [0, 1], outputRange: [1.02, 1.06] }), box = [StyleSheet.absoluteFill, { width: '100%' as const, height }];
  return <View accessible={false} importantForAccessibility="no-hide-descendants" style={{ height, overflow: 'hidden', backgroundColor: C.bg, opacity: dim ? .45 : 1 }}>
    <Animated.Image source={CALM} resizeMode="cover" style={[box, { transform: [{ scale }] }]} />
    <Animated.Image source={AWAKE} resizeMode="cover" style={[box, { opacity: up, transform: [{ scale }] }]} />
  </View>;
}
