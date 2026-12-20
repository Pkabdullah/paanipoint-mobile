import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  View,
  Image,
  Animated,
  Easing,
  Platform,
  useWindowDimensions,
} from 'react-native';
import { useVideoPlayer, VideoView } from 'expo-video';

const INTRO_VIDEO = require('../../assets/videos/paani_point_mascot_intro_loop_smooth.mp4');
const FALLBACK_LOGO = require('../../assets/images/paani_point_logo_mascot_scooter.png');

interface LogoSplashProps {
  onStartExit?: () => void;
  onFinish: () => void;
}

export function LogoSplash({ onStartExit, onFinish }: LogoSplashProps) {
  const { width, height } = useWindowDimensions();
  const [useFallback, setUseFallback] = useState(false);

  const fadeAnim = useRef(new Animated.Value(1)).current;
  const exitScale = useRef(new Animated.Value(1)).current;
  const fallbackScale = useRef(new Animated.Value(0.84)).current;
  const fallbackSlideX = useRef(new Animated.Value(-60)).current;
  const hasFinishedRef = useRef(false);
  const hasStartedPlayingRef = useRef(false);

  const useNative = Platform.OS !== 'web';

  const videoWidth = Math.min(width * 0.88, 420);
  const videoHeight = Math.min(height * 0.54, 480);
  const fallbackSize = Math.min(width * 0.8, 340);

  const handleComplete = useCallback(() => {
    if (hasFinishedRef.current) return;
    hasFinishedRef.current = true;

    // Trigger LoginScreen stagger at the exact start of the cross-dissolve
    onStartExit?.();

    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 0,
        duration: 380,
        easing: Easing.inOut(Easing.cubic),
        useNativeDriver: useNative,
      }),
      Animated.timing(exitScale, {
        toValue: 1.03,
        duration: 380,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: useNative,
      }),
    ]).start(() => {
      onFinish();
    });
  }, [fadeAnim, exitScale, onStartExit, onFinish, useNative]);

  const player = useVideoPlayer(INTRO_VIDEO, (videoPlayer) => {
    videoPlayer.loop = false;
    videoPlayer.muted = true;
    videoPlayer.play();
  });

  useEffect(() => {
    const statusSub = player.addListener('statusChange', ({ status }) => {
      if (status === 'readyToPlay') {
        player.play();
      } else if (status === 'error') {
        setUseFallback(true);
      }
    });

    const playingSub = player.addListener('playingChange', ({ isPlaying }) => {
      if (isPlaying) {
        hasStartedPlayingRef.current = true;
      }
    });

    const endSub = player.addListener('playToEnd', () => {
      handleComplete();
    });

    const startupCheckTimer = setTimeout(() => {
      if (!hasStartedPlayingRef.current) {
        setUseFallback(true);
      }
    }, 1200);

    const maxTimer = setTimeout(() => {
      handleComplete();
    }, 6100);

    return () => {
      statusSub.remove();
      playingSub.remove();
      endSub.remove();
      clearTimeout(startupCheckTimer);
      clearTimeout(maxTimer);
    };
  }, [player, handleComplete]);

  useEffect(() => {
    if (!useFallback) return;

    Animated.parallel([
      Animated.spring(fallbackScale, {
        toValue: 1,
        friction: 6,
        tension: 55,
        useNativeDriver: useNative,
      }),
      Animated.spring(fallbackSlideX, {
        toValue: 0,
        friction: 7,
        tension: 48,
        useNativeDriver: useNative,
      }),
    ]).start();

    const fallbackDone = setTimeout(() => {
      handleComplete();
    }, 2200);

    return () => clearTimeout(fallbackDone);
  }, [useFallback, fallbackScale, fallbackSlideX, handleComplete, useNative]);

  return (
    <Animated.View
      style={{
        flex: 1,
        backgroundColor: '#FFFFFF',
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
        opacity: fadeAnim,
        transform: [{ scale: exitScale }],
      }}
    >
      {useFallback ? (
        <Animated.View
          style={{
            alignItems: 'center',
            justifyContent: 'center',
            transform: [
              { translateX: fallbackSlideX },
              { scale: fallbackScale },
            ],
          }}
        >
          <Image
            source={FALLBACK_LOGO}
            style={{
              width: fallbackSize,
              height: fallbackSize,
              resizeMode: 'contain',
            }}
          />
        </Animated.View>
      ) : (
        <View
          style={{
            width: videoWidth,
            height: videoHeight,
            backgroundColor: '#FFFFFF',
            alignItems: 'center',
            justifyContent: 'center',
            overflow: 'hidden',
          }}
        >
          <VideoView
            player={player}
            nativeControls={false}
            contentFit="cover"
            allowsPictureInPicture={false}
            style={{
              width: '100%',
              height: '100%',
              backgroundColor: '#FFFFFF',
            }}
          />
        </View>
      )}
    </Animated.View>
  );
}